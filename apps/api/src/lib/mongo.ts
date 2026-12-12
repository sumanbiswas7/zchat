import { MongoClient } from "mongodb";
import { requireEnv } from "../env.js";

// One client for the whole process. It connects on first use and reuses connections
// (also across warm Lambda invocations later).
// MONGODB_URI includes the username and password.
export const client = new MongoClient(requireEnv("MONGODB_URI"));
export const db = client.db(process.env.MONGODB_DATABASE ?? "zchat");

export type DocumentStatus = "processing" | "ready";

/** "pdf" for a PDF, "image" for a photo or screenshot (whose text was read by the AI). */
export type DocumentKind = "pdf" | "image";

/** One per uploaded file (a PDF or a photo). */
export type DocumentRecord = {
  /** Also used in the S3 key and in each chunk's `documentId`. */
  _id: string;
  /** The user who uploaded it. Only they can see, search or change it. */
  userId: string;
  title: string;
  fileName: string;
  /** Where the original file is in S3. */
  fileKey: string;
  /** Missing on documents uploaded before photos were supported: those are PDFs. */
  kind?: DocumentKind;
  /** The file's type, e.g. "image/png". Missing on older documents: those are "application/pdf". */
  mimeType?: string;
  pages: number;
  chunkCount: number;
  /** "processing" while chunks are being stored, "ready" once the document is searchable. */
  status: DocumentStatus;
  createdAt: Date;
};

/** One per chunk of text, with its embedding. */
export type ChunkRecord = {
  documentId: string;
  /** Copied from the document, so the vector search can be limited to one user's chunks. */
  userId: string;
  page: number;
  chunkIndex: number;
  content: string;
  /** Voyage voyage-4-lite embedding: 1,024 numbers. */
  embedding: number[];
};

export const documentsCollection = db.collection<DocumentRecord>("documents");
export const chunksCollection = db.collection<ChunkRecord>("chunks");

/** Name of the Atlas Vector Search index on `chunks.embedding` (created by `pnpm db:setup`). */
export const VECTOR_INDEX_NAME = "chunks_embedding";

/** Closes the connection. Only needed by one-off scripts. */
export function closeMongo(): Promise<void> {
  return client.close();
}
