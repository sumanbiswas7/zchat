// Talking to the Express API from server components. The API is called directly (API_URL),
// passing along the visitor's cookies so it knows who is signed in.

import { headers } from "next/headers";
import { readError, type DocumentSummary } from "./api";

const API_URL = process.env.API_URL ?? "http://localhost:4000";

/** The visitor's cookies, to send on to the API. */
async function cookieHeader(): Promise<HeadersInit> {
  const cookie = (await headers()).get("cookie");
  return cookie ? { cookie } : {};
}

export type SignedInUser = { email: string };

/** The signed-in user, or null when nobody is signed in. */
export async function getSignedInUser(): Promise<SignedInUser | null> {
  const response = await fetch(`${API_URL}/api/auth/get-session`, { headers: await cookieHeader(), cache: "no-store" });
  if (!response.ok) throw new Error(await readError(response, "Couldn't check who is signed in."));

  // Better Auth answers `{ session, user }`, or null when signed out.
  const body: unknown = await response.json();
  if (typeof body !== "object" || body === null || !("user" in body)) return null;
  const user = body.user;
  if (typeof user !== "object" || user === null || !("email" in user) || typeof user.email !== "string") return null;
  return { email: user.email };
}

/** The signed-in user's documents, newest first. */
export async function getDocuments(): Promise<DocumentSummary[]> {
  const response = await fetch(`${API_URL}/api/documents`, { headers: await cookieHeader(), cache: "no-store" });
  if (!response.ok) throw new Error(await readError(response, "Couldn't load your documents."));
  const data: { documents: DocumentSummary[] } = await response.json();
  return data.documents;
}
