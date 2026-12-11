import express, { type ErrorRequestHandler } from "express";
import multer from "multer";
import { port } from "./env.js";
import { EmbeddingRateLimitError } from "./lib/embeddings.js";
import { documentsRouter, HttpError } from "./routes/documents.js";

const app = express();
app.use(express.json());

// The web app proxies /api/* to this server.
app.use("/api/documents", documentsRouter);

// Every error becomes a JSON response: { error: "message" }.
const handleError: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  if (error instanceof EmbeddingRateLimitError) {
    console.error(error.message);
    res.status(429).json({ error: "The embedding service is busy (rate limit). Try again in a minute." });
    return;
  }
  if (error instanceof multer.MulterError) {
    const message = error.code === "LIMIT_FILE_SIZE" ? "That file is too big. The limit is 10 MB." : error.message;
    res.status(400).json({ error: message });
    return;
  }
  console.error(error);
  res.status(500).json({ error: "Something went wrong on the server." });
};
app.use(handleError);

app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});
