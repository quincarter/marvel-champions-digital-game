/** How big the first player token is on an anchor and where it sits, as pure geometry: what lies under it must know. */
import type { Rect } from "./layout.js";
import { TEAM_ROW_MAX, TEAM_ROW_TALLEST } from "./team-layout.js";

/** Narrower than this a seat's row has its hit points where the token would lie, so the token goes on its portrait. */
const ROW_TOKEN_MIN_WIDTH = 130;

/**
 * A seat's row in Other heroes (much wider than tall), rather than an identity card or panel. A row grown for its Team-Up
 * blurb counts by the height it has without it.
 */
function isSeatRow(anchor: Rect): boolean {
  const height = anchor.height <= TEAM_ROW_TALLEST ? Math.min(anchor.height, TEAM_ROW_MAX) : anchor.height;
  return anchor.width > height * 2 && anchor.width >= ROW_TOKEN_MIN_WIDTH;
}

/** A row with room for the token on its name line, in place of the old "1st player" label (`zones.ts#drawLiveSeat`). */
const ROW_TOKEN_MIN_HEIGHT = 40;

/** The token's size on an anchor: a third of a card's short side, or most of a seat row's name line; never too small to see. */
export function boardTokenSize(anchor: Rect): number {
  if (isSeatRow(anchor)) return Math.round(Math.min(34, Math.max(22, anchor.height * 0.6)));
  return Math.round(Math.min(52, Math.max(30, Math.min(anchor.width, anchor.height) * 0.34)));
}

/**
 * Where the token sits on its anchor: over a card's top left corner, like the physical token set down on it; on a seat
 * row at the right of its name line, where "1st player" was written; on a one-line row (too short for that) over its
 * left edge.
 */
export function boardTokenSpot(anchor: Rect, size: number): { readonly x: number; readonly y: number } {
  if (!isSeatRow(anchor)) return { x: anchor.x + size * 0.42, y: anchor.y + size * 0.42 };
  if (anchor.height < ROW_TOKEN_MIN_HEIGHT) return { x: anchor.x, y: anchor.y + anchor.height / 2 };
  return { x: anchor.x + anchor.width - size / 2 - 6, y: anchor.y + size / 2 + 3 };
}
