// Talking to the Express API.
// Server components call it directly (API_URL); the browser goes through Next's /api proxy.

/** An uploaded PDF. Mirrors DocumentSummary in apps/api/src/types.ts. */
export type DocumentSummary = {
  id: string;
  title: string;
  fileName: string;
  pages: number;
  chunkCount: number;
  /** ISO date string. */
  uploadedAt: string;
};

const API_URL = process.env.API_URL ?? "http://localhost:4000";

/** Reads the `{ error }` message the API sends with failed requests. */
async function readError(response: Response, fallback: string): Promise<string> {
  const body: unknown = await response.json().catch(() => null);
  if (typeof body === "object" && body !== null && "error" in body && typeof body.error === "string") {
    return body.error;
  }
  return fallback;
}

/** Server only: every uploaded document, newest first. */
export async function getDocuments(): Promise<DocumentSummary[]> {
  const response = await fetch(`${API_URL}/api/documents`, { cache: "no-store" });
  if (!response.ok) throw new Error(await readError(response, "Couldn't load your documents."));
  const data: { documents: DocumentSummary[] } = await response.json();
  return data.documents;
}

/** Browser link to a document's original PDF (opens in the browser's PDF viewer). */
export function documentFileUrl(id: string): string {
  return `/api/documents/${id}/file`;
}

/** Browser only: uploads one PDF. Resolves when it's stored and searchable. */
export async function uploadDocument(file: File): Promise<DocumentSummary> {
  const form = new FormData();
  form.append("file", file);
  const response = await fetch("/api/documents", { method: "POST", body: form });
  if (!response.ok) throw new Error(await readError(response, `Couldn't upload ${file.name}.`));
  const data: { document: DocumentSummary } = await response.json();
  return data.document;
}

/** Browser only: renames a document. */
export async function renameDocument(id: string, title: string): Promise<DocumentSummary> {
  const response = await fetch(`/api/documents/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title }),
  });
  if (!response.ok) throw new Error(await readError(response, "Couldn't rename the document."));
  const data: { document: DocumentSummary } = await response.json();
  return data.document;
}

/** Browser only: swaps a document's PDF for a new one. Its text and embeddings are rebuilt. */
export async function replaceDocumentFile(id: string, file: File): Promise<DocumentSummary> {
  const form = new FormData();
  form.append("file", file);
  const response = await fetch(`/api/documents/${id}/file`, { method: "PUT", body: form });
  if (!response.ok) throw new Error(await readError(response, `Couldn't replace the file with ${file.name}.`));
  const data: { document: DocumentSummary } = await response.json();
  return data.document;
}

/** Browser only: deletes a document with its embeddings and stored file. */
export async function deleteDocument(id: string): Promise<void> {
  const response = await fetch(`/api/documents/${id}`, { method: "DELETE" });
  if (!response.ok) throw new Error(await readError(response, "Couldn't delete the document."));
}

/** A page an answer came from. Mirrors ChatSource in apps/api/src/types.ts. */
export type ChatSource = {
  documentId: string;
  title: string;
  page: number;
  /** The cited passages from that page. */
  passages: string[];
  /** The exact words the answer used that appear in those passages, to highlight. */
  highlights: string[];
};

/** Mirrors ChatReply in apps/api/src/types.ts. */
export type ChatReply = {
  /** false when the documents don't contain the answer. */
  found: boolean;
  answer: string;
  sources: ChatSource[];
};

/** An earlier message, sent along so follow-up questions make sense. */
export type ChatTurn = { role: "user" | "assistant"; text: string };

/** A document that matched a search, with the pages the matches are on. Mirrors ChatMatch in the API. */
export type ChatMatch = {
  documentId: string;
  title: string;
  pages: number[];
};

/** Progress the API streams while it works. Mirrors ChatEvent in apps/api/src/types.ts (minus reply/error). */
export type ChatStep =
  | { type: "searching"; query: string }
  | { type: "found"; matches: ChatMatch[] }
  | { type: "answering" };

type ChatEvent =
  | ChatStep
  /** The next piece of the reply's text, as it's written. */
  | { type: "text"; text: string }
  | { type: "reply"; reply: ChatReply }
  | { type: "error"; error: string };

const CHAT_EVENT_TYPES = ["searching", "found", "answering", "text", "reply", "error"];

function isChatEvent(value: unknown): value is ChatEvent {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    typeof value.type === "string" &&
    CHAT_EVENT_TYPES.includes(value.type)
  );
}

/**
 * Browser only: asks a question about the documents.
 * `documentIds` limits the search to those documents; empty means all of them.
 * `onStep` is called as each step starts (searching, found, answering),
 * `onText` with each new piece of the reply's text as it's written.
 * Resolves with the finished reply, whose `answer` is the full text.
 */
export async function askQuestion(
  question: string,
  documentIds: string[],
  history: ChatTurn[],
  onStep: (step: ChatStep) => void,
  onText: (piece: string) => void,
): Promise<ChatReply> {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, documentIds, history }),
  });
  if (!response.ok || !response.body) throw new Error(await readError(response, "Couldn't get an answer. Try again."));

  // The reply is a stream of events, one JSON object per line. Read it line by line.
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? ""; // the last piece may be a half-received line

    for (const line of lines) {
      if (!line.trim()) continue;
      const event: unknown = JSON.parse(line);
      if (!isChatEvent(event)) continue;
      if (event.type === "reply") return event.reply;
      if (event.type === "error") throw new Error(event.error);
      if (event.type === "text") onText(event.text);
      else onStep(event);
    }
  }
  throw new Error("The answer was cut off. Try again.");
}
