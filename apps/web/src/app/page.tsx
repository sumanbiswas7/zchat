import { Button, cn } from "@zchat/ui";
import { ChatPanel } from "./_components/chat-panel";
import { DocLibrary } from "./_components/doc-library";
import { PlusIcon } from "./_components/icons";
import type { LibraryChunk, LibraryDoc, LibraryTopic } from "./_components/library";
import { panelClasses } from "./_components/panel";

export default function ChatPage() {
  // TODO: load the user's documents, topics and snippets from the API.
  const docs: LibraryDoc[] = [];
  const topics: LibraryTopic[] = [];
  const chunks: LibraryChunk[] = [];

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
        <span className="text-sm font-semibold tracking-tight">Z-Chat</span>
        <span className="h-4 w-px bg-border" aria-hidden="true" />
        <span className="text-xs whitespace-nowrap text-muted-foreground">
          {docs.length === 0 ? "No documents yet" : `${docs.length} documents`}
        </span>
        {/* Not wired up yet. */}
        <Button variant="secondary" size="icon-sm" aria-label="Upload PDF">
          <PlusIcon />
        </Button>
      </header>

      <ChatPanel docCount={docs.length} />
    </div>
  );
}
