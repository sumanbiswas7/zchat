# Z-Chat

Upload docs: pdfs, images chat with the AI, docs are used as memory.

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