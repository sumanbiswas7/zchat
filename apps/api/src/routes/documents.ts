import { randomUUID } from "node:crypto";
import { Router } from "express";
import multer from "multer";
import { chunkPages } from "../lib/chunk.js";
import { embed } from "../lib/embeddings.js";
import { readPdfPages } from "../lib/pdf.js";
import { deleteFile, readFile, saveFile } from "../lib/storage.js";
import { readImageText } from "../lib/vision.js";
import { requireSignIn, requireUserId } from "../lib/auth.js";
import {
  chunksCollection,
  documentsCollection,
  type ChunkRecord,
  type DocumentKind,
  type DocumentRecord,
} from "../lib/mongo.js";
import { HttpError } from "../http-error.js";
import type { DocumentSummary } from "../types.js";

export const documentsRouter = Router();

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

/** Photo types the AI can read. (iPhone HEIC photos aren't among them: they need converting to JPEG first.) */
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];

// Keep uploads in memory: we only need the bytes long enough to read the text and save the file.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE },
});

/** "Q3_report-final.pdf" → "Q3 report final", "gym-timetable.png" → "gym timetable" */
function titleFromFileName(fileName: string): string {
  return fileName
    .replace(/\.(pdf|png|jpe?g|webp)$/i, "")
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

/** Checks that a PDF or a photo arrived in the "file" field, and says which. */
function requireFile(file: Express.Multer.File | undefined): { file: Express.Multer.File; kind: DocumentKind } {
  if (!file) throw new HttpError(400, 'No file received. Send a PDF or a photo in the "file" field.');
  if (file.mimetype === "application/pdf") return { file, kind: "pdf" };
  if (IMAGE_TYPES.includes(file.mimetype)) return { file, kind: "image" };
  throw new HttpError(400, `${file.originalname} isn't supported. Upload a PDF, or a photo as PNG, JPEG or WebP.`);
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
    kind: record.kind ?? "pdf",
    pages: record.pages,
    chunkCount: record.chunkCount,
    uploadedAt: record.createdAt.toISOString(),
  };
}

/**
 * The text of each page: a PDF's own text, or for a photo, what the AI reads in it (as one page).
 */
async function readPages(file: Express.Multer.File, kind: DocumentKind): Promise<string[]> {
  if (kind === "image") return [await readImageText(file.buffer, file.mimetype)];
  return readPdfPages(file.buffer);
}

/**
 * Reads a file's text, splits it into chunks and embeds every chunk.
 * Stores nothing, so a failure here (no text, embedding error) leaves nothing behind.
 */
async function readAndEmbed(
  documentId: string,
  userId: string,
  file: Express.Multer.File,
  kind: DocumentKind,
): Promise<{ pageCount: number; chunks: ChunkRecord[] }> {
  const pages = await readPages(file, kind);
  const chunks = chunkPages(pages);
  if (chunks.length === 0) {
    throw new HttpError(
      422,
      kind === "image"
        ? "Couldn't read anything in this photo. Try a clearer one."
        : "No text found in this PDF. Scanned PDFs (pictures of text) aren't supported: upload the pages as photos instead.",
    );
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

// POST /api/documents: upload one PDF or photo (form field "file").
// Extracts its text (a photo's is read by the AI), embeds it, saves the file to S3 and stores everything in MongoDB.
documentsRouter.post("/", requireSignIn, upload.single("file"), async (req, res) => {
  const userId = await requireUserId(req);
  const { file, kind } = requireFile(req.file);
  const id = randomUUID();

  // 1. Read, chunk and embed. Done before storing anything.
  const { pageCount, chunks } = await readAndEmbed(id, userId, file, kind);

  // 2. Save the original file to S3.
  const fileKey = await saveFile(id, file.buffer, file.mimetype);

  const record: DocumentRecord = {
    _id: id,
    userId,
    title: titleFromFileName(file.originalname),
    fileName: file.originalname,
    fileKey,
    kind,
    mimeType: file.mimetype,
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
    await deleteFile(fileKey).catch(() => undefined);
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

// GET /api/documents/:id/file: the original PDF or photo, shown in the browser rather than downloaded.
documentsRouter.get("/:id/file", async (req, res) => {
  const record = await requireDocument(req.params.id, await requireUserId(req));
  const file = await readFile(record.fileKey);

  res.setHeader("Content-Type", record.mimeType ?? "application/pdf");
  // "inline" opens it in the browser's PDF viewer; the file name is used if the user saves it.
  res.setHeader("Content-Disposition", `inline; filename*=UTF-8''${encodeURIComponent(record.fileName)}`);
  res.send(Buffer.from(file));
});

// PUT /api/documents/:id/file: replace a document's file with a PDF or photo (form field "file").
// The title and upload date stay; the text, embeddings and stored file are swapped for the new ones.
documentsRouter.put("/:id/file", requireSignIn, upload.single("file"), async (req, res) => {
  const userId = await requireUserId(req);
  const { file, kind } = requireFile(req.file);
  const record = await requireDocument(req.params.id, userId);

  // Read and embed first: if the new file is unusable, the old version is left untouched.
  const { pageCount, chunks } = await readAndEmbed(record._id, userId, file, kind);

  // Swap the old chunks (and their embeddings) for the new ones.
  // If this fails half-way, the document keeps showing and replacing it again fixes it.
  await chunksCollection.deleteMany({ documentId: record._id });
  await chunksCollection.insertMany(chunks);
  // Same type: same key, so this overwrites the old file. A different type (PDF → photo) gets a new key.
  const fileKey = await saveFile(record._id, file.buffer, file.mimetype);

  const updated: DocumentRecord = {
    ...record,
    fileName: file.originalname,
    fileKey,
    kind,
    mimeType: file.mimetype,
    pages: pageCount,
    chunkCount: chunks.length,
  };
  await documentsCollection.updateOne(
    { _id: record._id },
    {
      $set: {
        fileName: updated.fileName,
        fileKey: updated.fileKey,
        kind: updated.kind,
        mimeType: updated.mimeType,
        pages: updated.pages,
        chunkCount: updated.chunkCount,
      },
    },
  );
  if (fileKey !== record.fileKey) {
    await deleteFile(record.fileKey).catch((error: unknown) => {
      console.error(`Couldn't delete the old file ${record.fileKey} from S3:`, error);
    });
  }
  res.json({ document: toSummary(updated) });
});

// DELETE /api/documents/:id: delete a document, all its chunks and embeddings, and its file in S3.
documentsRouter.delete("/:id", async (req, res) => {
  const record = await requireDocument(req.params.id, await requireUserId(req));

  // Chunks first, so the document stops being searchable straight away.
  await chunksCollection.deleteMany({ documentId: record._id });
  await documentsCollection.deleteOne({ _id: record._id });
  try {
    await deleteFile(record.fileKey);
  } catch (error) {
    // The document is already gone for the user; a leftover file in S3 is only logged.
    console.error(`Couldn't delete ${record.fileKey} from S3:`, error);
  }

  res.status(204).end();
});
