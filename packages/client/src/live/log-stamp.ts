/**
 * Where a game's command log stands (docs/host-migration.md 2.15): the stamp a seat holder sends in a `host-claim`, and the
 * comparison the client uses for its own readiness, the vacant banner and the room's ranking. Pure and import-free.
 *
 * Invariant: within one `gid` and `epoch` the log only grows; a cut or a replace bumps the epoch. That is what makes a
 * matching checksum at a checkpoint a proof of the whole prefix.
 */
import { type Holder, type HolderOrder, type RankedHolders, rankHolders } from "./holder-order";

/** A checksum is taken every this many commands (`CHECKSUM_EVERY` in `replay/replay-file.ts`, repeated to stay import-free). */
export const LOG_CHECKSUM_EVERY = 10;

export interface LogStamp {
  /** The game's id. */
  gid: string;
  /** The room's epoch: bumped when the log is rewound or handed over. */
  epoch: number;
  /** Commands in the log. */
  count: number;
  /**
   * The checksum at the last checkpoint at or below `count`: `checksums[count / CHECKSUM_EVERY floor]`, so a log below the
   * first checkpoint sends `checksums[0]` (the setup's checksum), never an empty string. A stamp is never unproven at
   * checkpoint 0 because every seat of one game holds that entry.
   */
  sum: string;
}

/** The last checkpoint count at or below `count`. */
export const checkpointOf = (count: number, every: number = LOG_CHECKSUM_EVERY): number =>
  Math.floor(count / every) * every;

/**
 * Optional proof for a longer log: its checksum at an earlier checkpoint count (a holder keeps `checksums[k]`), or
 * `undefined` when it has none.
 */
export type SumAt = (stamp: LogStamp, count: number) => string | undefined;

/**
 * How `a` stands against `b`:
 *  - another `gid`: `diverged`; a higher `epoch` is `ahead` (the room's epoch decides), a lower one `behind`;
 *  - the same `gid` and `epoch`: equal `count` and `sum` is `equal`, equal `count` with another `sum` is `diverged`;
 *  - a larger `count` is `ahead` only when the shorter log's `sum` is proven in the longer one at the shorter one's last
 *    checkpoint: directly when both are at the same checkpoint, else through `sumAt`; otherwise `diverged`.
 */
export function compareLogStamps(
  a: LogStamp,
  b: LogStamp,
  sumAt?: SumAt,
  every: number = LOG_CHECKSUM_EVERY,
): HolderOrder {
  if (a.gid !== b.gid) return "diverged";
  if (a.epoch !== b.epoch) return a.epoch > b.epoch ? "ahead" : "behind";
  if (a.count === b.count) return a.sum === b.sum ? "equal" : "diverged";
  const [long, short] = a.count > b.count ? [a, b] : [b, a];
  const at = checkpointOf(short.count, every);
  const proven = checkpointOf(long.count, every) === at ? long.sum === short.sum : sumAt?.(long, at) === short.sum;
  if (!proven) return "diverged";
  return long === a ? "ahead" : "behind";
}

/** Who holds the newest log: the same reducer campaign copies use, ties broken by `epoch` then `count`. */
export function newestLogHolder(
  holders: readonly Holder<LogStamp>[],
  sumAt?: SumAt,
  every: number = LOG_CHECKSUM_EVERY,
): RankedHolders<LogStamp> {
  return rankHolders(
    holders,
    (a, b) => compareLogStamps(a, b, sumAt, every),
    (s) => s.epoch * 1e12 + s.count,
  );
}
