import { requireEnv } from "../env.js";
import { AnswerRateLimitError, DEFAULT_MODEL } from "./answer.js";

// Reads a photo or screenshot into text with OpenAI's vision input (same API and model as the answers).
// That text is then chunked, embedded and searched exactly like a PDF's.
// Docs: https://platform.openai.com/docs/guides/images-vision

const VISION_PROMPT = `This image was uploaded by the user to their personal assistant: a photo or screenshot from their own life (for example a chat, a contact card, a schedule, a receipt, a note, an ID or a picture of something).

Write down everything in it that they might ask about later, as plain text:
1. First, every piece of readable text, copied exactly as it appears: names, phone numbers, emails, addresses, dates, times, amounts. Keep its order and structure: one line per list item or table row, "Label: value" for forms, "Name: message" for chats.
2. Then, under "Description:", a few plain sentences saying what the image is (e.g. "A WhatsApp chat with Priya", "A gym timetable") and what it shows that the text doesn't.

Never guess text you can't read: write [unreadable] instead. No markdown, no commentary.`;

type CompletionResponse = {
  choices: { message: { content: string | null } }[];
};

function isCompletionResponse(body: unknown): body is CompletionResponse {
  return typeof body === "object" && body !== null && "choices" in body && Array.isArray(body.choices);
}

/** Returns the text and a short description of an image (PNG, JPEG or WebP). */
export async function readImageText(file: Buffer, mimeType: string): Promise<string> {
  const apiKey = requireEnv("OPENAI_API_KEY");
  const model = process.env.OPENAI_MODEL?.trim() || DEFAULT_MODEL;

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: VISION_PROMPT },
            // The image travels inside the request as a data URL, so it never needs a public link.
            { type: "image_url", image_url: { url: `data:${mimeType};base64,${file.toString("base64")}` } },
          ],
        },
      ],
    }),
  });
  if (response.status === 429) {
    throw new AnswerRateLimitError(await response.text());
  }
  if (!response.ok) {
    throw new Error(`OpenAI image reading failed (${response.status}): ${await response.text()}`);
  }
  const body: unknown = await response.json();
  if (!isCompletionResponse(body)) throw new Error("OpenAI returned an unexpected response for the image.");
  return body.choices[0]?.message.content?.trim() ?? "";
}
