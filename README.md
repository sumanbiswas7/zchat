# Z-Chat

- Anyone can sign up, upload their own docs chat with them.
  User can upload docs: contacts, policies, manuals, reports etc etc.

### Tech Stack

Turborepo, TS, NextJS, Tailwind, ExpressJS, pnpm

Storage: AWS S3 (original PDFs and photos), MongoDB Atlas with Vector Search (documents, text chunks and embeddings), Voyage AI `voyage-4-lite` (embeddings).
AI: OpenAI (answers, and reading photos into text).

### Run locally

1. Install: `pnpm install`
2. Copy `.env.example` to `.env` (repo root) and fill in MongoDB, Voyage, OpenAI and S3 details.
3. Create the database indexes (once): `pnpm --filter @zchat/api db:setup`
4. Start the web app and API: `pnpm dev`
   - Web: http://localhost:3000
   - API: http://localhost:4000

### How an upload works

`POST /api/documents` with a PDF, or a photo or screenshot as PNG, JPEG or WebP (max 10 MB):

1. Reads the text page by page and splits it into ~1,000-character chunks (chunks never cross pages, so answers can cite a page).
   A photo is read by OpenAI's vision input (same model as the answers): every piece of text in it, copied exactly, plus a short description of what it shows. That text is one "page" and is chunked the same way.
2. Embeds the chunks with Voyage AI (1,024 numbers per chunk).
3. Saves the original file to S3 at `documents/<id>.pdf` (or `.png`, `.jpg`, `.webp`).
4. Adds a `documents` record marked `processing`, stores the chunks in `chunks`, then marks the document `ready`.

If a step fails, anything already stored for that upload is removed. `GET /api/documents` lists `ready` documents, newest first.

Search uses the Atlas Vector Search index `chunks_embedding` on `chunks.embedding` (cosine), with `documentId` as a filter field.

### How a question is answered (RAG)

`POST /api/chat` with `{ question, documentIds?, history? }`:

1. **Triage.** OpenAI (`OPENAI_MODEL`, default `gpt-5-mini`) sees the message, recent history and the document titles, and decides whether it needs the documents. Small talk ("what's up"), questions about the app, and "which files do I have?" are answered right away. Every question of fact goes on to step 2, even general knowledge. Follow-ups are rewritten as standalone questions ("does that include holidays?" → "Does the annual leave allowance include public holidays?").
2. **Search.** Embeds that question with Voyage AI and finds the 8 closest chunks with vector search. With `documentIds` (files picked with `@` in the message box), only those documents are searched.
3. **Answer.** Sends those chunks to OpenAI as numbered excerpts. The model may only answer from them and must list the excerpts it used. It replies in a fixed JSON shape: `{ found, answer, sourceNumbers }`.
4. Returns `{ found, answer, sources }`, where each source is a document and page (none for small talk).

The response streams one JSON object per line, so the chat can show each step as it happens: `searching` (with the standalone question), `found` (matching documents and pages), `answering`, `text` (the reply as it's written), then a final `reply` (or `error`). The model writes `found` and its cited excerpts before the answer text, so an answer is only streamed once its sources check out; anything else goes straight to "not found". See `ChatEvent` in `apps/api/src/types.ts`.

A missing answer is better than a wrong one, so the reply is "not found" when no chunks match, when the model says the excerpts don't answer the question, or when it cites no real excerpt. `history` (the last 6 messages) only helps the model understand follow-up questions; it isn't a source.


---
- let's integrate openai. user can ask questions about the uploaded docs. no answer is better than wrong answer so the ai should read upon the embeddings and answer basically we'll use RAG in a good way.
- Remove the pin icon from the message placeholder make it an @ from there user can select a single or file to give better presice context