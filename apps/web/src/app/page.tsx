import { redirect } from "next/navigation";
import type { DocumentSummary } from "./_components/api";
import { ChatScreen } from "./_components/chat-screen";
import { placeDocs } from "./_components/place-docs";
import { getDocuments, getSignedInUser } from "./_components/server-api";

export default async function HomePage() {
  // Signed out, or the API can't say who is signed in: go to sign-in (which explains an unreachable API).
  const user = await getSignedInUser().catch(() => null);
  if (!user) redirect("/sign-in");

  let documents: DocumentSummary[] = [];
  let loadError: string | undefined;
  try {
    documents = await getDocuments();
  } catch {
    loadError = "Couldn't load your documents. Try reloading the page.";
  }

  return <ChatScreen docs={placeDocs(documents)} documents={documents} userEmail={user.email} loadError={loadError} />;
}
