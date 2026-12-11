// Creates the MongoDB indexes Z-Chat needs. Safe to run more than once.
// Run with: pnpm --filter @zchat/api db:setup
// (Better Auth's own collections, user/session/verification, are created as it uses them.)

import { EMBEDDING_DIMENSIONS } from "../lib/embeddings.js";
import { chunksCollection, closeMongo, documentsCollection, VECTOR_INDEX_NAME } from "../lib/mongo.js";

// Regular indexes: listing a user's ready documents, and finding/deleting a document's chunks.
await documentsCollection.createIndex({ userId: 1, status: 1, createdAt: -1 });
await chunksCollection.createIndex({ documentId: 1 });
console.log("Regular indexes are in place.");

// Atlas Vector Search index: finds the chunks closest to a question's embedding.
// `userId` and `documentId` are filter fields, so a search only sees one user's chunks,
// and can be limited further to certain documents.
const definition = {
  fields: [
    { type: "vector", path: "embedding", numDimensions: EMBEDDING_DIMENSIONS, similarity: "cosine" },
    { type: "filter", path: "userId" },
    { type: "filter", path: "documentId" },
  ],
};
const existing = await chunksCollection.listSearchIndexes(VECTOR_INDEX_NAME).toArray();
if (existing.length > 0) {
  await chunksCollection.updateSearchIndex(VECTOR_INDEX_NAME, definition);
  console.log(`Vector search index "${VECTOR_INDEX_NAME}" updated. Atlas takes about a minute to rebuild it.`);
} else {
  await chunksCollection.createSearchIndex({ name: VECTOR_INDEX_NAME, type: "vectorSearch", definition });
  console.log(`Vector search index "${VECTOR_INDEX_NAME}" created. Atlas takes about a minute to build it.`);
}

await closeMongo();
