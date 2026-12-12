"use client";

import { useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Button, buttonClasses, cn, Dialog, Input } from "@zchat/ui";
import {
  ACCEPTED_FILE_TYPES,
  deleteDocument,
  documentFileUrl,
  renameDocument,
  replaceDocumentFile,
  type DocumentSummary,
} from "./api";
import {
  CalendarIcon,
  ChunksIcon,
  ExternalLinkIcon,
  FileIcon,
  ImageIcon,
  PagesIcon,
  PencilIcon,
  PlusIcon,
  ReplaceIcon,
  SpinnerIcon,
  TrashIcon,
} from "./icons";

/** What the list is doing. Only one document is acted on at a time. */
type Action =
  | { kind: "none" }
  | { kind: "renaming"; id: string; title: string }
  | { kind: "confirmingDelete"; id: string }
  | { kind: "working"; id: string; message: string };

type FileManagerProps = {
  open: boolean;
  onClose: () => void;
  documents: DocumentSummary[];
  onUpload: () => void;
  isUploading: boolean;
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/** "1 page", "12 pages" */
function plural(count: number, word: string): string {
  return `${count.toLocaleString("en-GB")} ${word}${count === 1 ? "" : "s"}`;
}

/** One figure in the summary strip at the top. */
function Stat({ icon, label, value }: { icon: ReactNode; label: string; value: number }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-border bg-surface px-3 py-2.5">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-background text-muted-foreground shadow-raised-subtle">
        {icon}
      </span>
      <div className="flex min-w-0 flex-col">
        <span className="text-sm font-semibold text-foreground">{value.toLocaleString("en-GB")}</span>
        <span className="truncate text-xs text-muted-foreground">{label}</span>
      </div>
    </div>
  );
}

/** A small icon + text pair in a row's detail line. */
function Meta({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap">
      {icon}
      {children}
    </span>
  );
}

export function FileManager({ open, onClose, documents, onUpload, isUploading }: FileManagerProps) {
  const router = useRouter();
  const [action, setAction] = useState<Action>({ kind: "none" });
  const [error, setError] = useState<string | null>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  /** The document whose file is being replaced, while the file picker is open. */
  const replaceTargetRef = useRef<string | null>(null);

  const isWorking = action.kind === "working";
  const totalPages = documents.reduce((sum, doc) => sum + doc.pages, 0);
  const totalChunks = documents.reduce((sum, doc) => sum + doc.chunkCount, 0);
  const latest = documents[0]; // the API sends newest first

  /** Runs one change, shows progress on its row, then reloads the page data. */
  async function run(id: string, message: string, change: () => Promise<unknown>) {
    setError(null);
    setAction({ kind: "working", id, message });
    try {
      await change();
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
    }
    setAction({ kind: "none" });
  }

  function saveRename(id: string, title: string) {
    const trimmed = title.trim();
    const current = documents.find((doc) => doc.id === id)?.title;
    if (trimmed.length === 0 || trimmed === current) {
      setAction({ kind: "none" });
      return;
    }
    void run(id, "Saving the new title…", () => renameDocument(id, trimmed));
  }

  function pickReplacement(id: string) {
    replaceTargetRef.current = id;
    replaceInputRef.current?.click();
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      title="Files"
      description="Every PDF and photo your chat can search. Rename, replace or delete them here. Deleting a file also removes its embeddings."
      footer={
        <>
          <span className="flex-1 text-xs text-muted-foreground">
            {latest ? `Last upload ${formatDate(latest.uploadedAt)}` : "Nothing uploaded yet"}
          </span>
          <Button size="sm" onClick={onUpload} disabled={isUploading}>
            {isUploading ? <SpinnerIcon className="animate-spin" /> : <PlusIcon />}
            {isUploading ? "Uploading…" : "Upload files"}
          </Button>
        </>
      }
    >
      <input
        ref={replaceInputRef}
        type="file"
        accept={ACCEPTED_FILE_TYPES}
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          const id = replaceTargetRef.current;
          event.target.value = ""; // so picking the same file again still triggers a change
          replaceTargetRef.current = null;
          if (file && id) void run(id, `Reading and indexing ${file.name}…`, () => replaceDocumentFile(id, file));
        }}
      />

      {/* Summary */}
      <div className="mb-4 grid grid-cols-3 gap-2">
        <Stat icon={<FileIcon className="size-4" />} label="Files" value={documents.length} />
        <Stat icon={<PagesIcon className="size-4" />} label="Pages" value={totalPages} />
        <Stat icon={<ChunksIcon className="size-4" />} label="Indexed chunks" value={totalChunks} />
      </div>

      {error && (
        <p role="alert" className="mb-3 rounded-md border border-danger bg-background px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}

      {documents.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border px-6 py-10 text-center">
          <span className="flex size-10 items-center justify-center rounded-md bg-muted text-muted-foreground">
            <FileIcon className="size-5" />
          </span>
          <div className="flex flex-col gap-1">
            <p className="text-sm font-medium text-foreground">No files yet</p>
            <p className="text-xs text-muted-foreground">Upload a PDF or a photo and it shows up here once it's indexed.</p>
          </div>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {documents.map((doc) => {
            const isRenaming = action.kind === "renaming" && action.id === doc.id;
            const isConfirmingDelete = action.kind === "confirmingDelete" && action.id === doc.id;
            const isBusy = action.kind === "working" && action.id === doc.id;

            return (
              <li
                key={doc.id}
                className={cn(
                  "flex flex-col gap-3 rounded-lg border bg-background p-3 shadow-raised-subtle transition",
                  isConfirmingDelete ? "border-danger" : "border-border",
                )}
              >
                <div className="flex items-start gap-3">
                  {/* Photo thumbnail, or a PDF badge */}
                  {doc.kind === "image" ? (
                    // A plain <img>: the photo comes from our own API with the session cookie.
                    <img
                      src={documentFileUrl(doc.id)}
                      alt=""
                      loading="lazy"
                      className="size-10 shrink-0 rounded-md border border-border bg-surface object-cover"
                    />
                  ) : (
                    <span className="flex size-10 shrink-0 flex-col items-center justify-center gap-0.5 rounded-md border border-border bg-surface text-muted-foreground">
                      <FileIcon className="size-4" />
                      <span className="text-[9px] leading-none font-semibold tracking-wide">PDF</span>
                    </span>
                  )}

                  {/* Title, file name and details, or the rename field. */}
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    {isRenaming ? (
                      <form
                        className="flex items-center gap-2"
                        onSubmit={(event) => {
                          event.preventDefault();
                          saveRename(doc.id, action.title);
                        }}
                      >
                        <Input
                          aria-label="New title"
                          value={action.title}
                          autoFocus
                          maxLength={200}
                          className="h-8"
                          onChange={(event) => setAction({ ...action, title: event.target.value })}
                          onKeyDown={(event) => {
                            // Escape cancels the rename instead of closing the whole dialog.
                            if (event.key === "Escape") {
                              event.preventDefault();
                              setAction({ kind: "none" });
                            }
                          }}
                        />
                        <Button variant="ghost" size="sm" onClick={() => setAction({ kind: "none" })}>
                          Cancel
                        </Button>
                        <Button type="submit" size="sm">
                          Save
                        </Button>
                      </form>
                    ) : (
                      <span className="truncate text-sm font-medium text-foreground">{doc.title}</span>
                    )}
                    <span className="truncate text-xs text-subtle-foreground" title={doc.fileName}>
                      {doc.fileName}
                    </span>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      {doc.kind === "image" ? (
                        <Meta icon={<ImageIcon className="size-3.5" />}>Photo</Meta>
                      ) : (
                        <Meta icon={<PagesIcon className="size-3.5" />}>{plural(doc.pages, "page")}</Meta>
                      )}
                      <Meta icon={<ChunksIcon className="size-3.5" />}>{plural(doc.chunkCount, "chunk")}</Meta>
                      <Meta icon={<CalendarIcon className="size-3.5" />}>{formatDate(doc.uploadedAt)}</Meta>
                    </div>
                  </div>

                  {/* Row actions */}
                  {isBusy ? (
                    <span className="flex size-8 shrink-0 items-center justify-center text-muted-foreground">
                      <SpinnerIcon className="size-4 animate-spin" />
                    </span>
                  ) : (
                    !isRenaming &&
                    !isConfirmingDelete && (
                      <div className="flex shrink-0 items-center gap-1">
                        <a
                          href={documentFileUrl(doc.id)}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Open ${doc.title} in a new tab`}
                          title="Open file"
                          className={buttonClasses({ variant: "secondary", size: "icon-sm" })}
                        >
                          <ExternalLinkIcon />
                        </a>
                        <Button
                          variant="secondary"
                          size="icon-sm"
                          aria-label={`Rename ${doc.title}`}
                          title="Rename"
                          disabled={isWorking}
                          onClick={() => setAction({ kind: "renaming", id: doc.id, title: doc.title })}
                        >
                          <PencilIcon />
                        </Button>
                        <Button
                          variant="secondary"
                          size="icon-sm"
                          aria-label={`Replace the file of ${doc.title}`}
                          title="Replace file"
                          disabled={isWorking}
                          onClick={() => pickReplacement(doc.id)}
                        >
                          <ReplaceIcon />
                        </Button>
                        <Button
                          variant="secondary"
                          size="icon-sm"
                          aria-label={`Delete ${doc.title}`}
                          title="Delete"
                          disabled={isWorking}
                          onClick={() => setAction({ kind: "confirmingDelete", id: doc.id })}
                        >
                          <span className="text-danger">
                            <TrashIcon />
                          </span>
                        </Button>
                      </div>
                    )
                  )}
                </div>

                {/* Progress for this row. */}
                {isBusy && (
                  <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">{action.message}</p>
                )}

                {/* Delete confirmation, under the row it belongs to. */}
                {isConfirmingDelete && (
                  <div className="flex flex-wrap items-center gap-3 rounded-md bg-muted px-3 py-2">
                    <span className="text-danger">
                      <TrashIcon className="size-4" />
                    </span>
                    <p className="min-w-0 flex-1 text-xs text-foreground">
                      Delete this file and its {plural(doc.chunkCount, "embedding")}? This can't be undone.
                    </p>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="sm" onClick={() => setAction({ kind: "none" })}>
                        Cancel
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() =>
                          void run(doc.id, "Deleting the file and its embeddings…", () => deleteDocument(doc.id))
                        }
                      >
                        <TrashIcon />
                        Delete
                      </Button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Dialog>
  );
}
