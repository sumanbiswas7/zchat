/** An uploaded file (a PDF or a photo), as returned by the API. */
export type DocumentSummary = {
  id: string;
  title: string;
  fileName: string;
  /** "image" for a photo or screenshot. Photos always have 1 page. */
  kind: "pdf" | "image";
  pages: number;
  chunkCount: number;
  /** ISO date string. */
  uploadedAt: string;
};

/** A page an answer came from. */
export type ChatSource = {
  documentId: string;
  title: string;
  /** "image" for a photo or screenshot: there's no page to point to. */
  kind: "pdf" | "image";
  page: number;
  /** The cited passages from that page, as stored (in the order the answer cites them). */
  passages: string[];
  /** The exact words the answer used that appear in those passages, to highlight. */
  highlights: string[];
};

/** The reply to POST /api/chat. */
export type ChatReply = {
  /** false when the documents don't contain the answer. */
  found: boolean;
  answer: string;
  /** Empty when `found` is false, and for small talk that didn't need the documents. */
  sources: ChatSource[];
};

/** A document that matched a search, with the pages the matches are on. */
export type ChatMatch = {
  documentId: string;
  title: string;
  pages: number[];
};

/**
 * POST /api/chat streams these, one JSON object per line, while it works.
 * The last one is always "reply" or "error".
 */
export type ChatEvent =
  /** The question needs the documents; this is what's being searched for. */
  | { type: "searching"; query: string }
  /** What the search turned up (empty: nothing relevant). */
  | { type: "found"; matches: ChatMatch[] }
  /** The model is reading the matches and writing the answer. */
  | { type: "answering" }
  /** The next piece of the reply's text, as it's written. Only sent for checked answers and small talk. */
  | { type: "text"; text: string }
  /** The finished reply. Its `answer` is the full text, so it can replace what was streamed. */
  | { type: "reply"; reply: ChatReply }
  | { type: "error"; error: string };
