/**
 * A key for what the picker's search worker was given: it changes whenever any word the worker ranks by changes (a hero or deck
 * name in another language, a deck renamed under the same id, a source label, an aspect), so the scene hands it the documents
 * again and asks the open query of them. The pool's revision is in it too.
 */
import type { SearchDocument } from "../../../view/deck-search.js";

/** A small, stable hash of the words (FNV-1a), so the key stays short however many decks there are. */
function hashOf(text: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(36);
}

export function searchKeyOf(poolKey: string, documents: readonly SearchDocument[]): string {
  const words = documents.map(
    (doc) => `${doc.id}\u0001${doc.primary.join("\u0002")}\u0001${(doc.secondary ?? []).join("\u0002")}`,
  );
  return `${poolKey}:${documents.length}:${hashOf(words.join("\u0003"))}`;
}
