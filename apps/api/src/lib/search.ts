import { embed } from "./embeddings.js";
import { chunksCollection, VECTOR_INDEX_NAME } from "./mongo.js";

/** A chunk that matched a question, with how close it was (0–1, higher is closer). */
export type FoundChunk = {
  documentId: string;
  page: number;
  content: string;
  score: number;
};

/** How many chunks are handed to the model as sources. */
const RESULT_COUNT = 8;
/** How many candidates Atlas compares before picking the best. ~20× the result count is Atlas's advice. */
const CANDIDATE_COUNT = 160;

/**
 * Finds the chunks closest in meaning to a question.
 * With `documentIds`, only those documents are searched; otherwise all of them.
 */
export async function searchChunks(question: string, documentIds: string[]): Promise<FoundChunk[]> {
  const [queryVector] = await embed([question], "query");
  if (!queryVector) throw new Error("Voyage returned no embedding for the question.");

  return chunksCollection
    .aggregate<FoundChunk>([
      {
        $vectorSearch: {
          index: VECTOR_INDEX_NAME,
          path: "embedding",
          queryVector,
          numCandidates: CANDIDATE_COUNT,
          limit: RESULT_COUNT,
          ...(documentIds.length > 0 && { filter: { documentId: { $in: documentIds } } }),
        },
      },
      {
        $project: {
          _id: 0,
          documentId: 1,
          page: 1,
          content: 1,
          score: { $meta: "vectorSearchScore" },
        },
      },
    ])
    .toArray();
}
