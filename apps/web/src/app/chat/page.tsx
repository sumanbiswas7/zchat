import type { Metadata } from "next";
import Link from "next/link";
import { Button, cn } from "@zchat/ui";
import { ChatPanel } from "./_components/chat-panel";
import { DocLibrary } from "./_components/doc-library";
import { PlusIcon } from "./_components/icons";
import { panelClasses } from "./_components/panel";
import {
  sampleChunks,
  sampleDocs,
  sampleTopics,
  suggestedQuestions,
  type LibraryChunk,
  type LibraryDoc,
  type LibraryTopic,
} from "./_components/mock-docs";

export const metadata: Metadata = {
  title: "Chat · Z-Chat",
};

type ChatPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ChatPage({ searchParams }: ChatPageProps) {
  // No uploads yet, so the library starts empty. `/chat?sample=1` shows sample documents.
  const { sample } = await searchParams;
  const showSample = sample === "1";
  const docs: LibraryDoc[] = showSample ? sampleDocs : [];
  const topics: LibraryTopic[] = showSample ? sampleTopics : [];
  const chunks: LibraryChunk[] = showSample ? sampleChunks : [];

  return (
    <div className="relative h-dvh overflow-hidden bg-surface">
      <DocLibrary docs={docs} topics={topics} chunks={chunks} />

      {/* Small top bar, styled like the message box. */}
      <header
        className={cn(
          panelClasses,
          "absolute top-4 left-1/2 z-30 flex h-12 -translate-x-1/2 items-center gap-3 pr-2 pl-4",
        )}
      >
        <Link href="/" className="text-sm font-semibold tracking-tight">
          Z-Chat
        </Link>
        <span className="h-4 w-px bg-border" aria-hidden="true" />
        <span className="text-xs whitespace-nowrap text-muted-foreground">
          {docs.length === 0 ? "No documents yet" : `${docs.length} documents`}
        </span>
        {/* Not wired up yet. */}
        <Button variant="secondary" size="icon-sm" aria-label="Upload PDF">
          <PlusIcon />
        </Button>
      </header>

      <ChatPanel docCount={docs.length} suggestions={suggestedQuestions} />
    </div>
  );
}
