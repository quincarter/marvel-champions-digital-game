import type { TableLogGroup, TableLogRow } from "./mc-table-log.types.js";

/** A row's entrance and the amount's pop, as `mc-table-log.styles.ts` times them; `STAGGER_MS` apart, `STAGGERED` at most. */
export const ENTER_MS = 220;
export const POP_MS = 160;
export const STAGGER_MS = 40;
export const STAGGERED = 6;

export interface TableLogNews {
  /** Rows appended since the last look, oldest first. */
  readonly arrived: readonly string[];
  /** Rows already there whose number changed. */
  readonly renumbered: readonly string[];
}

const NOTHING: TableLogNews = { arrived: [], renumbered: [] };

const rowsOf = (groups: readonly TableLogGroup[]): TableLogRow[] => groups.flatMap((group) => group.rows);

/**
 * What happened between two logs, by row id. The log grows at its foot, so rows are new when they follow the last old row
 * that is still there. Old rows after that one may be gone: an attack's result takes in the rows that led to it, and a
 * move taken back leaves nothing after it. With no old row left, another game came in and nothing is news.
 */
export function tableLogNews(before: readonly TableLogGroup[], after: readonly TableLogGroup[]): TableLogNews {
  const old = rowsOf(before);
  const now = rowsOf(after);
  const known = new Map(old.map((row) => [row.id, row]));
  const from = now.reduce((last, row, at) => (known.has(row.id) ? at : last), -1);
  if (old.length > 0 && from < 0) return NOTHING;
  return {
    arrived: now.slice(from + 1).map((row) => row.id),
    renumbered: now
      .filter((row) => {
        const was = known.get(row.id);
        return was && row.amount && row.amount.text !== was.amount?.text;
      })
      .map((row) => row.id),
  };
}
