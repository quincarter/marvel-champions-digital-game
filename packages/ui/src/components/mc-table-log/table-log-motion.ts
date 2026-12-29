import type { TableLogGroup, TableLogRow } from "./mc-table-log.types.js";

/** A row's entrance and the amount's pop, as `mc-table-log.styles.ts` times them; `STAGGER_MS` apart, `STAGGERED` at most. */
export const ENTER_MS = 220;
export const POP_MS = 160;
export const STAGGER_MS = 40;
export const STAGGERED = 6;

export interface TableLogNews {
  /** Rows that came in on top since the last look, oldest first. */
  readonly arrived: readonly string[];
  /** Rows already there whose number changed. */
  readonly renumbered: readonly string[];
  /** The newest row that was there before. */
  readonly first: string | null;
}

const NOTHING: TableLogNews = { arrived: [], renumbered: [], first: null };

const rowsOf = (groups: readonly TableLogGroup[]): TableLogRow[] => groups.flatMap((group) => group.rows);

/**
 * What happened between two logs, by row id. The log grows at its top, so rows are new when they are over the first old row
 * that is still there. Old rows over that one may be gone: an attack's result takes in the rows that led to it, and a
 * move taken back leaves nothing over it. With no old row left, another game came in and nothing is news.
 */
export function tableLogNews(before: readonly TableLogGroup[], after: readonly TableLogGroup[]): TableLogNews {
  const old = rowsOf(before);
  const now = rowsOf(after);
  const known = new Map(old.map((row) => [row.id, row]));
  const first = now.find((row) => known.has(row.id));
  if (old.length > 0 && !first) return NOTHING;
  return {
    arrived: now
      .slice(0, first ? now.indexOf(first) : now.length)
      .map((row) => row.id)
      .reverse(),
    first: first?.id ?? null,
    renumbered: now
      .filter((row) => {
        const was = known.get(row.id);
        return was && row.amount && row.amount.text !== was.amount?.text;
      })
      .map((row) => row.id),
  };
}
