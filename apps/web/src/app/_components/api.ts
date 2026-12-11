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
