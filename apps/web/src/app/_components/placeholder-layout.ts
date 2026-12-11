import type { DocPlacement, LibraryChunk, LibraryTopic } from "./library";

// Layout for the empty library: where the dashed placeholder cards, topic pills and
// snippet cards sit before anything is uploaded. Positions only, no content.

export const placeholderDocs: DocPlacement[] = [
  // Left side
  { id: "p1", kind: "Guide", x: 11, y: 17, rotate: -8, depth: 0, links: ["p2", "p3"] },
  { id: "p2", kind: "Policy", x: 5, y: 44, rotate: 6, depth: 1, links: ["p4"] },
  { id: "p3", kind: "Guide", x: 17, y: 50, rotate: -4, depth: 2, links: [] },
  { id: "p4", kind: "Policy", x: 10, y: 75, rotate: -10, depth: 0, links: ["p5"] },
  { id: "p5", kind: "Policy", x: 19, y: 90, rotate: 5, depth: 2, links: [] },

  // Right side
  { id: "p6", kind: "Report", x: 88, y: 15, rotate: 7, depth: 0, links: ["p7", "p8"] },
  { id: "p7", kind: "Notes", x: 95, y: 42, rotate: -5, depth: 1, links: ["p8"] },
  { id: "p8", kind: "Notes", x: 83, y: 47, rotate: 4, depth: 2, links: [] },
  { id: "p9", kind: "Contacts", x: 90, y: 72, rotate: 9, depth: 0, links: ["p10"] },
  { id: "p10", kind: "Manual", x: 81, y: 90, rotate: -6, depth: 1, links: [] },
];

export const placeholderTopics: Omit<LibraryTopic, "label">[] = [
  { id: "pt1", x: 20, y: 31, docIds: ["p1", "p2"] },
  { id: "pt2", x: 20, y: 66, docIds: ["p4", "p2"] },
  { id: "pt3", x: 7, y: 92, docIds: ["p5", "p4"] },
  { id: "pt4", x: 79, y: 28, docIds: ["p6", "p8"] },
  { id: "pt5", x: 95, y: 58, docIds: ["p7", "p8"] },
  { id: "pt6", x: 79, y: 63, docIds: ["p9"] },
  { id: "pt7", x: 93, y: 93, docIds: ["p10"] },
];

export const placeholderChunks: Omit<LibraryChunk, "text" | "page">[] = [
  { id: "pc1", docId: "p2", x: 21, y: 41, rotate: 3 },
  { id: "pc2", docId: "p4", x: 7, y: 60, rotate: -4 },
  { id: "pc3", docId: "p5", x: 21, y: 80, rotate: -2 },
  { id: "pc4", docId: "p6", x: 93, y: 31, rotate: -3 },
  { id: "pc5", docId: "p7", x: 80, y: 36, rotate: 4 },
  { id: "pc6", docId: "p9", x: 79, y: 77, rotate: 2 },
];
