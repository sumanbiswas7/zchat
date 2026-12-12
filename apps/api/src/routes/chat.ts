import { Router } from "express";
import { answerFromExcerpts, triageMessage, type ChatTurn, type SourceExcerpt } from "../lib/answer.js";
import { documentsCollection } from "../lib/mongo.js";
import { searchChunks } from "../lib/search.js";
import { describeError } from "../errors.js";
import type { ChatEvent, ChatMatch, ChatReply, ChatSource } from "../types.js";
import { requireUserId } from "../lib/auth.js";
import { HttpError } from "../http-error.js";

export const chatRouter = Router();

const MAX_QUESTION_LENGTH = 2000;
const MAX_SELECTED_DOCUMENTS = 20;
/** Only the last few turns are sent along, to keep requests small. */
const MAX_HISTORY_TURNS = 6;
const MAX_TURN_LENGTH = 4000;

/** The model sees at most this many document titles when deciding whether to search. */
const MAX_TITLES_FOR_TRIAGE = 100;

const NOT_FOUND_ANSWER = "I couldn't find that in your documents.";

type ChatRequest = { question: string; documentIds: string[]; history: ChatTurn[] };

function isChatTurn(value: unknown): value is ChatTurn {
  return (
    typeof value === "object" &&
    value !== null &&
    "role" in value &&
    (value.role === "user" || value.role === "assistant") &&
    "text" in value &&
    typeof value.text === "string"
  );
}

/** Checks the request body and fills in defaults. */
function readChatRequest(body: unknown): ChatRequest {
  if (typeof body !== "object" || body === null) throw new HttpError(400, "Send a JSON body with a question.");

  const question = "question" in body && typeof body.question === "string" ? body.question.trim() : "";
  if (question.length === 0) throw new HttpError(400, "The question can't be empty.");
  if (question.length > MAX_QUESTION_LENGTH) {
    throw new HttpError(400, `The question is too long (${MAX_QUESTION_LENGTH} characters max).`);
  }

  const rawIds = "documentIds" in body && Array.isArray(body.documentIds) ? body.documentIds : [];
  const documentIds = rawIds.filter((id): id is string => typeof id === "string");
  if (documentIds.length > MAX_SELECTED_DOCUMENTS) {
    throw new HttpError(400, `Pick at most ${MAX_SELECTED_DOCUMENTS} documents.`);
  }

  const rawHistory = "history" in body && Array.isArray(body.history) ? body.history : [];
  const history = rawHistory
    .filter(isChatTurn)
    .slice(-MAX_HISTORY_TURNS)
    .map((turn) => ({ role: turn.role, text: turn.text.slice(0, MAX_TURN_LENGTH) }));

  return { question, documentIds, history };
}

/**
 * Replies to a message, from the documents when it needs them (RAG).
 * `report` is called as each step starts, so the user can follow along.
 *
 * 1. Ask the model whether the message needs the documents. Small talk ("what's up") is answered right away.
 * 2. Otherwise, find the chunks closest in meaning to the question (vector search).
 * 3. Hand them to the model as numbered excerpts; it may only answer from them.
 * 4. Return the answer with the pages it cites, or "not found".
 */
async function replyTo(
  request: ChatRequest,
  userId: string,
  report: (event: ChatEvent) => void,
): Promise<ChatReply> {
  const { question: message, documentIds, history } = request;

  // Streams reply text to the user as it's written: each call sends only what's new.
  let sentLength = 0;
  const sendText = (textSoFar: string) => {
    if (textSoFar.length <= sentLength) return;
    report({ type: "text", text: textSoFar.slice(sentLength) });
    sentLength = textSoFar.length;
  };

  // 1. Does it need the documents? The model sees the titles, so "what files do I have?" works too.
  const library = await documentsCollection
    .find({ userId, status: "ready" }, { projection: { title: 1 } })
    .sort({ createdAt: -1 })
    .limit(MAX_TITLES_FOR_TRIAGE)
    .toArray();
  const triage = await triageMessage(
    message,
    library.map((doc) => doc.title),
    history,
    sendText,
  );
  if (!triage.needsDocuments) {
    return { found: true, answer: triage.reply, sources: [] };
  }

  // 2. Search with the standalone version of the question (follow-ups like "and for managers?" spelled out).
  const question = triage.searchQuery;
  report({ type: "searching", query: question });
  const chunks = await searchChunks(question, userId, documentIds);

  // Titles for the documents those chunks belong to. Only "ready" documents count.
  const chunkDocumentIds = [...new Set(chunks.map((chunk) => chunk.documentId))];
  const documents = await documentsCollection
    .find({ _id: { $in: chunkDocumentIds }, userId, status: "ready" }, { projection: { title: 1, kind: 1 } })
    .toArray();
  const documentsById = new Map(documents.map((doc) => [doc._id, doc]));

  const excerpts: SourceExcerpt[] = chunks
    .filter((chunk) => documentsById.has(chunk.documentId))
    .map((chunk, index) => ({
      number: index + 1,
      documentId: chunk.documentId,
      documentTitle: documentsById.get(chunk.documentId)?.title ?? "",
      documentKind: documentsById.get(chunk.documentId)?.kind ?? "pdf",
      page: chunk.page,
      text: chunk.content,
    }));
  report({ type: "found", matches: groupByDocument(excerpts) });

  const notFound: ChatReply = { found: false, answer: NOT_FOUND_ANSWER, sources: [] };

  // Nothing to read: don't ask the model at all.
  if (excerpts.length === 0) return notFound;

  // 3. Answer from the excerpts only.
  report({ type: "answering" });
  // "found" and the cited excerpts arrive before the text, so only a checked answer is ever streamed.
  const result = await answerFromExcerpts(question, excerpts, history, (head, textSoFar) => {
    if (head.found && citedSources(head.sourceNumbers, [], excerpts).length > 0) sendText(textSoFar);
  });

  // 4. The pages the answer cites.
  const sources = citedSources(result.sourceNumbers, result.quotes, excerpts);

  // An answer that cites nothing can't be checked, so it isn't shown as an answer.
  if (!result.found || sources.length === 0) {
    return { ...notFound, answer: result.found ? NOT_FOUND_ANSWER : result.answer };
  }
  return { found: true, answer: result.answer, sources };
}

/** Lower case with runs of spaces and line breaks made one space, so "S3,\n EC2" and "s3, ec2" compare equal. */
function normalize(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}

/**
 * The excerpts a reply cites, as one source per document page, with the cited passages from that page
 * and the quotes found in them. Numbers that match no excerpt, and quotes that match no passage, are dropped.
 */
function citedSources(sourceNumbers: number[], quotes: string[], excerpts: SourceExcerpt[]): ChatSource[] {
  const sources: ChatSource[] = [];
  for (const number of sourceNumbers) {
    const excerpt = excerpts.find((item) => item.number === number);
    if (!excerpt) continue;
    const samePage = sources.find((s) => s.documentId === excerpt.documentId && s.page === excerpt.page);
    if (samePage) {
      if (!samePage.passages.includes(excerpt.text)) samePage.passages.push(excerpt.text);
    } else {
      sources.push({
        documentId: excerpt.documentId,
        title: excerpt.documentTitle,
        kind: excerpt.documentKind,
        page: excerpt.page,
        passages: [excerpt.text],
        highlights: [],
      });
    }
  }

  for (const source of sources) {
    const passages = source.passages.map(normalize);
    source.highlights = quotes.filter((quote) => {
      const wanted = normalize(quote);
      return wanted !== "" && passages.some((passage) => passage.includes(wanted));
    });
  }
  return sources;
}

/** Excerpts → one entry per document, with its matching pages in order. */
function groupByDocument(excerpts: SourceExcerpt[]): ChatMatch[] {
  const matches: ChatMatch[] = [];
  for (const excerpt of excerpts) {
    let match = matches.find((item) => item.documentId === excerpt.documentId);
    if (!match) {
      match = { documentId: excerpt.documentId, title: excerpt.documentTitle, pages: [] };
      matches.push(match);
    }
    if (!match.pages.includes(excerpt.page)) match.pages.push(excerpt.page);
  }
  for (const match of matches) match.pages.sort((a, b) => a - b);
  return matches;
}

// POST /api/chat: reply to a message. Body: { question, documentIds?: string[], history?: { role, text }[] }.
// `documentIds` limits the search to those documents (picked with @ in the message box).
//
// The response is a stream of ChatEvent objects, one JSON object per line, so the page can show
// each step as it happens. It always ends with a "reply" or an "error" event.
chatRouter.post("/", async (req, res) => {
  // Not signed in or a bad request: still a plain 401/400, before anything is streamed.
  const userId = await requireUserId(req);
  const request = readChatRequest(req.body);

  res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache");
  res.flushHeaders();
  const send = (event: ChatEvent) => res.write(`${JSON.stringify(event)}\n`);

  try {
    const reply = await replyTo(request, userId, send);
    send({ type: "reply", reply });
  } catch (error) {
    // The status is already sent, so errors from here on travel as an event.
    send({ type: "error", error: describeError(error).message });
  }
  res.end();
});
