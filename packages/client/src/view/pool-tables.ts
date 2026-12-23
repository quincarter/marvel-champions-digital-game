/**
 * Whether a pool question has to wait for the Spanish tables (issue #1655): only one whose filter reads Spanish words,
 * and only until they are in. The worker and the main thread's fallback both ask before they match anything.
 */
import type { CardLanguage } from "../art/card-language.js";
import type { PoolArgs, PoolOpName } from "./pool-protocol.js";
import { readsSpanish } from "./pool-query.js";
import { spanishSearchReady } from "./spanish-search.js";

/** The language whose tables the request with these args still needs, or null when it can be answered now. */
export function tablesNeededBy(args: PoolArgs<PoolOpName>): CardLanguage | null {
  if (!("filter" in args)) return null;
  const { filter } = args;
  if (!filter.lang || spanishSearchReady(filter.lang)) return null;
  return filter.clauses?.some((clause) => readsSpanish(clause.field)) ? filter.lang : null;
}
