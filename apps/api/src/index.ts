import express, { type ErrorRequestHandler } from "express";
import { toNodeHandler } from "better-auth/node";
import { port } from "./env.js";
import { describeError } from "./errors.js";
import { auth } from "./lib/auth.js";
import { chatRouter } from "./routes/chat.js";
import { documentsRouter } from "./routes/documents.js";

const app = express();

// Sign-in, sign-out and sessions (Better Auth). It reads the request body itself,
// so it comes before express.json().
app.all("/api/auth/*splat", toNodeHandler(auth));

app.use(express.json());

// The web app proxies /api/* to this server.
app.use("/api/documents", documentsRouter);
app.use("/api/chat", chatRouter);

// Every error becomes a JSON response: { error: "message" }.
const handleError: ErrorRequestHandler = (error, _req, res, _next) => {
  const { status, message } = describeError(error);
  res.status(status).json({ error: message });
};
app.use(handleError);

app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});
