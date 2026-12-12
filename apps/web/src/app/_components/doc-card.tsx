import { cn } from "@zchat/ui";
import { documentFileUrl } from "./api";
import { DocPreview } from "./doc-preview";
import { kindLabels, type DocDepth, type DocPlacement, type LibraryDoc } from "./library";

// Further-away cards are smaller, fainter and slightly blurred.
const depthStyles: Record<DocDepth, { scale: number; className: string }> = {
  0: { scale: 1, className: "z-3 opacity-100" },
  1: { scale: 0.85, className: "z-2 opacity-90" },
  2: { scale: 0.7, className: "z-1 opacity-70 blur-[1px]" },
};

const sheetTilts = ["rotate-[4deg]", "-rotate-[3deg]"];

/** Places a card on the screen: position, tilt, depth and the active (hovered) look. */
function FloatingSlot({
  doc,
  isActive,
  onActiveChange,
  children,
}: {
  doc: DocPlacement;
  isActive: boolean;
  onActiveChange?: (id: string | null) => void;
  children: React.ReactNode;
}) {
  const depth = depthStyles[doc.depth];
  // When active, the card straightens, comes forward and sharpens.
  const rotate = isActive ? 0 : doc.rotate;
  const scale = isActive ? depth.scale * 1.08 : depth.scale;

  return (
    <li
      className={cn(
        "pointer-events-auto absolute transition-[transform,opacity,filter] duration-300 ease-out",
        isActive ? "z-20 opacity-100 blur-none" : depth.className,
      )}
      style={{
        left: `${doc.x}%`,
        top: `${doc.y}%`,
        transform: `translate(-50%, -50%) rotate(${rotate}deg) scale(${scale})`,
      }}
      onMouseEnter={() => onActiveChange?.(doc.id)}
      onMouseLeave={() => onActiveChange?.(null)}
    >
      {/* Each card drifts on its own beat. */}
      <div className="relative motion-safe:animate-float" style={{ animationDelay: `${(doc.x + doc.y) % 9}s` }}>
        {children}
      </div>
    </li>
  );
}

type DocCardProps = {
  doc: LibraryDoc;
  isActive: boolean;
  onActiveChange: (id: string | null) => void;
};

/** An uploaded document. Longer documents show extra sheets behind them; photos show the photo itself. */
export function DocCard({ doc, isActive, onActiveChange }: DocCardProps) {
  const sheetCount = doc.pages > 20 ? 2 : doc.pages > 5 ? 1 : 0;

  return (
    <FloatingSlot doc={doc} isActive={isActive} onActiveChange={onActiveChange}>
      {sheetTilts.slice(0, sheetCount).map((tilt) => (
        <div
          key={tilt}
          className={cn("absolute inset-0 rounded-lg border border-border bg-background shadow-raised-subtle", tilt)}
        />
      ))}
      <article className="relative flex aspect-[3/4] w-40 flex-col gap-3 rounded-lg border border-border bg-background p-3 shadow-floating">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-medium tracking-wider text-subtle-foreground uppercase">{doc.dateLabel}</span>
          <span className="rounded-sm bg-accent px-1.5 py-0.5 text-[10px] font-semibold text-accent-foreground">
            {doc.fileKind === "image" ? "Photo" : "PDF"}
          </span>
        </div>
        <h3 className="text-[13px] leading-snug font-semibold text-foreground">{doc.title}</h3>
        {doc.fileKind === "image" ? (
          // A plain <img>: the photo comes from our own API with the session cookie, so Next's image optimiser can't fetch it.
          <img
            src={documentFileUrl(doc.id)}
            alt=""
            loading="lazy"
            className="min-h-0 flex-1 rounded-sm border border-border bg-surface object-cover"
          />
        ) : (
          <>
            <DocPreview kind={doc.kind} />
            <span className="text-[11px] text-muted-foreground">{doc.pages} pages</span>
          </>
        )}
      </article>
    </FloatingSlot>
  );
}

/** An empty slot shown before any upload: hints at the kind of document that could go there. */
export function GhostCard({ doc }: { doc: DocPlacement }) {
  return (
    <FloatingSlot doc={doc} isActive={false}>
      <div className="flex aspect-[3/4] w-40 flex-col gap-3 rounded-lg border-2 border-dashed border-border bg-background/50 p-3 backdrop-blur-[2px]">
        <span className="text-[10px] font-medium tracking-wider text-subtle-foreground uppercase">
          {kindLabels[doc.kind]}
        </span>
        <div className="flex flex-col gap-1.5" aria-hidden="true">
          <div className="h-2 w-3/4 rounded-full bg-muted" />
          <div className="h-2 w-1/2 rounded-full bg-muted" />
        </div>
        <div className="flex flex-1 flex-col opacity-50">
          <DocPreview kind={doc.kind} />
        </div>
      </div>
    </FloatingSlot>
  );
}
