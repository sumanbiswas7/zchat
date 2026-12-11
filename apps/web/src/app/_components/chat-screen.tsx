"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, cn } from "@zchat/ui";
import { uploadDocument } from "./api";
import { ChatPanel } from "./chat-panel";
import { DocLibrary } from "./doc-library";
import { PlusIcon, SpinnerIcon } from "./icons";
import type { LibraryDoc } from "./library";
import { panelClasses } from "./panel";

type UploadState =
  | { status: "idle" }
  | { status: "uploading"; fileName: string; current: number; total: number }
  | { status: "error"; message: string };

type ChatScreenProps = {
  /** Documents placed on screen (at most one per library spot). */
  docs: LibraryDoc[];
  /** Every uploaded document, including ones not drawn. */
  totalDocs: number;
  /** Set when the documents couldn't be loaded. */
  loadError?: string;
};

export function ChatScreen({ docs, totalDocs, loadError }: ChatScreenProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [upload, setUpload] = useState<UploadState>(
    loadError ? { status: "error", message: loadError } : { status: "idle" },
  );
  const isUploading = upload.status === "uploading";

  function openFilePicker() {
    fileInputRef.current?.click();
  }

  // Uploads one file at a time. Each finished file shows up straight away.
  async function uploadFiles(files: File[]) {
    for (const [index, file] of files.entries()) {
      setUpload({ status: "uploading", fileName: file.name, current: index + 1, total: files.length });
      try {
        await uploadDocument(file);
      } catch (error) {
        setUpload({ status: "error", message: error instanceof Error ? error.message : "Upload failed." });
        return;
      }
      router.refresh();
    }
    setUpload({ status: "idle" });
  }

  return (
    <div className="relative h-dvh overflow-hidden bg-surface">
      <DocLibrary docs={docs} topics={[]} chunks={[]} />

      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf"
        multiple
        hidden
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = ""; // so picking the same file again still triggers a change
          if (files.length > 0) void uploadFiles(files);
        }}
      />

      <div className="absolute top-4 left-1/2 z-30 flex -translate-x-1/2 flex-col items-center gap-2">
        {/* Small top bar, styled like the message box. */}
        <header className={cn(panelClasses, "flex h-12 items-center gap-3 pr-2 pl-4")}>
          <span className="text-sm font-semibold tracking-tight">Z-Chat</span>
          <span className="h-4 w-px bg-border" aria-hidden="true" />
          <span className="text-xs whitespace-nowrap text-muted-foreground">
            {totalDocs === 0 ? "No documents yet" : `${totalDocs} ${totalDocs === 1 ? "document" : "documents"}`}
          </span>
          <Button
            variant="secondary"
            size="icon-sm"
            aria-label="Upload PDFs"
            onClick={openFilePicker}
            disabled={isUploading}
          >
            {isUploading ? <SpinnerIcon className="animate-spin" /> : <PlusIcon />}
          </Button>
        </header>

        {/* Upload progress and errors. */}
        <div role="status" aria-live="polite">
          {upload.status === "uploading" && (
            <p className={cn(panelClasses, "flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground")}>
              <SpinnerIcon className="size-3.5 animate-spin" />
              Reading and indexing {upload.fileName}
              {upload.total > 1 && ` (${upload.current} of ${upload.total})`}…
            </p>
          )}
          {upload.status === "error" && (
            <p className={cn(panelClasses, "flex items-center gap-3 py-1.5 pr-1.5 pl-3 text-xs text-danger")}>
              {upload.message}
              <Button variant="ghost" size="sm" onClick={() => setUpload({ status: "idle" })}>
                Dismiss
              </Button>
            </p>
          )}
        </div>
      </div>

      <ChatPanel docCount={totalDocs} onUpload={openFilePicker} isUploading={isUploading} />
    </div>
  );
}
