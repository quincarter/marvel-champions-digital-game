/**
 * The text tables the card search reads beside the card data: the V2 scans' wording, read whatever the style
 * (`view/v2-wording.ts`), in English and in the card language, and the Spanish words (`view/spanish-search.ts`). Each is
 * read as soon as it is in: one that fails to load takes no other's words with it. Every thread that searches
 * loads its own, once, before it matches anything that reads them.
 */
import type { CardLanguage } from "../art/card-language.js";
import { BASE_CARD_LANGUAGE } from "../art/card-language.js";
import { loadV2Text, v2TextReady } from "../art/v2-text.js";
import { readsSpanish, type QueryClause } from "./pool-query.js";
import { loadSpanishSearch, spanishSearchReady } from "./spanish-search.js";

/** The V2 wording a search in `lang` reads: the English, which it always reads, and the language's own. */
const v2Ready = (lang: CardLanguage): boolean => v2TextReady(BASE_CARD_LANGUAGE) && v2TextReady(lang);

/** Whether every table a search in `lang` reads is in. */
export const searchTablesReady = (lang: CardLanguage): boolean => v2Ready(lang) && spanishSearchReady(lang);

/** Loads them: true once all are in, false when one failed (the next call tries that one again). */
export const loadSearchTables = async (lang: CardLanguage): Promise<boolean> =>
  (await Promise.all([loadV2Text(BASE_CARD_LANGUAGE), loadV2Text(lang), loadSpanishSearch(lang)])).every(Boolean);

/** Whether matching `clauses` in `lang` now would read a table that is not in yet. */
export const clausesLackTables = (clauses: readonly QueryClause[], lang: CardLanguage): boolean =>
  clauses.some(
    ({ field }) => (field === "text" && !v2Ready(lang)) || (readsSpanish(field) && !spanishSearchReady(lang)),
  );
