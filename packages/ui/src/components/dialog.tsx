"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "../lib/cn";
import { Button } from "./button";

export type DialogProps = {
  open: boolean;
  /** Called on Escape, on a click outside the dialog and on the close button. */
  onClose: () => void;
  title: string;
  description?: string;
  /** Width: md (512px, default) or lg (672px). */
  size?: "md" | "lg";
  /** Shown under the content, e.g. action buttons. */
  footer?: ReactNode;
  className?: string;
  children: ReactNode;
};

/**
 * A modal built on the native <dialog> element: it traps focus, closes on Escape
 * and dims the page behind it. The body scrolls when the content is tall.
 */
export function Dialog({ open, onClose, title, description, size = "md", footer, className, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  // Keep the native dialog in step with `open`.
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      // A click on the dialog element itself (not its content) is a click on the backdrop.
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className={cn(
        "m-auto w-[calc(100%-2rem)] rounded-xl border border-border bg-background p-0 text-foreground shadow-floating",
        size === "lg" ? "max-w-2xl" : "max-w-lg",
        "backdrop:bg-foreground/20 backdrop:backdrop-blur-sm",
        className,
      )}
    >
      <div className="flex max-h-[80dvh] flex-col">
        <div className="flex items-start gap-4 p-6 pb-4">
          <div className="flex flex-1 flex-col gap-1">
            <h2 className="text-base font-semibold text-foreground">{title}</h2>
            {description && <p className="text-sm text-muted-foreground">{description}</p>}
          </div>
          <Button variant="ghost" size="icon-sm" aria-label="Close" onClick={onClose} className="-mt-1 -mr-2">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">{children}</div>
        {footer && <div className="flex items-center gap-2 border-t border-border px-6 py-4">{footer}</div>}
      </div>
    </dialog>
  );
}
