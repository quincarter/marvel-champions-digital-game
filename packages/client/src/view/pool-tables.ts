/**
 * Whether a pool question has to wait for the text tables (issue #1655): only one whose filter reads them, and only until
 * they are in. The worker and the main thread's fallback both ask before they match anything.
 */
import { BASE_CARD_LANGUAGE } from "../art/card-language.js";
import type { PoolArgs, PoolOpName } from "./pool-protocol.js";
import { clausesLackTables, loadSearchTables } from "./search-tables.js";

/** The load of the tables the request with these args still needs, or null when it can be answered now. */
export function tablesFor(args: PoolArgs<PoolOpName>): Promise<boolean> | null {
  if (!("filter" in args)) return null;
  const { clauses, lang = BASE_CARD_LANGUAGE } = args.filter;
  return clauses && clausesLackTables(clauses, lang) ? loadSearchTables(lang) : null;
}
