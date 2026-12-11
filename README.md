# Z-Chat

- Anyone can sign up, upload their own docs chat with them.
  User can upload docs: contacts, policies, manuals, reports etc etc.

### Tech Stack

Turborepo, TS, NextJS, Tailwind, ExpressJS, pnpm

Storage: AWS S3 (original PDFs), MongoDB Atlas with Vector Search (documents, text chunks and embeddings), Voyage AI `voyage-4-lite` (embeddings).

### Run locally

1. Install: `pnpm install`
2. Copy `.env.example` to `.env` (repo root) and fill in MongoDB, Voyage and S3 details.
3. Create the database indexes (once): `pnpm --filter @zchat/api db:setup`
4. Start the web app and API: `pnpm dev`
   - Web: http://localhost:3000
   - API: http://localhost:4000

### How an upload works

`POST /api/documents` with a PDF (max 10 MB):

1. Reads the text page by page and splits it into ~1,000-character chunks (chunks never cross pages, so answers can cite a page).
2. Embeds the chunks with Voyage AI (1,024 numbers per chunk).
3. Saves the original file to S3 at `documents/<id>.pdf`.
4. Adds a `documents` record marked `processing`, stores the chunks in `chunks`, then marks the document `ready`.

If a step fails, anything already stored for that upload is removed. `GET /api/documents` lists `ready` documents, newest first.

Search uses the Atlas Vector Search index `chunks_embedding` on `chunks.embedding` (cosine), with `documentId` as a filter field.


---
- let's integrate openai. user can ask questions about the uploaded docs. no answer is better than wrong answer so the ai should read upon the embeddings and answer basically we'll use RAG in a good way.
- Remove the pin icon from the message placeholder make it an @ from there user can select a single or file to give better presice context