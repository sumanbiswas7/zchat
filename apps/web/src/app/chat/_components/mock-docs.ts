// Sample library until uploads are wired to the API.
// The same layout is used for the empty-state placeholders.

export type DocKind = "Policy" | "Report" | "Manual" | "Contacts" | "Notes" | "Guide";

/** 0 = closest to the viewer, 2 = furthest away. */
export type DocDepth = 0 | 1 | 2;

export type LibraryDoc = {
  id: string;
  title: string;
  kind: DocKind;
  pages: number;
  /** Position of the card's centre, in % of the screen. */
  x: number;
  y: number;
  /** Tilt in degrees. */
  rotate: number;
  depth: DocDepth;
  /** Ids of related docs, drawn as connecting lines. */
  links: string[];
};

/** A topic found across docs, shown as a small tag linked to those docs. */
export type LibraryTopic = {
  id: string;
  label: string;
  x: number;
  y: number;
  docIds: string[];
};

export const sampleDocs: LibraryDoc[] = [
  // Left side
  { id: "handbook", title: "Employee handbook", kind: "Guide", pages: 42, x: 11, y: 17, rotate: -8, depth: 0, links: ["leave", "onboarding"] },
  { id: "leave", title: "Leave policy 2026", kind: "Policy", pages: 8, x: 5, y: 44, rotate: 6, depth: 1, links: ["travel"] },
  { id: "onboarding", title: "Onboarding checklist", kind: "Guide", pages: 5, x: 17, y: 50, rotate: -4, depth: 2, links: [] },
  { id: "travel", title: "Travel reimbursement", kind: "Policy", pages: 6, x: 10, y: 75, rotate: -10, depth: 0, links: ["security"] },
  { id: "security", title: "IT security policy", kind: "Policy", pages: 14, x: 19, y: 90, rotate: 5, depth: 2, links: [] },

  // Right side
  { id: "q3", title: "Q3 financial report", kind: "Report", pages: 28, x: 88, y: 15, rotate: 7, depth: 0, links: ["roadmap", "board"] },
  { id: "roadmap", title: "Product roadmap", kind: "Notes", pages: 12, x: 95, y: 42, rotate: -5, depth: 1, links: ["board"] },
  { id: "board", title: "Board meeting notes", kind: "Notes", pages: 9, x: 83, y: 47, rotate: 4, depth: 2, links: [] },
  { id: "contacts", title: "Vendor contacts", kind: "Contacts", pages: 3, x: 90, y: 72, rotate: 9, depth: 0, links: ["manual"] },
  { id: "manual", title: "Espresso machine manual", kind: "Manual", pages: 36, x: 81, y: 90, rotate: -6, depth: 1, links: [] },
];

export const sampleTopics: LibraryTopic[] = [
  { id: "t-leave", label: "Leave days", x: 20, y: 31, docIds: ["handbook", "leave"] },
  { id: "t-expenses", label: "Expense limits", x: 20, y: 66, docIds: ["travel", "leave"] },
  { id: "t-passwords", label: "Password rules", x: 7, y: 92, docIds: ["security", "travel"] },
  { id: "t-revenue", label: "Revenue", x: 79, y: 28, docIds: ["q3", "board"] },
  { id: "t-q4", label: "Q4 plans", x: 95, y: 58, docIds: ["roadmap", "board"] },
  { id: "t-support", label: "Support lines", x: 79, y: 63, docIds: ["contacts"] },
  { id: "t-descaling", label: "Descaling", x: 93, y: 93, docIds: ["manual"] },
];

/** A passage from a doc, the kind of snippet an answer would quote. */
export type LibraryChunk = {
  id: string;
  docId: string;
  text: string;
  page: number;
  x: number;
  y: number;
  rotate: number;
};

export const sampleChunks: LibraryChunk[] = [
  { id: "c-leave", docId: "leave", text: "25 days of paid leave each year, plus public holidays.", page: 2, x: 21, y: 41, rotate: 3 },
  { id: "c-hotels", docId: "travel", text: "Hotels are covered up to €180 a night.", page: 3, x: 7, y: 60, rotate: -4 },
  { id: "c-passwords", docId: "security", text: "Passwords change every 90 days.", page: 6, x: 21, y: 80, rotate: -2 },
  { id: "c-revenue", docId: "q3", text: "Revenue grew 18% on the previous quarter.", page: 5, x: 93, y: 31, rotate: -3 },
  { id: "c-mobile", docId: "roadmap", text: "The mobile app ships in November.", page: 3, x: 80, y: 36, rotate: 4 },
  { id: "c-support", docId: "contacts", text: "IT support is open 8am to 8pm on weekdays.", page: 1, x: 79, y: 77, rotate: 2 },
];

/** Plural names, used on the empty-state placeholders. */
export const kindLabels: Record<DocKind, string> = {
  Policy: "Policies",
  Report: "Reports",
  Manual: "Manuals",
  Contacts: "Contacts",
  Notes: "Notes",
  Guide: "Guides",
};

export const suggestedQuestions = [
  "Summarise the Q3 report",
  "How many leave days do I get?",
  "Who is our IT vendor contact?",
];
