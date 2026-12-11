import { requireEnv } from "../env.js";

// Embeddings from Voyage AI, called over plain HTTP (no SDK needed).
// Docs: https://docs.voyageai.com/reference/embeddings-api

export const EMBEDDING_MODEL = "voyage-4-lite";
/** Vector length. Must match numDimensions of the vector search index (scripts/setup-db.ts). */
export const EMBEDDING_DIMENSIONS = 1024;

// Voyage allows up to 1,000 texts per request; smaller batches keep each request well under its token limit.
const BATCH_SIZE = 128;

/** Voyage refused the request because of its rate limit (tokens or requests per minute). */
export class EmbeddingRateLimitError extends Error {}

/** "document" for text being stored, "query" for a user's question. */
export type EmbeddingPurpose = "document" | "query";

type VoyageResponse = {
  data: { embedding: number[]; index: number }[];
};

function isVoyageResponse(body: unknown): body is VoyageResponse {
  return typeof body === "object" && body !== null && "data" in body && Array.isArray(body.data);
}

/** Turns texts into embedding vectors, in the same order. */
export async function embed(texts: string[], purpose: EmbeddingPurpose): Promise<number[][]> {
  const apiKey = requireEnv("VOYAGE_API_KEY");
  const embeddings: number[][] = [];

  for (let start = 0; start < texts.length; start += BATCH_SIZE) {
    const response = await fetch("https://api.voyageai.com/v1/embeddings", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        input: texts.slice(start, start + BATCH_SIZE),
        model: EMBEDDING_MODEL,
        input_type: purpose,
        output_dimension: EMBEDDING_DIMENSIONS,
      }),
    });
    if (response.status === 429) {
      throw new EmbeddingRateLimitError(await response.text());
    }
    if (!response.ok) {
      throw new Error(`Voyage embeddings failed (${response.status}): ${await response.text()}`);
    }
    const body: unknown = await response.json();
    if (!isVoyageResponse(body)) throw new Error("Voyage returned an unexpected response.");
    // Results carry their position in the input; sort by it to be safe.
    const batch = [...body.data].sort((a, b) => a.index - b.index).map((item) => item.embedding);
    embeddings.push(...batch);
  }

  return embeddings;
}
