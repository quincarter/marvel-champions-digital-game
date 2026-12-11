/**
 * The shared "who holds the newest copy" reducer (docs/host-migration.md 2.15). Pure and import-free, so campaign copies
 * (`campaign/campaign-stamp.ts`), game logs (`live/log-stamp.ts`) and host migration all reduce holders the same way.
 */

/** How one copy stands against another. Order is only claimed when proven; anything else is `diverged`. */
export type HolderOrder = "equal" | "ahead" | "behind" | "diverged";

export interface Holder<S> {
  id: string;
  /** `null`: this holder has no copy. */
  stamp: S | null;
}

export interface RankedHolders<S> {
  /** The newest line's stamp, or `null` when nobody holds a copy. */
  newest: S | null;
  /** Holders of exactly the newest line, in input order. */
  newestIds: string[];
  /** Holders whose copy is an ancestor of the newest line. */
  behind: string[];
  /** Holders on a line that neither contains nor descends from the newest line. */
  diverged: string[];
  /** Holders with no copy. */
  none: string[];
}

/**
 * Who holds the newest line. The newest is a line no other holder is ahead of; with several such lines (a fork) the
 * highest `weight` wins, then input order, and the others are reported as `diverged`.
 */
export function rankHolders<S>(
  holders: readonly Holder<S>[],
  compare: (a: S, b: S) => HolderOrder,
  weight: (stamp: S) => number,
): RankedHolders<S> {
  const withStamp = holders.filter((h): h is { id: string; stamp: S } => h.stamp !== null);
  const none = holders.filter((h) => h.stamp === null).map((h) => h.id);
  let newest: S | null = null;
  for (const h of withStamp) {
    const beaten = withStamp.some((o) => compare(o.stamp, h.stamp) === "ahead");
    if (beaten) continue;
    if (newest === null || weight(h.stamp) > weight(newest)) newest = h.stamp;
  }
  const out: RankedHolders<S> = { newest, newestIds: [], behind: [], diverged: [], none };
  if (newest === null) return out;
  for (const h of withStamp) {
    const order = compare(h.stamp, newest);
    if (order === "equal") out.newestIds.push(h.id);
    else if (order === "behind") out.behind.push(h.id);
    else out.diverged.push(h.id);
  }
  return out;
}
