/**
 * What setup adds over a table of loose cards (#659), and where: the opening hand held large enough to read, the panel
 * with its choice (or the step being done) under it, which also says where the other seats stand.
 */

import { CARD_ASPECT, type Rect } from "./layout.js";

const EDGE = 16;
const GAP = 8;
const PANEL = { width: 660, height: 150 } as const;
/** A card narrower than this in one row goes to two. */
const READABLE = 96;
/** The same with larger cards chosen, times how much larger. */
const READABLE_LARGER = 100;
const WIDEST = 170;
/** The panel's line of other seats, each by name with where it stands. */
export const SEAT_LINE = 30;
/** From this width the hero's card and the piles stay clear beside the hand. */
const WIDE = 1000;

export function setupPanelRect(viewport: Rect, others: number): Rect {
  const width = Math.min(PANEL.width, viewport.width - EDGE * 2);
  const height = PANEL.height + (others > 0 ? SEAT_LINE : 0);
  return {
    x: viewport.x + Math.round((viewport.width - width) / 2),
    y: viewport.y + viewport.height - height - EDGE,
    width,
    height,
  };
}

export interface MulliganPlaces {
  readonly cards: readonly Rect[];
  readonly panel: Rect;
}

export function mulliganPlaces(input: {
  readonly viewport: Rect;
  /** The hero's own card on the table, and the player's piles, where the hand keeps clear of them. */
  readonly hero: Rect | null;
  readonly piles: Rect | null;
  readonly count: number;
  readonly others: number;
  /** The Card size setting's factor. */
  readonly cardScale?: number;
}): MulliganPlaces {
  const { viewport, hero, piles, count, others } = input;
  const scale = Math.max(1, input.cardScale ?? 1);
  const panel = setupPanelRect(viewport, others);
  const wide = viewport.width >= WIDE;
  const full = { left: viewport.x + EDGE, right: viewport.x + viewport.width - EDGE };
  const between = {
    left: wide && hero ? Math.max(full.left, hero.x + hero.width + EDGE) : full.left,
    right: wide && piles && piles.x > viewport.x + viewport.width / 2 ? piles.x - EDGE : full.right,
  };
  // One readable row comes before keeping the hero and the piles clear while the choice is open. Larger cards were
  // asked for, so there the hand stays between them only where it loses nothing by it.
  const readable = scale > 1 ? READABLE_LARGER * scale : READABLE;
  const least = scale > 1 ? WIDEST * scale : READABLE;
  const fits = count * least + (count - 1) * GAP <= between.right - between.left;
  const { left, right } = fits ? between : full;
  const width = Math.max(1, right - left);
  const bottom = panel.y - 12;
  // The hand keeps to the player's half of the table and under the top bar.
  const room = bottom - (viewport.y + Math.round(viewport.height * 0.3));

  const fit = (rows: number): { rows: number; perRow: number; width: number } => {
    const perRow = Math.max(1, Math.ceil(count / rows));
    const byWidth = (width - GAP * (perRow - 1)) / perRow;
    const byHeight = ((room - GAP * (rows - 1)) / rows) * CARD_ASPECT;
    return { rows, perRow, width: Math.floor(Math.max(1, Math.min(WIDEST * scale, byWidth, byHeight))) };
  };
  const one = fit(1);
  const two = fit(2);
  const chosen = one.width >= readable || count <= 3 || one.width >= two.width ? one : two;
  const height = Math.round(chosen.width / CARD_ASPECT);
  const top = bottom - chosen.rows * height - (chosen.rows - 1) * GAP;
  const cards = Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / chosen.perRow);
    const inRow = Math.min(chosen.perRow, count - row * chosen.perRow);
    const rowWidth = inRow * chosen.width + (inRow - 1) * GAP;
    return {
      x: Math.round(left + (width - rowWidth) / 2) + (i % chosen.perRow) * (chosen.width + GAP),
      y: top + row * (height + GAP),
      width: chosen.width,
      height,
    };
  });

  return { cards, panel };
}
