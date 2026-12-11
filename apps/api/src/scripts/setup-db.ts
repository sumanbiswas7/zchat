// Creates the MongoDB indexes Z-Chat needs. Safe to run more than once.
// Run with: pnpm --filter @zchat/api db:setup

import { EMBEDDING_DIMENSIONS } from "../lib/embeddings.js";
import { chunksCollection, closeMongo, documentsCollection, VECTOR_INDEX_NAME } from "../lib/mongo.js";

// Regular indexes: listing ready documents, and finding/deleting a document's chunks.
await documentsCollection.createIndex({ status: 1, createdAt: -1 });
await chunksCollection.createIndex({ documentId: 1 });
console.log("Regular indexes are in place.");

// Atlas Vector Search index: finds the chunks closest to a question's embedding.
// `documentId` is a filter field, so a search can be limited to certain documents.
const existing = await chunksCollection.listSearchIndexes(VECTOR_INDEX_NAME).toArray();
if (existing.length > 0) {
  console.log(`Vector search index "${VECTOR_INDEX_NAME}" already exists.`);
} else {
  await chunksCollection.createSearchIndex({
    name: VECTOR_INDEX_NAME,
    type: "vectorSearch",
    definition: {
      fields: [
        { type: "vector", path: "embedding", numDimensions: EMBEDDING_DIMENSIONS, similarity: "cosine" },
        { type: "filter", path: "documentId" },
      ],
    },
  });
  console.log(`Vector search index "${VECTOR_INDEX_NAME}" created. Atlas takes about a minute to build it.`);
}

await closeMongo();
