import { randomUUID } from "node:crypto";
import { Router } from "express";
import multer from "multer";
import { chunkPages } from "../lib/chunk.js";
import { embed } from "../lib/embeddings.js";
import { readPdfPages } from "../lib/pdf.js";
import { deletePdf, readPdf, savePdf } from "../lib/storage.js";
import { requireSignIn, requireUserId } from "../lib/auth.js";
import { chunksCollection, documentsCollection, type ChunkRecord, type DocumentRecord } from "../lib/mongo.js";
import { HttpError } from "../http-error.js";
import type { DocumentSummary } from "../types.js";

export const documentsRouter = Router();

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

// Keep uploads in memory: we only need the bytes long enough to read the text and save the file.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE },
});

/** "Q3_report-final.pdf" → "Q3 report final" */
function titleFromFileName(fileName: string): string {
  return fileName
    .replace(/\.pdf$/i, "")
    .replace(/[_-]+/g, " ")
    .trim();
}

// Every route here works on the signed-in user's own documents only.

// GET /api/documents: the user's searchable documents, newest first.
documentsRouter.get("/", async (req, res) => {
  const userId = await requireUserId(req);
  const records = await documentsCollection.find({ userId, status: "ready" }).sort({ createdAt: -1 }).toArray();

  const documents: DocumentSummary[] = records.map(toSummary);
  res.json({ documents });
});

/** Checks that a PDF arrived in the "file" field. */
function requirePdf(file: Express.Multer.File | undefined): Express.Multer.File {
  if (!file) throw new HttpError(400, 'No file received. Send a PDF in the "file" field.');
  if (file.mimetype !== "application/pdf") throw new HttpError(400, "Only PDF files are supported.");
  return file;
}

/** Finds one of the user's documents by id, or answers 404 (also for someone else's document). */
async function requireDocument(id: string, userId: string): Promise<DocumentRecord> {
  const record = await documentsCollection.findOne({ _id: id, userId, status: "ready" });
  if (!record) throw new HttpError(404, "That document doesn't exist (it may have been deleted).");
  return record;
}

function toSummary(record: DocumentRecord): DocumentSummary {
  return {
    id: record._id,
    title: record.title,
    fileName: record.fileName,
    pages: record.pages,
    chunkCount: record.chunkCount,
    uploadedAt: record.createdAt.toISOString(),
  };
}

/**
 * Reads a PDF's text, splits it into chunks and embeds every chunk.
 * Stores nothing, so a failure here (no text, embedding error) leaves nothing behind.
 */
async function readAndEmbed(
  documentId: string,
  userId: string,
  file: Buffer,
): Promise<{ pageCount: number; chunks: ChunkRecord[] }> {
  const pages = await readPdfPages(file);
  const chunks = chunkPages(pages);
  if (chunks.length === 0) {
    throw new HttpError(422, "No text found in this PDF. Scanned PDFs (pictures of text) aren't supported yet.");
  }

  const embeddings = await embed(
    chunks.map((chunk) => chunk.text),
    "document",
  );

  const records: ChunkRecord[] = chunks.map((chunk, index) => {
    const embedding = embeddings[index];
    if (!embedding) throw new Error(`Missing embedding for chunk ${index}.`);
    return { documentId, userId, page: chunk.page, chunkIndex: index, content: chunk.text, embedding };
  });
  return { pageCount: pages.length, chunks: records };
}

// POST /api/documents: upload one PDF (form field "file").
// Extracts its text, embeds it, saves the file to S3 and stores everything in MongoDB.
documentsRouter.post("/", requireSignIn, upload.single("file"), async (req, res) => {
  const userId = await requireUserId(req);
  const file = requirePdf(req.file);
  const id = randomUUID();

  // 1. Read, chunk and embed. Done before storing anything.
  const { pageCount, chunks } = await readAndEmbed(id, userId, file.buffer);

  // 2. Save the original file to S3.
  const fileKey = await savePdf(id, file.buffer);

  const record: DocumentRecord = {
    _id: id,
    userId,
    title: titleFromFileName(file.originalname),
    fileName: file.originalname,
    fileKey,
    pages: pageCount,
    chunkCount: 0,
    status: "processing",
    createdAt: new Date(),
  };

  try {
    // 3. Add the document as "processing", so it doesn't show up until all its chunks are stored.
    await documentsCollection.insertOne(record);

    // 4. Store the chunks with their embeddings.
    await chunksCollection.insertMany(chunks);

    // 5. Mark it ready: it now shows up in the list and can be searched.
    await documentsCollection.updateOne({ _id: id }, { $set: { status: "ready", chunkCount: chunks.length } });
  } catch (error) {
    // Don't leave half a document behind.
    await chunksCollection.deleteMany({ documentId: id }).catch(() => undefined);
    await documentsCollection.deleteOne({ _id: id }).catch(() => undefined);
    await deletePdf(fileKey).catch(() => undefined);
    throw error;
  }

  res.status(201).json({ document: toSummary({ ...record, status: "ready", chunkCount: chunks.length }) });
});

// PATCH /api/documents/:id: rename a document. Body: { title }.
documentsRouter.patch("/:id", async (req, res) => {
  const body: unknown = req.body;
  const title =
    typeof body === "object" && body !== null && "title" in body && typeof body.title === "string"
      ? body.title.trim()
      : "";
  if (title.length === 0) throw new HttpError(400, "The title can't be empty.");
  if (title.length > 200) throw new HttpError(400, "The title is too long (200 characters max).");

  const record = await requireDocument(req.params.id, await requireUserId(req));
  await documentsCollection.updateOne({ _id: record._id }, { $set: { title } });
  res.json({ document: toSummary({ ...record, title }) });
});

// GET /api/documents/:id/file: the original PDF, shown in the browser rather than downloaded.
documentsRouter.get("/:id/file", async (req, res) => {
  const record = await requireDocument(req.params.id, await requireUserId(req));
  const file = await readPdf(record.fileKey);

  res.setHeader("Content-Type", "application/pdf");
  // "inline" opens it in the browser's PDF viewer; the file name is used if the user saves it.
  res.setHeader("Content-Disposition", `inline; filename*=UTF-8''${encodeURIComponent(record.fileName)}`);
  res.send(Buffer.from(file));
});

// PUT /api/documents/:id/file: replace a document's PDF (form field "file").
// The title and upload date stay; the text, embeddings and stored file are swapped for the new ones.
documentsRouter.put("/:id/file", requireSignIn, upload.single("file"), async (req, res) => {
  const userId = await requireUserId(req);
  const file = requirePdf(req.file);
  const record = await requireDocument(req.params.id, userId);

  // Read and embed first: if the new PDF is unusable, the old version is left untouched.
  const { pageCount, chunks } = await readAndEmbed(record._id, userId, file.buffer);

  // Swap the old chunks (and their embeddings) for the new ones.
  // If this fails half-way, the document keeps showing and replacing it again fixes it.
  await chunksCollection.deleteMany({ documentId: record._id });
  await chunksCollection.insertMany(chunks);
  await savePdf(record._id, file.buffer); // same key, so this overwrites the old file

  const updated: DocumentRecord = {
    ...record,
    fileName: file.originalname,
    pages: pageCount,
    chunkCount: chunks.length,
  };
  await documentsCollection.updateOne(
    { _id: record._id },
    { $set: { fileName: updated.fileName, pages: updated.pages, chunkCount: updated.chunkCount } },
  );
  res.json({ document: toSummary(updated) });
});

// DELETE /api/documents/:id: delete a document, all its chunks and embeddings, and its file in S3.
documentsRouter.delete("/:id", async (req, res) => {
  const record = await requireDocument(req.params.id, await requireUserId(req));

  // Chunks first, so the document stops being searchable straight away.
  await chunksCollection.deleteMany({ documentId: record._id });
  await documentsCollection.deleteOne({ _id: record._id });
  try {
    await deletePdf(record.fileKey);
  } catch (error) {
    // The document is already gone for the user; a leftover file in S3 is only logged.
    console.error(`Couldn't delete ${record.fileKey} from S3:`, error);
  }

  res.status(204).end();
});
