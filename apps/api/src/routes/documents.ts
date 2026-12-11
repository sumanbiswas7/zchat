import { randomUUID } from "node:crypto";
import { Router } from "express";
import multer from "multer";
import { chunkPages } from "../lib/chunk.js";
import { embed } from "../lib/embeddings.js";
import { readPdfPages } from "../lib/pdf.js";
import { deletePdf, savePdf } from "../lib/storage.js";
import { chunksCollection, documentsCollection, type ChunkRecord } from "../lib/mongo.js";
import type { DocumentSummary } from "../types.js";

export const documentsRouter = Router();

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

// Keep uploads in memory: we only need the bytes long enough to read the text and save the file.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE },
});

/** An error with an HTTP status and a message that is safe to show the user. */
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** "Q3_report-final.pdf" → "Q3 report final" */
function titleFromFileName(fileName: string): string {
  return fileName
    .replace(/\.pdf$/i, "")
    .replace(/[_-]+/g, " ")
    .trim();
}

// GET /api/documents: every searchable document, newest first.
documentsRouter.get("/", async (_req, res) => {
  const records = await documentsCollection.find({ status: "ready" }).sort({ createdAt: -1 }).toArray();

  const documents: DocumentSummary[] = records.map((record) => ({
    id: record._id,
    title: record.title,
    fileName: record.fileName,
    pages: record.pages,
    chunkCount: record.chunkCount,
    uploadedAt: record.createdAt.toISOString(),
  }));
  res.json({ documents });
});

// POST /api/documents: upload one PDF (form field "file").
// Extracts its text, embeds it, saves the file to S3 and stores everything in MongoDB.
documentsRouter.post("/", upload.single("file"), async (req, res) => {
  const file = req.file;
  if (!file) throw new HttpError(400, 'No file received. Send a PDF in the "file" field.');
  if (file.mimetype !== "application/pdf") throw new HttpError(400, "Only PDF files are supported.");

  // 1. Read the text, page by page, and split it into chunks.
  const pages = await readPdfPages(file.buffer);
  const chunks = chunkPages(pages);
  if (chunks.length === 0) {
    throw new HttpError(422, "No text found in this PDF. Scanned PDFs (pictures of text) aren't supported yet.");
  }

  // 2. Embed every chunk. Done before storing anything, so a failure here leaves nothing behind.
  const embeddings = await embed(
    chunks.map((chunk) => chunk.text),
    "document",
  );

  const id = randomUUID();
  const title = titleFromFileName(file.originalname);

  // 3. Save the original file to S3.
  const fileKey = await savePdf(id, file.buffer);

  const createdAt = new Date();

  try {
    // 4. Add the document as "processing", so it doesn't show up until all its chunks are stored.
    await documentsCollection.insertOne({
      _id: id,
      title,
      fileName: file.originalname,
      fileKey,
      pages: pages.length,
      chunkCount: 0,
      status: "processing",
      createdAt,
    });

    // 5. Store the chunks with their embeddings.
    const records: ChunkRecord[] = chunks.map((chunk, index) => {
      const embedding = embeddings[index];
      if (!embedding) throw new Error(`Missing embedding for chunk ${index}.`);
      return { documentId: id, page: chunk.page, chunkIndex: index, content: chunk.text, embedding };
    });
    await chunksCollection.insertMany(records);

    // 6. Mark it ready: it now shows up in the list and can be searched.
    await documentsCollection.updateOne({ _id: id }, { $set: { status: "ready", chunkCount: chunks.length } });
  } catch (error) {
    // Don't leave half a document behind.
    await chunksCollection.deleteMany({ documentId: id }).catch(() => undefined);
    await documentsCollection.deleteOne({ _id: id }).catch(() => undefined);
    await deletePdf(fileKey).catch(() => undefined);
    throw error;
  }

  const summary: DocumentSummary = {
    id,
    title,
    fileName: file.originalname,
    pages: pages.length,
    chunkCount: chunks.length,
    uploadedAt: createdAt.toISOString(),
  };
  res.status(201).json({ document: summary });
});
