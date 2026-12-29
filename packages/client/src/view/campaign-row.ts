/**
 * Where the campaign's cards lie on a table of loose cards with the room for it: a low row of picture tiles along the
 * foot of the play area, under the cards the player put there. On the hero's side of the table `own-cards.ts` places
 * them. Pure geometry.
 */
import type { Rect } from "./layout.js";
import { LOOSE_PLAY_FLOOR, type LooseGroupInput, type LoosePlayAreaLayout } from "./loose-play-area.js";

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

/**
 * What an area with nothing in it is measured against: the card that would be there. Over the campaign's row that is an
 * ally, the tallest a first card can lie, so the row never waits for one to be played.
 */
export const firstCard = (campaign: number): readonly LooseGroupInput[] => [
  { kind: campaign > 0 ? "ally" : "upgrade", cards: [{ stack: null, attachments: 0 }] },
];

/**
 * How a play area lies with `count` cards of the campaign's: in their own row while the played cards still lie whole
 * over it at their usual floor, else with all of them together. Nothing else decides it, however much larger the cards
 * would be without the row, so it goes once as cards are played and does not come back. `opened`: a group is out and
 * takes the whole area. `lay` lays the played cards with copies apart always, so a choice among them moves nothing.
 */
export function layOverCampaignRow<L extends Pick<LoosePlayAreaLayout, "mode" | "cardHeight">>(
  area: Rect,
  { count, opened }: { readonly count: number; readonly opened: boolean },
  lay: (area: Rect, cards: "all" | "played") => L,
): { readonly layout: L; readonly row: CampaignRow | null } {
  const row = opened ? null : campaignRow(area, count);
  if (row) {
    const over = lay(row.rest, "played");
    if (over.mode !== "crowded" && over.cardHeight >= LOOSE_PLAY_FLOOR) return { layout: over, row };
  }
  return { layout: lay(area, "all"), row: null };
}
