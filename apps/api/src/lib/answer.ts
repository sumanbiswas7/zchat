import { requireEnv } from "../env.js";
import { readFieldsBefore, readPartialString } from "./partial-json.js";
import type { DocumentKind } from "./mongo.js";

// Replies come from OpenAI's Chat Completions API, called over plain HTTP (no SDK needed).
// Docs: https://platform.openai.com/docs/api-reference/chat/create

/** Override with OPENAI_MODEL in .env. */
export const DEFAULT_MODEL = "gpt-5-mini";

/** OpenAI refused the request because of its rate limit or quota. */
export class AnswerRateLimitError extends Error {}

/** One numbered excerpt the model may answer from. */
export type SourceExcerpt = {
  /** 1, 2, 3… The model cites excerpts by this number. */
  number: number;
  documentId: string;
  documentTitle: string;
  /** "image" for a photo or screenshot (always page 1). */
  documentKind: DocumentKind;
  page: number;
  text: string;
};

/** An earlier turn of the conversation, so follow-up questions make sense. */
export type ChatTurn = { role: "user" | "assistant"; text: string };

export type ModelAnswer = {
  /** false when the excerpts don't contain the answer. */
  found: boolean;
  answer: string;
  /** Numbers of the excerpts the answer is based on. */
  sourceNumbers: number[];
  /** The exact words from the excerpts the answer uses, copied as they appear, for highlighting. */
  quotes: string[];
};

/** What the first call decides about a message. */
export type Triage =
  /** Small talk or a question about the assistant itself: `reply` is the answer. */
  | { needsDocuments: false; reply: string }
  /** Needs the documents: `searchQuery` is the message rewritten to stand on its own. */
  | { needsDocuments: true; searchQuery: string };

const TRIAGE_PROMPT = `You are Z-Chat, a personal assistant. The user has uploaded PDFs, photos and screenshots about their own life: their contacts (names, phone numbers, cities, emails), their routines (daily or weekly schedules, habits, workouts, diets) and documents about themselves (CV, profile, notes, certificates and the like). Photos and screenshots (chats, contact cards, timetables, receipts, notes) have been read into text. You help them look things up in it.

The user is the person their documents are about. "I", "me", "my" in their messages mean that person.

Decide whether the user's latest message needs their documents.

Set "needsDocuments" to false ONLY for:
- greetings, thanks, small talk ("hi", "what's up", "thanks!", "how are you")
- questions about you or the app ("what can you do?", "how do I add files?")
- questions about which documents they have (their titles are listed below)
Then write a short, friendly "reply" and leave "searchQuery" empty.

What the app can do (describe ONLY these; never invent features, buttons or abilities):
- Upload files with the "Upload" button in the top bar (several at once is fine): PDFs (contact lists, routines, a CV or anything else about them) and photos or screenshots (PNG, JPEG or WebP), whose text and contents are read automatically. Scanned PDFs (pictures of text inside a PDF) aren't supported: upload those pages as photos instead. Max 10 MB each.
- The "Files" button in the top bar lists the files, and can rename them, replace a file with a new one, or delete them.
- Ask questions about themselves, their contacts or their routines in the message box. Answers come only from their documents and show the pages they came from. If the documents don't have the answer, you say so.
- Type @ in the message box (or press the @ button) to pick one or more files, so questions only search those.
If you don't know how the app does something, say so.

Set "needsDocuments" to true for EVERYTHING else, including anything about the user, a contact or their routine, and any question of fact, even general knowledge you think you know: facts must come from the documents, never from you. Then leave "reply" empty and write "searchQuery": the latest message rewritten as a complete, standalone question, using earlier messages to fill in what "that", "it", "he", "she", "they" etc. refer to. Keep it short and plain, in the user's own words, still in the first person ("my", "I"), and add the specific things being asked about so the search finds them. Don't mention documents, files or titles in it. Examples:
- "tell me about me" → "Who am I? My background, work experience, skills and education."
- "do I know react?" → "Do I know React? My skills and experience with React."
- "what's Priya's number?" → "What is Priya's phone number?"
- "what do I do in the mornings?" → "What is my morning routine?"
- after talking about Priya, "where does she live?" → "Which city does Priya live in?"

When unsure, choose true.`;

const TRIAGE_SCHEMA = {
  name: "triage",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["needsDocuments", "reply", "searchQuery"],
    properties: {
      needsDocuments: { type: "boolean" },
      reply: { type: "string", description: "The reply, when needsDocuments is false. Otherwise empty." },
      searchQuery: { type: "string", description: "Standalone question, when needsDocuments is true. Otherwise empty." },
    },
  },
};

const SYSTEM_PROMPT = `You are Z-Chat, a personal assistant. You answer the user's questions about themselves, their contacts and their routines, using ONLY the numbered excerpts from their own documents provided with each question. Some excerpts are text read from their photos and screenshots; treat them like any other document.

Who is who:
- The user is the person their documents are about (their CV, profile, notes, routines). In a screenshot of a chat, the user is usually the one who took it. "I", "me", "my" in their question mean that person. Talk to them as "you": "You've worked with React at…", not "Suman has worked with React at…".
- People in contact lists are the user's contacts, not the user.
- If you can't tell whether an excerpt is about the user or about someone else, say whose it is rather than assuming it's them.

Rules:
- Every fact in your answer must come from the excerpts. Never use outside knowledge, never guess, never fill gaps.
- If the excerpts don't answer any part of the question, set "found" to false and say briefly that their documents don't cover it. A missing answer is far better than a wrong one.
- Talk to the user about "your documents", "your contacts", "your routine", never about "excerpts" (they don't see them).
- If the excerpts only answer part of the question, set "found" to true, answer that part and say plainly what isn't covered.
- If excerpts disagree, say so and give both, rather than picking one.
- Copy names, phone numbers, emails, addresses, dates, times and amounts exactly as they appear: a wrong digit in a phone number or a wrong time in a routine is worse than no answer.
- For routines, keep the order and the times as written.
- List in "sourceNumbers" every excerpt your answer relies on, and only those. Leave it empty when "found" is false.
- In "quotes", copy the exact words from the excerpts that your answer relies on: short phrases (a few words to one sentence each), character for character as they appear, never reworded. Leave it empty when "found" is false.
- Earlier messages are only there to understand what the user means. Facts still come only from the excerpts.
- Be warm, direct and concise. Plain text, no markdown headings. Short lists are fine.`;

/**
 * The answer's shape. OpenAI's structured outputs make the model stick to it, and write the fields
 * in this order: "found" and "sourceNumbers" arrive before the answer text, so the answer can be
 * checked before any of it is streamed to the user. "quotes" come last, so they don't delay the text.
 */
const ANSWER_SCHEMA = {
  name: "answer",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["found", "sourceNumbers", "answer", "quotes"],
    properties: {
      found: { type: "boolean", description: "Whether the excerpts answer the question, or at least part of it." },
      sourceNumbers: {
        type: "array",
        items: { type: "integer" },
        description: "Numbers of the excerpts the answer relies on.",
      },
      answer: { type: "string", description: "The answer, or a short note that the documents don't cover it." },
      quotes: {
        type: "array",
        items: { type: "string" },
        description: "Exact words copied from the excerpts that the answer relies on.",
      },
    },
  },
};

function formatExcerpts(excerpts: SourceExcerpt[]): string {
  return excerpts
    .map((excerpt) => {
      const where = excerpt.documentKind === "image" ? "photo/screenshot" : `page ${excerpt.page}`;
      return `[${excerpt.number}] "${excerpt.documentTitle}", ${where}\n${excerpt.text}`;
    })
    .join("\n\n");
}

/** One piece of a streamed reply: `data: {"choices":[{"delta":{"content":"…"}}]}`. */
type StreamChunk = {
  choices: { delta: { content?: string | null } }[];
};

function isStreamChunk(value: unknown): value is StreamChunk {
  return typeof value === "object" && value !== null && "choices" in value && Array.isArray(value.choices);
}

/** What the answer says about itself before its text starts. */
export type AnswerHead = { found: boolean; sourceNumbers: number[] };

function isAnswerHead(value: unknown): value is AnswerHead {
  return (
    typeof value === "object" &&
    value !== null &&
    "found" in value &&
    typeof value.found === "boolean" &&
    "sourceNumbers" in value &&
    Array.isArray(value.sourceNumbers) &&
    value.sourceNumbers.every((n) => typeof n === "number")
  );
}

function isModelAnswer(value: unknown): value is ModelAnswer {
  return (
    isAnswerHead(value) &&
    "answer" in value &&
    typeof value.answer === "string" &&
    "quotes" in value &&
    Array.isArray(value.quotes) &&
    value.quotes.every((quote) => typeof quote === "string")
  );
}

type RawTriage = { needsDocuments: boolean; reply: string; searchQuery: string };

function isRawTriage(value: unknown): value is RawTriage {
  return (
    typeof value === "object" &&
    value !== null &&
    "needsDocuments" in value &&
    typeof value.needsDocuments === "boolean" &&
    "reply" in value &&
    typeof value.reply === "string" &&
    "searchQuery" in value &&
    typeof value.searchQuery === "string"
  );
}

type OpenAIMessage = { role: "system" | "user" | "assistant"; content: string };

/**
 * Sends messages to OpenAI and streams the reply: `onProgress` gets the JSON received so far
 * after every piece. Returns the finished reply, parsed, or null when the model declined to answer.
 */
async function streamJson(
  messages: OpenAIMessage[],
  schema: object,
  onProgress: (jsonSoFar: string) => void,
): Promise<unknown> {
  const apiKey = requireEnv("OPENAI_API_KEY");
  const model = process.env.OPENAI_MODEL?.trim() || DEFAULT_MODEL;

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      messages,
      stream: true,
      response_format: { type: "json_schema", json_schema: schema },
    }),
  });
  if (response.status === 429) {
    throw new AnswerRateLimitError(await response.text());
  }
  if (!response.ok || !response.body) {
    throw new Error(`OpenAI request failed (${response.status}): ${await response.text()}`);
  }

  // The stream is server-sent events: lines of "data: {…}", ending with "data: [DONE]".
  let content = "";
  let buffer = "";
  const decoder = new TextDecoder();
  for await (const bytes of response.body) {
    buffer += decoder.decode(bytes, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? ""; // the last piece may be a half-received line

    for (const line of lines) {
      if (!line.startsWith("data: ") || line === "data: [DONE]") continue;
      const chunk: unknown = JSON.parse(line.slice("data: ".length));
      const piece = isStreamChunk(chunk) ? chunk.choices[0]?.delta.content : undefined;
      if (piece) {
        content += piece;
        onProgress(content);
      }
    }
  }
  return content ? JSON.parse(content) : null;
}

function historyMessages(history: ChatTurn[]): OpenAIMessage[] {
  return history.map((turn) => ({ role: turn.role, content: turn.text }));
}

/**
 * First call: does this message need the documents?
 * Small talk is answered straight away, and `onReplyText` gets that reply as it's written.
 * Anything else gets a standalone search query.
 */
export async function triageMessage(
  message: string,
  documentTitles: string[],
  history: ChatTurn[],
  onReplyText: (textSoFar: string) => void,
): Promise<Triage> {
  const library =
    documentTitles.length > 0 ? documentTitles.map((title) => `- ${title}`).join("\n") : "(no documents yet)";
  const result = await streamJson(
    [
      { role: "system", content: `${TRIAGE_PROMPT}\n\nThe user's documents:\n${library}` },
      ...historyMessages(history),
      { role: "user", content: message },
    ],
    TRIAGE_SCHEMA,
    (json) => {
      // "needsDocuments" comes first. Only a direct reply is streamed.
      if (!/"needsDocuments"\s*:\s*false/.test(json)) return;
      const reply = readPartialString(json, "reply");
      if (reply) onReplyText(reply);
    },
  );
  if (result === null) return { needsDocuments: true, searchQuery: message }; // declined: let the search decide
  if (!isRawTriage(result)) throw new Error("OpenAI's triage didn't match the expected shape.");

  // Search when asked to, or when a direct reply came back empty.
  if (result.needsDocuments || result.reply.trim() === "") {
    return { needsDocuments: true, searchQuery: result.searchQuery.trim() || message };
  }
  return { needsDocuments: false, reply: result.reply };
}

/**
 * Second call: answers `question` from `excerpts` only.
 * `onAnswerText` gets the answer as it's written, along with what it found and cites (which arrive first).
 */
export async function answerFromExcerpts(
  question: string,
  excerpts: SourceExcerpt[],
  history: ChatTurn[],
  onAnswerText: (head: AnswerHead, textSoFar: string) => void,
): Promise<ModelAnswer> {
  const result = await streamJson(
    [
      { role: "system", content: SYSTEM_PROMPT },
      ...historyMessages(history),
      { role: "user", content: `Excerpts:\n\n${formatExcerpts(excerpts)}\n\nQuestion: ${question}` },
    ],
    ANSWER_SCHEMA,
    (json) => {
      const head = readFieldsBefore(json, "answer");
      const text = readPartialString(json, "answer");
      if (isAnswerHead(head) && text) onAnswerText(head, text);
    },
  );
  if (result === null) return { found: false, answer: "I couldn't answer that.", sourceNumbers: [], quotes: [] };
  if (!isModelAnswer(result)) throw new Error("OpenAI's answer didn't match the expected shape.");
  return result;
}
