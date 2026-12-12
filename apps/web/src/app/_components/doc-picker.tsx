"use client";

import { cn } from "@zchat/ui";
import type { DocumentSummary } from "./api";
import { CheckIcon, FileIcon, ImageIcon } from "./icons";
import { panelClasses } from "./panel";

type DocPickerProps = {
  /** The documents to show (already filtered by what was typed after "@"). */
  documents: DocumentSummary[];
  selectedIds: string[];
  /** The row highlighted with the arrow keys. */
  activeIndex: number;
  onToggle: (id: string) => void;
};

export const DOC_PICKER_ID = "doc-picker";

/** "@" menu above the message box: pick which documents a question is about. */
export function DocPicker({ documents, selectedIds, activeIndex, onToggle }: DocPickerProps) {
  return (
    <div className={cn(panelClasses, "absolute right-0 bottom-full left-0 mb-2 overflow-hidden")}>
      <p className="border-b border-border px-3 py-2 text-xs text-muted-foreground">
        Ask about specific documents. Leave empty to search all of them.
      </p>
      {documents.length === 0 ? (
        <p className="px-3 py-3 text-sm text-subtle-foreground">No documents match.</p>
      ) : (
        <ul id={DOC_PICKER_ID} role="listbox" aria-multiselectable="true" className="max-h-60 overflow-y-auto p-1">
          {documents.map((doc, index) => {
            const isSelected = selectedIds.includes(doc.id);
            return (
              <li
                key={doc.id}
                id={`${DOC_PICKER_ID}-${doc.id}`}
                role="option"
                aria-selected={isSelected}
                // mousedown + preventDefault keeps focus in the message box.
                onMouseDown={(event) => {
                  event.preventDefault();
                  onToggle(doc.id);
                }}
                className={cn(
                  "flex cursor-pointer items-center gap-2 rounded-sm px-2 py-2 text-sm",
                  index === activeIndex ? "bg-muted" : "hover:bg-muted",
                )}
              >
                {doc.kind === "image" ? (
                  <ImageIcon className="size-4 shrink-0 text-muted-foreground" />
                ) : (
                  <FileIcon className="size-4 shrink-0 text-muted-foreground" />
                )}
                <span className="min-w-0 flex-1 truncate">{doc.title}</span>
                <span className="shrink-0 text-xs text-subtle-foreground">
                  {doc.kind === "image" ? "Photo" : `${doc.pages} ${doc.pages === 1 ? "page" : "pages"}`}
                </span>
                <CheckIcon className={cn("size-4 shrink-0", isSelected ? "text-foreground" : "invisible")} />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
