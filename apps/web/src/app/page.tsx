import { getDocuments, type DocumentSummary } from "./_components/api";
import { ChatScreen } from "./_components/chat-screen";
import { placeDocs } from "./_components/place-docs";

export default async function HomePage() {
  let documents: DocumentSummary[] = [];
  let loadError: string | undefined;
  try {
    documents = await getDocuments();
  } catch {
    loadError = "Can't reach the API. Is it running?";
  }

  return <ChatScreen docs={placeDocs(documents)} totalDocs={documents.length} loadError={loadError} />;
}
