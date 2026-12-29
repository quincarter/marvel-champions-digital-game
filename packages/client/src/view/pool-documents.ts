/**
 * The card pool's search documents, made from the cards (`card-search-document.ts`). The pool worker makes them itself
 * (`workers/deck-search.worker.ts`: it holds the pool, so the pool never travels to be searched); the synchronous
 * fallback makes them on the main thread.
 */
import type { AnyCard } from "@mc/content";
import type { CardLanguage } from "../art/card-language.js";
import { cardNamesReady, localizedNameOf } from "./card-names.js";
import { cardSearchDocumentOf } from "./card-search-document.js";
import type { SearchDocument } from "./deck-search.js";
import { v2TextReady } from "../art/v2-text.js";
import { spanishSearchReady, spanishWordsOf } from "./spanish-search.js";

/**
 * Documents already made, by the card they were made from (a pool revision or an updated pack makes new card objects,
 * so an old document is never reused for changed text) and by the language and whether that language's names and text
 * had loaded (a document made while a table failed is never final).
 */
export type PoolDocumentCache = WeakMap<AnyCard, Map<string, SearchDocument>>;

export const createPoolDocumentCache = (): PoolDocumentCache => new WeakMap();

/** The documents the worker ranks for `cards` in `lang`: each card's names, traits, type and rules text. */
export function poolSearchDocuments(
  cards: readonly AnyCard[],
  lang: CardLanguage,
  packName: (setCode: string) => string | undefined,
  cache?: PoolDocumentCache,
): readonly SearchDocument[] {
  const spanish = lang === "es" && spanishSearchReady(lang);
  const state = `${lang}:${cardNamesReady(lang) ? "names" : "bare"}:${spanish ? "text" : "no-text"}:${v2TextReady("en")}:${v2TextReady(lang)}`;
  return cards.map((card) => {
    let byState = cache?.get(card);
    const cached = byState?.get(state);
    if (cached) return cached;
    const doc = cardSearchDocumentOf(
      card,
      packName(card.setCode as string),
      localizedNameOf(card.id as string, lang),
      spanish ? spanishWordsOf(card) : undefined,
    );
    if (cache) {
      if (!byState) cache.set(card, (byState = new Map()));
      byState.set(state, doc);
    }
    return doc;
  });
}
