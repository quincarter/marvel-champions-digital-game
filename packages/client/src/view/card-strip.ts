/**
 * Where everything a sideways scrolling row of cards registered is, at a scroll position. Pure geometry;
 * `scenes/board/card-strip.ts` draws the row and writes this into the board's frame.
 */

import type { InstanceId } from "@mc/engine";
import type { Rect } from "./layout.js";
import { sliceWithin } from "./play-area-row.js";

/** One card of a scrolling row. */
export interface StripItem {
  readonly id: InstanceId;
  /** Where the row's layout puts it, with the scroll at 0: what the scroll reveals. */
  readonly slot: Rect;
  /** Where it is drawn instead of `slot.x`, scroll at 0, while it slides to its slot (#1584). */
  readonly x?: number;
  /** Cards lying under it with no place of their own (copies in a stack): each is found where it is. */
  readonly under?: readonly InstanceId[];
}

/** The cards, and the copies under them, that an edge's arrow leads to: any not wholly inside the row on that side. */
export function idsPastEdge(
  items: readonly StripItem[],
  area: Rect,
  scrollX: number,
  direction: -1 | 1,
): readonly InstanceId[] {
  return items
    .filter(({ slot }) =>
      direction < 0 ? slot.x - scrollX < area.x - 0.5 : slot.x + slot.width - scrollX > area.x + area.width + 0.5,
    )
    .flatMap((item) => [item.id, ...(item.under ?? [])]);
}

/** A rect by card, or null where the card now has none. */
export type StripRects = ReadonlyMap<InstanceId, Rect | null>;

export interface StripPlacement {
  /** Tap and ring rects: each card, and each hover spot a card added beside its own (an attachment's strip). */
  readonly hits: StripRects;
  /** Keyboard and pad focus stops: each tap target the cards registered. */
  readonly focus: StripRects;
  /** Where each card's picture is, which the hover popover is sized from: moved whole, never cut. */
  readonly sizes: ReadonlyMap<InstanceId, Rect>;
  /** Each card's stat badges by the board's own key, for what lands on one. */
  readonly stats: ReadonlyMap<string, Rect | null>;
}

export interface StripDrawn {
  readonly items: readonly StripItem[];
  /** The tap targets the cards registered, where they were drawn. */
  readonly registered: readonly { readonly id: InstanceId; readonly rect: Rect }[];
  /** The hover spots they added beside their own rects, where they were drawn. */
  readonly spots: readonly (readonly [InstanceId, Rect])[];
  /** The picture rects of the cards and of those spots, where they were drawn. */
  readonly sizes: readonly (readonly [InstanceId, Rect])[];
  /** Their stat badges, by the board's key, where they were drawn. */
  readonly stats: readonly (readonly [string, Rect])[];
  /** The scroll the row was drawn at. */
  readonly drawnAt: number;
  /** The row's window: whatever is outside it is cut off. */
  readonly area: Rect;
  /**
   * A row whose cards stay focus stops while scrolled out of view says where each one's stop is. Without it a card
   * out of view has none.
   */
  readonly offscreenFocus?: (slot: Rect, scrollX: number, area: Rect) => Rect;
}

/**
 * What an edge's tab says. `cards` is how many are past the edge in all; left out, the tab counts ready cards only (the
 * play area's, #1519).
 */
export interface EdgeTally {
  readonly ready: number;
  readonly cards?: number;
}

/**
 * The tab's number and whether the word ("ready", or "3 ready" beside a total) runs under it; null for no tab.
 * `wordFits` is whether that word has room. A total with ready cards and no room for the word reads "ready/total", so
 * neither count is lost.
 */
export function edgeTag(
  { ready, cards }: EdgeTally,
  wordFits: boolean,
): { readonly number: string; readonly word: boolean } | null {
  const total = cards ?? ready;
  if (total <= 0) return null;
  if (cards === undefined) return { number: String(ready), word: wordFits };
  if (ready <= 0) return { number: String(cards), word: false };
  return wordFits ? { number: String(cards), word: true } : { number: `${ready}/${cards}`, word: false };
}

export function stripPlacement(drawn: StripDrawn, scrollX: number): StripPlacement {
  const { items, area, offscreenFocus } = drawn;
  const shift = drawn.drawnAt - scrollX;
  const cut = (rect: Rect): Rect | null => sliceWithin({ ...rect, x: rect.x + shift }, area);
  const hits = new Map<InstanceId, Rect | null>();
  const focus = new Map<InstanceId, Rect | null>();
  for (const { id, slot, x, under = [] } of items) {
    const hit = sliceWithin({ ...slot, x: (x ?? slot.x) - scrollX }, area);
    for (const card of [id, ...under]) hits.set(card, hit);
    if (offscreenFocus) focus.set(id, offscreenFocus(slot, scrollX, area));
  }
  for (const [id, spot] of drawn.spots) hits.set(id, cut(spot));
  const stopped = new Set(offscreenFocus ? items.map((item) => item.id) : []);
  for (const { id, rect } of drawn.registered) if (!stopped.has(id)) focus.set(id, cut(rect));
  const sizes = new Map(drawn.sizes.map(([id, rect]) => [id, { ...rect, x: rect.x + shift }]));
  const stats = new Map(drawn.stats.map(([key, rect]) => [key, cut(rect)]));
  return { hits, focus, sizes, stats };
}
