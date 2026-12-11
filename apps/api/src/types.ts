/** An uploaded PDF, as returned by the API. */
export type DocumentSummary = {
  id: string;
  title: string;
  fileName: string;
  pages: number;
  chunkCount: number;
  /** ISO date string. */
  uploadedAt: string;
};
