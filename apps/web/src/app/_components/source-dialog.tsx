"use client";

import type { ReactNode } from "react";
import { buttonClasses, Dialog } from "@zchat/ui";
import { documentFileUrl, type ChatSource } from "./api";
import { ExternalLinkIcon } from "./icons";

type SourceDialogProps = {
  /** The source to show; null keeps the dialog closed. */
  source: ChatSource | null;
  onClose: () => void;
};

/** Escapes characters that mean something in a regular expression, so a quote is matched literally. */
function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * The passage with every highlight wrapped in <mark>. Case and spacing (spaces, line breaks) don't
 * have to match exactly, since the PDF's text often breaks lines where the quote doesn't.
 */
function highlight(passage: string, highlights: string[]): ReactNode[] {
  const patterns = highlights
    .map((quote) => quote.trim().split(/\s+/).map(escapeRegExp).join("\\s+"))
    .filter((pattern) => pattern !== "");
  if (patterns.length === 0) return [passage];

  // With a capturing group, split() keeps the matches: every odd item is a highlighted part.
  const parts = passage.split(new RegExp(`(${patterns.join("|")})`, "gi"));
  return parts.map((part, index) =>
    index % 2 === 1 ? (
      <mark key={index} className="bg-highlight px-0.5 text-highlight-foreground">
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

/** The passages an answer used from one page, with the words it used highlighted and a link to that page of the PDF. */
export function SourceDialog({ source, onClose }: SourceDialogProps) {
  return (
    <Dialog
      open={source !== null}
      onClose={onClose}
      size="lg"
      title={source ? `${source.title} · p. ${source.page}` : ""}
      description="The text from this page that the answer is based on. The highlighted words are the ones it used."
      footer={
        source && (
          <a
            // "#page=" makes the browser's PDF viewer open at that page.
            href={`${documentFileUrl(source.documentId)}#page=${source.page}`}
            target="_blank"
            rel="noreferrer"
            className={buttonClasses({ variant: "secondary", size: "sm" })}
          >
            <ExternalLinkIcon />
            Open PDF at page {source.page}
          </a>
        )
      }
    >
      {source && (
        <div className="flex flex-col gap-3">
          {source.passages.map((passage, index) => (
            <blockquote
              key={index}
              className="rounded-md border-l-2 border-accent bg-surface px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap text-foreground"
            >
              {highlight(passage, source.highlights)}
            </blockquote>
          ))}
        </div>
      )}
    </Dialog>
  );
}
