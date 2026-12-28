/**
 * The hand held large over a table of loose cards (#659), for a pick made from it: the mulligan's own places
 * (`setup-table-places.ts`), with one sideways row where a crowded hand would make those too small to read. Pure.
 */

import { CARD_ASPECT, type Rect } from "./layout.js";
import { isPhoneSetup, mulliganPlaces, setupPanelParts, setupPanelRect } from "./setup-table-places.js";

/** Narrower than this and a card can no longer be told from its neighbors: the hand goes to one row that scrolls. */
export const PICK_WIDTH = 72;
/** As the mulligan's widest. */
const WIDEST = 170;
/** A scrolling row's cards, at the most: the room's height may allow less. */
const ROW_WIDTH = { phone: 116, wider: 150 } as const;
const ROW_GAP = 8;
/** A row's own margin at each side of the screen. */
const ROW_EDGE = 8;

export interface HeldHandInput {
  readonly viewport: Rect;
  readonly hero: Rect | null;
  readonly piles: Rect | null;
  readonly count: number;
  readonly cardScale?: number;
  /**
   * A table with a side each for the hero and the villain, by where each one's name and health stand: those stay clear
   * of the cards. A phone has them above the hand, so they are not asked about there.
   */
  readonly sides?: { readonly hero: Rect; readonly villain: Rect } | null;
}

export interface HeldHand {
  readonly cards: readonly Rect[];
  /** The panel under the cards, with the words and the buttons. */
  readonly panel: Rect;
  /** The window a row that is wider than it scrolls in; null where every card shows whole. */
  readonly row: Rect | null;
}

export function heldHand(input: HeldHandInput): HeldHand {
  const { sides } = input;
  const keep =
    sides && !isPhoneSetup(input.viewport)
      ? { left: sides.hero.x + sides.hero.width + 8, right: sides.villain.x - 8 }
      : null;
  const beside = keep ? oneRow(input, keep) : null;
  const places = beside ?? mulliganPlaces({ ...input, others: 0, keep });
  const width = places.cards[0]?.width ?? 0;
  if (input.count < 2 || width >= PICK_WIDTH) return { ...places, row: null };
  const { viewport, count } = input;
  const panel = setupPanelRect(viewport, 0);
  const bottom = panel.y - 12;
  const room = bottom - (viewport.y + Math.round(viewport.height * (viewport.width > viewport.height ? 0.14 : 0.3)));
  const widest = isPhoneSetup(viewport) ? ROW_WIDTH.phone : ROW_WIDTH.wider;
  const card = Math.floor(Math.max(PICK_WIDTH, Math.min(widest, room * CARD_ASPECT)));
  const height = Math.round(card / CARD_ASPECT);
  // Across the whole screen: what has not scrolled into view is off its edge, with nothing to hide it behind.
  const row = { x: viewport.x + ROW_EDGE, y: bottom - height, width: viewport.width - ROW_EDGE * 2, height };
  const all = count * card + (count - 1) * ROW_GAP;
  const left = row.x + Math.max(0, Math.round((row.width - all) / 2));
  const cards = Array.from({ length: count }, (_, i) => ({
    x: left + i * (card + ROW_GAP),
    y: row.y,
    width: card,
    height,
  }));
  return { cards, panel, row: all > row.width ? row : null };
}

/** One row between the sides, wherever it can still be read: two rows would lie over the minions above. */
function oneRow(input: HeldHandInput, span: { left: number; right: number }) {
  const { viewport, count } = input;
  const panel = setupPanelRect(viewport, 0);
  const bottom = panel.y - 12;
  const byWidth = (span.right - span.left - ROW_GAP * (count - 1)) / Math.max(1, count);
  const byHeight = (bottom - viewport.y - Math.round(viewport.height * 0.3)) * CARD_ASPECT;
  const width = Math.floor(Math.min(WIDEST * Math.max(1, input.cardScale ?? 1), byWidth, byHeight));
  if (width < PICK_WIDTH) return null;
  const height = Math.round(width / CARD_ASPECT);
  const all = count * width + (count - 1) * ROW_GAP;
  const left = Math.round((span.left + span.right - all) / 2);
  const cards = Array.from({ length: count }, (_, i) => ({
    x: left + i * (width + ROW_GAP),
    y: bottom - height,
    width,
    height,
  }));
  return { cards, panel };
}

export interface HeldButtons {
  readonly title: Rect;
  readonly words: Rect;
  readonly wordLines: number;
  readonly confirm: Rect;
  readonly decline: Rect | null;
  /** The way back (Nevermind), beside the title. */
  readonly back: Rect | null;
}

/** Where the panel's words and buttons stand: the mulligan's parts, its commit row split between the two answers. */
export function heldButtons(panel: Rect, viewport: Rect, has: { decline: boolean; back: boolean }): HeldButtons {
  const parts = setupPanelParts(panel, viewport, 0, has.back ? 1 : 0, true);
  const { commit } = parts;
  const gap = 8;
  const half = has.decline ? Math.floor((commit.width - gap) / 2) : commit.width;
  const left = { ...commit, width: half };
  const right = { ...commit, x: commit.x + half + gap, width: half };
  // As the mulligan has them: on a phone "keep" is on the left.
  const swapped = has.decline && isPhoneSetup(viewport);
  return {
    title: parts.title,
    words: parts.words,
    wordLines: parts.wordLines,
    confirm: swapped ? right : left,
    decline: has.decline ? (swapped ? left : right) : null,
    back: parts.links[0] ?? null,
  };
}
