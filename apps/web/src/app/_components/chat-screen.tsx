"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, cn } from "@zchat/ui";
import { ACCEPTED_FILE_TYPES, signOut, uploadDocument, type DocumentSummary } from "./api";
import { ChatPanel } from "./chat-panel";
import { DocLibrary } from "./doc-library";
import { FileManager } from "./file-manager";
import { FolderIcon, PlusIcon, SpinnerIcon } from "./icons";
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
  documents: DocumentSummary[];
  /** The signed-in user's email. */
  userEmail: string;
  /** Set when the documents couldn't be loaded. */
  loadError?: string;
};

/** "suman.biswas@gmail.com" → "suman.biswas": short enough for the top bar. */
function shortName(email: string): string {
  return email.split("@")[0] || email;
}

export function ChatScreen({ docs, documents, userEmail, loadError }: ChatScreenProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [upload, setUpload] = useState<UploadState>(
    loadError ? { status: "error", message: loadError } : { status: "idle" },
  );
  const [isFileManagerOpen, setFileManagerOpen] = useState(false);
  const isUploading = upload.status === "uploading";

  async function handleSignOut() {
    try {
      await signOut();
      router.push("/sign-in");
    } catch (error) {
      setUpload({ status: "error", message: error instanceof Error ? error.message : "Couldn't sign out." });
    }
  }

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
        accept={ACCEPTED_FILE_TYPES}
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
        <header className={cn(panelClasses, "flex h-12 items-center gap-1 px-2")}>
          <div className="flex items-center gap-2 pr-2 pl-1">
            <span
              className="flex size-6 items-center justify-center rounded-sm bg-linear-to-b from-accent-top to-accent text-xs font-bold text-accent-foreground shadow-raised"
              aria-hidden="true"
            >
              Z
            </span>
            <span className="text-sm font-semibold tracking-tight">Z-Chat</span>
          </div>
          <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
          <Button variant="ghost" size="sm" onClick={() => setFileManagerOpen(true)}>
            <FolderIcon />
            Files
          </Button>
          <Button variant="ghost" size="sm" onClick={openFilePicker} disabled={isUploading}>
            {isUploading ? <SpinnerIcon className="animate-spin" /> : <PlusIcon />}
            {isUploading ? "Uploading" : "Upload"}
          </Button>
          <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
          <span className="flex items-center gap-1.5 px-1" title={`Signed in as ${userEmail}`}>
            <span
              className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground uppercase"
              aria-hidden="true"
            >
              {userEmail.charAt(0)}
            </span>
            <span className="max-w-24 truncate text-xs text-muted-foreground">
              <span className="sr-only">Signed in as </span>
              {shortName(userEmail)}
            </span>
          </span>
          <Button variant="ghost" size="sm" onClick={() => void handleSignOut()}>
            Sign out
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

      <FileManager
        open={isFileManagerOpen}
        onClose={() => setFileManagerOpen(false)}
        documents={documents}
        onUpload={openFilePicker}
        isUploading={isUploading}
      />

      <ChatPanel documents={documents} onUpload={openFilePicker} isUploading={isUploading} />
    </div>
  );
}
