import { cn } from "@zchat/ui";
import type { DocKind } from "./mock-docs";

// A tiny, made-up page layout per kind of document, so cards look different at a glance.

function Line({ width = "w-full" }: { width?: string }) {
  return <div className={cn("h-1 rounded-full bg-muted", width)} />;
}

function ReportPreview() {
  const bars = ["h-[35%]", "h-[55%]", "h-[45%]", "h-[70%]", "h-[60%]", "h-[90%]"];
  return (
    <>
      <div className="flex h-10 items-end gap-1 rounded-sm bg-surface p-1.5">
        {bars.map((height, index) => (
          <div
            key={index}
            className={cn("flex-1 rounded-[2px]", height, index === bars.length - 1 ? "bg-accent" : "bg-border")}
          />
        ))}
      </div>
      <Line />
      <Line width="w-4/5" />
    </>
  );
}

function ContactsPreview() {
  return (
    <>
      {["w-3/4", "w-2/3", "w-4/5"].map((width) => (
        <div key={width} className="flex items-center gap-2">
          <div className="size-4 shrink-0 rounded-full bg-border" />
          <div className="flex flex-1 flex-col gap-1">
            <Line width={width} />
            <Line width="w-1/2" />
          </div>
        </div>
      ))}
    </>
  );
}

function ManualPreview() {
  return (
    <>
      <div className="flex h-12 items-center justify-center rounded-sm bg-surface">
        <svg viewBox="0 0 40 24" className="h-8 text-border" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <rect x="4" y="4" width="14" height="16" rx="2" />
          <circle cx="11" cy="12" r="3" />
          <path d="M18 8h10M18 16h14M28 8l4-4M32 16l4 4" />
        </svg>
      </div>
      <Line />
      <Line width="w-2/3" />
    </>
  );
}

function PolicyPreview() {
  return (
    <>
      {["w-4/5", "w-full", "w-2/3"].map((width, index) => (
        <div key={width} className="flex items-start gap-1.5">
          <span className="text-[8px] leading-none font-semibold text-subtle-foreground">{index + 1}.</span>
          <div className="flex flex-1 flex-col gap-1">
            <Line width={width} />
            <Line width="w-1/2" />
          </div>
        </div>
      ))}
    </>
  );
}

function NotesPreview() {
  return (
    <>
      {["w-full", "w-3/4", "w-5/6", "w-2/3"].map((width) => (
        <div key={width} className="flex items-center gap-1.5">
          <div className="size-1 shrink-0 rounded-full bg-subtle-foreground" />
          <Line width={width} />
        </div>
      ))}
    </>
  );
}

function GuidePreview() {
  return (
    <>
      {["w-full", "w-2/3", "w-4/5", "w-3/4"].map((width, index) => (
        <div key={width} className="flex items-center gap-1.5">
          <div
            className={cn(
              "size-2 shrink-0 rounded-[2px] border",
              index < 2 ? "border-accent bg-accent" : "border-border bg-background",
            )}
          />
          <Line width={width} />
        </div>
      ))}
    </>
  );
}

const previews: Record<DocKind, () => React.ReactNode> = {
  Report: ReportPreview,
  Contacts: ContactsPreview,
  Manual: ManualPreview,
  Policy: PolicyPreview,
  Notes: NotesPreview,
  Guide: GuidePreview,
};

export function DocPreview({ kind }: { kind: DocKind }) {
  const Preview = previews[kind];
  return (
    <div className="flex flex-1 flex-col gap-1.5" aria-hidden="true">
      <Preview />
    </div>
  );
}
