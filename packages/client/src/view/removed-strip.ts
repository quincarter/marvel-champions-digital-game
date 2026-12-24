/**
 * The row of cards in the removed-card strip (`scenes/board/table-change-motion.ts`, issue #1655). One card shows at
 * reading size and more of them shrink to fit; past `REMOVED_MIN_CARD_W` the row shows as many as fit and ends in a
 * "+N more" tile, since one effect can remove half of every deck (Balance the Scales 21115b).
 */
import { CARD_ASPECT } from "./layout.js";

/** Narrower than this a card can't be told from another. */
export const REMOVED_MIN_CARD_W = 40;
export const REMOVED_MORE_W = 44;
const GAP = 6;

export interface RemovedRow {
  readonly cardWidth: number;
  readonly cardHeight: number;
  /** Each shown card's left edge, from the row's own. */
  readonly cards: readonly number[];
  /** The "+N more" tile's left edge, and how many cards it stands for. */
  readonly more: { readonly x: number; readonly count: number } | null;
  readonly width: number;
}

/** `count` cards across at most `room`, each at most `maxHeight` tall. */
export function removedRow(count: number, room: number, maxHeight: number): RemovedRow {
  const largest = Math.floor(maxHeight * CARD_ASPECT);
  const even = Math.floor((room - (count - 1) * GAP) / count);
  const all = even >= Math.min(REMOVED_MIN_CARD_W, largest);
  const cardWidth = all ? Math.min(largest, even) : Math.min(REMOVED_MIN_CARD_W, largest);
  const shown = all ? count : Math.max(1, Math.floor((room - REMOVED_MORE_W) / (cardWidth + GAP)));
  const step = cardWidth + GAP;
  return {
    cardWidth,
    cardHeight: Math.round(cardWidth / CARD_ASPECT),
    cards: Array.from({ length: shown }, (_, index) => index * step),
    more: all ? null : { x: shown * step, count: count - shown },
    width: all ? shown * step - GAP : shown * step + REMOVED_MORE_W,
  };
}
