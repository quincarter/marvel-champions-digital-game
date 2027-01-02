import type { StatsCardModel } from "../mc-stats-card/mc-stats-card.types.js";
import type { StatsRowAction } from "../mc-stats-list/mc-stats-list.types.js";

/** One version of the deck (#1827): a card list, and the games played with it. */
export interface StatsHistoryVersion {
  readonly key: string;
  /** "Version 2 · now". */
  readonly title: string;
  /** "4 games · 75% won", or that none were played. */
  readonly result: string;
  /** The days, the games from another deck or a campaign, another aspect. */
  readonly notes: readonly string[];
  /** What changed from the version before it; both empty for the first. */
  readonly added: readonly StatsCardModel[];
  readonly removed: readonly StatsCardModel[];
  readonly addedLabel: string;
  readonly removedLabel: string;
  readonly showcase: StatsRowAction | null;
}

export interface StatsHistoryModel {
  readonly heading: string;
  /** In place of the versions while the games are counted, or when they can't be read. */
  readonly message: string | null;
  /** The message or the last note says something went wrong: it is read out as it appears. */
  readonly failed: boolean;
  /** Every version together; null with a message. */
  readonly total: string | null;
  readonly notes: readonly string[];
  /** "Keep the record of <deck>", on a copy whose parent has games. */
  readonly keep: { readonly label: string; readonly detail: string; readonly checked: boolean } | null;
  /** Oldest first. */
  readonly versions: readonly StatsHistoryVersion[];
  readonly close: string;
}

export interface McStatsHistoryProps {
  model: StatsHistoryModel | null;
}
