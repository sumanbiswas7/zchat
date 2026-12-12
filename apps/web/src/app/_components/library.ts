// Types for the document library shown around the chat.

export type DocKind = "Policy" | "Report" | "Manual" | "Contacts" | "Notes" | "Guide";

/** 0 = closest to the viewer, 2 = furthest away. */
export type DocDepth = 0 | 1 | 2;

/** Where a document card sits on screen. */
export type DocPlacement = {
  id: string;
  kind: DocKind;
  /** Position of the card's centre, in % of the screen. */
  x: number;
  y: number;
  /** Tilt in degrees. */
  rotate: number;
  depth: DocDepth;
  /** Ids of related docs, drawn as connecting lines. */
  links: string[];
};

/** An uploaded document, placed on screen. */
export type LibraryDoc = DocPlacement & {
  title: string;
  /** "image" cards show the photo itself instead of a made-up page. */
  fileKind: "pdf" | "image";
  pages: number;
  /** Upload date, ready to show, e.g. "11 Dec". */
  dateLabel: string;
};

/** A topic shared across docs, shown as a small tag linked to those docs. */
export type LibraryTopic = {
  id: string;
  label: string;
  x: number;
  y: number;
  docIds: string[];
};

/** A passage from a doc, the kind of snippet an answer quotes. */
export type LibraryChunk = {
  id: string;
  docId: string;
  text: string;
  page: number;
  x: number;
  y: number;
  rotate: number;
};

/** Plural names, used on the empty-state placeholders. */
export const kindLabels: Record<DocKind, string> = {
  Policy: "Policies",
  Report: "Reports",
  Manual: "Manuals",
  Contacts: "Contacts",
  Notes: "Notes",
  Guide: "Guides",
};
