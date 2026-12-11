// Splits page text into overlapping chunks for embedding.
// Chunks never cross pages, so every chunk has one exact page number to cite.

export type TextChunk = { text: string; page: number };

const CHUNK_SIZE = 1000; // characters
const CHUNK_OVERLAP = 200; // characters shared with the previous chunk, so ideas aren't cut in half

/** Splits one page's text into chunks, breaking at spaces rather than mid-word. */
function splitText(text: string): string[] {
  const chunks: string[] = [];
  let start = 0;

  while (start < text.length) {
    let end = Math.min(start + CHUNK_SIZE, text.length);

    // Not at the end yet: step back to the last space, if there's one in the second half.
    if (end < text.length) {
      const lastSpace = text.lastIndexOf(" ", end);
      if (lastSpace > start + CHUNK_SIZE / 2) end = lastSpace;
    }

    chunks.push(text.slice(start, end).trim());
    if (end === text.length) break;

    // Start the next chunk a little before this one ended, at a word boundary.
    const nextStart = end - CHUNK_OVERLAP;
    const nextSpace = text.indexOf(" ", nextStart);
    start = nextSpace === -1 || nextSpace >= end ? nextStart : nextSpace + 1;
  }

  return chunks.filter((chunk) => chunk.length > 0);
}

/** Turns the pages of a PDF into chunks tagged with their page number (starting at 1). */
export function chunkPages(pages: string[]): TextChunk[] {
  return pages.flatMap((pageText, index) => {
    const cleaned = pageText.replace(/\s+/g, " ").trim();
    return splitText(cleaned).map((text) => ({ text, page: index + 1 }));
  });
}
