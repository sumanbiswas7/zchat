import type { DocumentSummary } from "./api";
import type { LibraryDoc } from "./library";
import { placeholderDocs } from "./placeholder-layout";

/**
 * Gives each uploaded document a spot on screen, reusing the placeholder layout:
 * the newest document takes the first spot, and so on. Only as many documents as there
 * are spots are shown; the rest are still searchable, just not drawn.
 * Each spot's `kind` only picks the card's decorative page preview.
 */
export function placeDocs(documents: DocumentSummary[]): LibraryDoc[] {
  const shown = documents.slice(0, placeholderDocs.length);

  // Spot id → document id, so the layout's links connect the documents in those spots.
  const docIdBySpot = new Map<string, string>();
  shown.forEach((doc, index) => {
    const spot = placeholderDocs[index];
    if (spot) docIdBySpot.set(spot.id, doc.id);
  });

  return shown.flatMap((doc, index) => {
    const spot = placeholderDocs[index];
    if (!spot) return [];
    const links = spot.links.flatMap((spotId) => {
      const linkedDocId = docIdBySpot.get(spotId);
      return linkedDocId ? [linkedDocId] : [];
    });
    return [
      {
        ...spot,
        id: doc.id,
        links,
        title: doc.title,
        fileKind: doc.kind,
        pages: doc.pages,
        dateLabel: new Date(doc.uploadedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
      },
    ];
  });
}
