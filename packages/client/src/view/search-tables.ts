/**
 * The text tables the card search reads beside the card data: the V2 scans' English wording, read whatever the style
 * (`view/v2-wording.ts`), and for a Spanish player the Spanish words (`view/spanish-search.ts`). Every thread that searches
 * loads its own, once, before it matches anything that reads them.
 */
import type { CardLanguage } from "../art/card-language.js";
import { BASE_CARD_LANGUAGE } from "../art/card-language.js";
import { loadV2Text, v2TextReady } from "../art/v2-text.js";
import { readsSpanish, type QueryClause } from "./pool-query.js";
import { loadSpanishSearch, spanishSearchReady } from "./spanish-search.js";

/** Whether every table a search in `lang` reads is in. */
export const searchTablesReady = (lang: CardLanguage): boolean =>
  v2TextReady(BASE_CARD_LANGUAGE) && spanishSearchReady(lang);

/** Loads them: true once all are in, false when one failed (the next call tries that one again). */
export const loadSearchTables = async (lang: CardLanguage): Promise<boolean> =>
  (await Promise.all([loadV2Text(BASE_CARD_LANGUAGE), loadSpanishSearch(lang)])).every(Boolean);

/** Whether matching `clauses` in `lang` now would read a table that is not in yet. */
export const clausesLackTables = (clauses: readonly QueryClause[], lang: CardLanguage): boolean =>
  clauses.some(
    ({ field }) =>
      (field === "text" && !v2TextReady(BASE_CARD_LANGUAGE)) || (readsSpanish(field) && !spanishSearchReady(lang)),
  );
