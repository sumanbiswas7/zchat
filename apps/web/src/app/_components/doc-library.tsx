"use client";

import { useState } from "react";
import { cn } from "@zchat/ui";
import { DocCard, GhostCard } from "./doc-card";
import { LibraryBackdrop } from "./library-backdrop";
import type { LibraryChunk, LibraryDoc, LibraryTopic } from "./library";
import { placeholderChunks, placeholderDocs, placeholderTopics } from "./placeholder-layout";

// Only the fields needed to draw lines, so real items and placeholders both fit.
type DocPoint = { id: string; x: number; y: number; links: string[] };
type TopicPoint = { id: string; x: number; y: number; docIds: string[] };
type ChunkPoint = { id: string; x: number; y: number; docId: string };

type Point = { id: string; x: number; y: number };
/** "related": doc to doc (curved, dashed). "topic": topic to doc (curved, dashed). "quote": snippet to its doc (straight, solid). */
type Connection = { key: string; kind: "related" | "topic" | "quote"; from: Point; to: Point };

/** Every line to draw between docs, topics and snippets. */
function getConnections(docs: DocPoint[], topics: TopicPoint[], chunks: ChunkPoint[]): Connection[] {
  const connections: Connection[] = [];
  const findDoc = (id: string) => docs.find((doc) => doc.id === id);

  for (const doc of docs) {
    for (const id of doc.links) {
      const target = findDoc(id);
      if (target) connections.push({ key: `${doc.id}-${id}`, kind: "related", from: doc, to: target });
    }
  }
  for (const topic of topics) {
    for (const id of topic.docIds) {
      const target = findDoc(id);
      if (target) connections.push({ key: `${topic.id}-${id}`, kind: "topic", from: topic, to: target });
    }
  }
  for (const chunk of chunks) {
    const target = findDoc(chunk.docId);
    if (target) connections.push({ key: chunk.id, kind: "quote", from: chunk, to: target });
  }
  return connections;
}

/** A gentle curve between two points; snippets get a straight line. */
function linePath({ kind, from, to }: Connection): string {
  if (kind === "quote") return `M ${from.x} ${from.y} L ${to.x} ${to.y}`;
  const controlX = (from.x + to.x) / 2 + (to.y - from.y) * 0.25;
  const controlY = (from.y + to.y) / 2 - (to.x - from.x) * 0.25;
  return `M ${from.x} ${from.y} Q ${controlX} ${controlY} ${to.x} ${to.y}`;
}

/** Positions an item by its centre, in % of the screen. */
function placeAt(x: number, y: number, rotate = 0): React.CSSProperties {
  return { left: `${x}%`, top: `${y}%`, transform: `translate(-50%, -50%) rotate(${rotate}deg)` };
}

type DocLibraryProps = {
  docs: LibraryDoc[];
  topics: LibraryTopic[];
  chunks: LibraryChunk[];
};

/**
 * The user's documents, floating around the edges of the screen and linked like a memory map:
 * docs, the topics they share, and quoted snippets. With no documents yet, the same layout
 * shows empty placeholders instead.
 */
export function DocLibrary({ docs, topics, chunks }: DocLibraryProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const isEmpty = docs.length === 0;

  const connections = isEmpty
    ? getConnections(placeholderDocs, placeholderTopics, placeholderChunks)
    : getConnections(docs, topics, chunks);

  const hoverProps = (id: string) => ({
    onMouseEnter: () => setActiveId(id),
    onMouseLeave: () => setActiveId(null),
  });

  // A topic or snippet lights up when it, or a doc it belongs to, is hovered.
  const isTopicActive = (topic: LibraryTopic) =>
    activeId !== null && (activeId === topic.id || topic.docIds.includes(activeId));
  const isChunkActive = (chunk: LibraryChunk) => activeId === chunk.id || activeId === chunk.docId;

  const findTitle = (docId: string) => docs.find((doc) => doc.id === docId)?.title ?? "";

  return (
    // Only on wide screens: on smaller ones the cards would sit under the chat.
    <section
      aria-label={isEmpty ? "Your library is empty" : "Your documents"}
      className="pointer-events-none absolute inset-0 hidden xl:block"
    >
      <LibraryBackdrop isEmpty={isEmpty} />

      {/* Coordinates are in % so lines meet the card centres at any screen size. */}
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {connections.map((connection) => {
          const { key, kind, from, to } = connection;
          const isActive = activeId !== null && (activeId === from.id || activeId === to.id);
          return (
            <path
              key={key}
              d={linePath(connection)}
              fill="none"
              strokeDasharray={kind === "quote" ? undefined : "4 6"}
              vectorEffect="non-scaling-stroke"
              className={cn(
                "transition-[stroke,stroke-width] duration-300",
                isActive ? "stroke-muted-foreground stroke-[1.5]" : "stroke-border stroke-1",
                isActive && kind !== "quote" && "motion-safe:animate-flow",
              )}
            />
          );
        })}
      </svg>

      {isEmpty ? (
        <ul>
          {placeholderDocs.map((slot) => (
            <GhostCard key={slot.id} doc={slot} />
          ))}
          {placeholderChunks.map((slot) => (
            <li key={slot.id} className="absolute z-2" style={placeAt(slot.x, slot.y, slot.rotate)}>
              <div className="flex w-32 flex-col gap-1.5 rounded-md border border-dashed border-border bg-background/50 p-2 backdrop-blur-sm">
                <div className="h-1.5 w-full rounded-full bg-muted" />
                <div className="h-1.5 w-3/4 rounded-full bg-muted" />
                <div className="h-1 w-1/3 rounded-full bg-muted" />
              </div>
            </li>
          ))}
          {placeholderTopics.map((slot) => (
            <li key={slot.id} className="absolute z-4" style={placeAt(slot.x, slot.y)}>
              <span className="flex h-6 w-20 items-center gap-1.5 rounded-full border border-dashed border-border bg-background/60 px-2.5 backdrop-blur-sm">
                <span className="size-1.5 shrink-0 rounded-full bg-border" />
                <span className="h-1.5 flex-1 rounded-full bg-muted" />
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <ul>
          {docs.map((doc) => (
            <DocCard key={doc.id} doc={doc} isActive={activeId === doc.id} onActiveChange={setActiveId} />
          ))}

          {/* Quoted snippets */}
          {chunks.map((chunk) => (
            <li
              key={chunk.id}
              className={cn(
                "pointer-events-auto absolute transition-transform duration-300",
                isChunkActive(chunk) ? "z-20" : "z-2",
              )}
              style={placeAt(chunk.x, chunk.y, isChunkActive(chunk) ? 0 : chunk.rotate)}
              {...hoverProps(chunk.id)}
            >
              <figure
                className={cn(
                  "m-0 w-32 rounded-md border bg-background/85 p-2 shadow-raised-subtle backdrop-blur-sm transition-colors duration-300",
                  isChunkActive(chunk) ? "border-accent" : "border-border",
                )}
              >
                <blockquote className="m-0 text-[10px] leading-snug text-foreground">“{chunk.text}”</blockquote>
                <figcaption className="mt-1 truncate text-[9px] text-subtle-foreground">
                  {findTitle(chunk.docId)} · p. {chunk.page}
                </figcaption>
              </figure>
            </li>
          ))}

          {/* Topics */}
          {topics.map((topic) => (
            <li
              key={topic.id}
              className="pointer-events-auto absolute z-4"
              style={placeAt(topic.x, topic.y)}
              {...hoverProps(topic.id)}
            >
              <span
                className={cn(
                  "flex items-center gap-1.5 rounded-full border bg-background/80 px-2.5 py-1 text-[11px] whitespace-nowrap shadow-raised-subtle backdrop-blur-sm transition-colors duration-300",
                  isTopicActive(topic) ? "border-accent text-foreground" : "border-border text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "size-1.5 rounded-full transition-colors duration-300",
                    isTopicActive(topic) ? "bg-accent" : "bg-subtle-foreground",
                  )}
                />
                {topic.label}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
