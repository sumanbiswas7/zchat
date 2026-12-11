import multer from "multer";
import { AnswerRateLimitError } from "./lib/answer.js";
import { EmbeddingRateLimitError } from "./lib/embeddings.js";
import { HttpError } from "./routes/documents.js";

/**
 * Turns any error into an HTTP status and a message that is safe to show the user.
 * Unexpected errors are logged and get a generic message.
 */
export function describeError(error: unknown): { status: number; message: string } {
  if (error instanceof HttpError) {
    return { status: error.status, message: error.message };
  }
  if (error instanceof EmbeddingRateLimitError) {
    console.error(error.message);
    return { status: 429, message: "The embedding service is busy (rate limit). Try again in a minute." };
  }
  if (error instanceof AnswerRateLimitError) {
    console.error(error.message);
    return { status: 429, message: "The AI service is busy (rate limit or quota). Try again in a minute." };
  }
  if (error instanceof multer.MulterError) {
    const message = error.code === "LIMIT_FILE_SIZE" ? "That file is too big. The limit is 10 MB." : error.message;
    return { status: 400, message };
  }
  console.error(error);
  return { status: 500, message: "Something went wrong on the server." };
}
