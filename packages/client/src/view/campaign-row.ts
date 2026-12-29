/**
 * Where the campaign's cards lie on a table of loose cards with the room for it: a low row of picture tiles along the
 * foot of the play area, under the cards the player put there, or a row of small cards on the hero's side of the table,
 * over the name. Pure geometry.
 */
import { CARD_ASPECT, type Rect, type TableSide } from "./layout.js";
import { CLEAR, LOOSE_PLAY_FLOOR, type LoosePlayAreaLayout } from "./loose-play-area.js";

export interface CampaignRow {
  /** The play area less the row. */
  readonly rest: Rect;
  readonly tiles: readonly Rect[];
}

const GAP = 8;
/** Between the row and the cards over it. */
const OVER = 8;
/** A tile's height as a share of the area's, and its bounds: lower, its name and its tag would meet. */
const SHARE = 0.24;
const LOWEST = 56;
const TALLEST = 84;
/** How wide a tile is for its height, and the narrowest its name can be read at. */
const SHAPE = 1.9;
const NARROWEST = 90;

/** The row for `count` cards, or null where they would be too narrow. */
export function campaignRow(area: Rect, count: number): CampaignRow | null {
  if (count === 0) return null;
  const height = Math.round(Math.min(TALLEST, Math.max(LOWEST, area.height * SHARE)));
  const width = Math.floor(Math.min(height * SHAPE, (area.width - GAP * (count - 1)) / count));
  if (width < NARROWEST) return null;
  const y = area.y + area.height - height;
  return {
    rest: { ...area, height: area.height - height - OVER },
    tiles: Array.from({ length: count }, (_unused, index) => ({ x: area.x + index * (width + GAP), y, width, height })),
  };
}

type Lie = Pick<LoosePlayAreaLayout, "mode" | "cardHeight">;

/**
 * How a play area lies with `count` cards of the campaign's: in their own row while the played cards still lie whole
 * over it, else with all of them together. `opened`: a group is out and takes the whole area. `enlarged`: the player
 * asked for larger cards.
 */
export function layOverCampaignRow<L extends Lie>(
  area: Rect,
  { count, opened, enlarged }: { readonly count: number; readonly opened: boolean; readonly enlarged: boolean },
  lay: (area: Rect, cards: "all" | "played") => L,
): { readonly layout: L; readonly row: CampaignRow | null } {
  const row = opened ? null : campaignRow(area, count);
  const together = { layout: lay(area, "all"), row: null };
  if (!row) return together;
  const over = lay(row.rest, "played");
  return over.mode === "crowded" || betterTogether(together.layout, over, enlarged) ? together : { layout: over, row };
}

/**
 * Whether cards that lie whole over the campaign's row are better off without it: the row alone takes them under the
 * floor, or leaves no height for a second row that draws them clearly larger. With two rows of them over it already the
 * row stays, unless the player asked for larger cards.
 */
function betterTogether(all: Lie, over: Lie, enlarged: boolean): boolean {
  if (all.mode === "crowded") return false;
  if (over.cardHeight < LOOSE_PLAY_FLOOR) return true;
  return all.mode === "two" && (over.mode !== "two" || enlarged) && all.cardHeight > over.cardHeight * CLEAR;
}

const ASIDE_GAP = 6;
/** A small card's width on a side at most, and the least its picture is told at. */
const ASIDE_WIDEST = 66;
const ASIDE_LEAST = 42;
/** The top of a side its face keeps to itself. */
const FACE_SHARE = 0.3;

/** `count` whole cards in a row on `side`, over what is written from `stackTop` down; null without the room. */
export function campaignAside(
  { rect, info, lean }: TableSide,
  count: number,
  stackTop: number,
): { readonly cards: readonly Rect[]; readonly top: number } | null {
  if (count === 0) return null;
  const width = Math.floor(Math.min(ASIDE_WIDEST, (info.width - ASIDE_GAP * (count - 1)) / count));
  if (width < ASIDE_LEAST) return null;
  const height = Math.round(width / CARD_ASPECT);
  const y = stackTop - ASIDE_GAP - height;
  if (y < rect.y + rect.height * FACE_SHARE) return null;
  const whole = width * count + ASIDE_GAP * (count - 1);
  const x = lean.edge === "right" ? info.x : info.x + info.width - whole;
  return {
    top: y,
    cards: Array.from({ length: count }, (_unused, index) => ({
      x: x + index * (width + ASIDE_GAP),
      y,
      width,
      height,
    })),
  };
}
