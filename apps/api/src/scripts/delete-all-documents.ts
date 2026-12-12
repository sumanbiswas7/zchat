// Deletes EVERY document: their chunks and embeddings in MongoDB and their files in S3. Users are kept.
// Used once when sign-in was added, since documents uploaded before then have no owner.
// Run with: pnpm --filter @zchat/api db:delete-all-documents

import { chunksCollection, closeMongo, documentsCollection } from "../lib/mongo.js";
import { deleteFile } from "../lib/storage.js";

const documents = await documentsCollection.find({}, { projection: { fileKey: 1 } }).toArray();
console.log(`Deleting ${documents.length} documents…`);

for (const document of documents) {
  try {
    await deleteFile(document.fileKey);
  } catch (error) {
    console.error(`Couldn't delete ${document.fileKey} from S3:`, error);
  }
}
const chunks = await chunksCollection.deleteMany({});
const deleted = await documentsCollection.deleteMany({});
console.log(`Deleted ${deleted.deletedCount} documents and ${chunks.deletedCount} chunks.`);

await closeMongo();
