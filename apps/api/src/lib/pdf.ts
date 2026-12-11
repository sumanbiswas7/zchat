import { extractText, getDocumentProxy } from "unpdf";

/** Reads a PDF and returns the text of each page (index 0 = page 1). */
export async function readPdfPages(file: Buffer): Promise<string[]> {
  const pdf = await getDocumentProxy(new Uint8Array(file));
  const { text } = await extractText(pdf, { mergePages: false });
  return text;
}
