/**
 * The opening hand's commit row (Mulligan / Keep, and Continue in their place while a new hand is read) sits under
 * only the leftmost cards, so the spatial cone from a card further right finds nothing. These two steps walk the hand's
 * rows up and down, make Down from the last row reach the nearer commit button, and Up from either button return to the
 * card Down left from. Pure over rects: the scene calls them before the generic arrow step.
 */
import type { Rect } from "./layout.js";

export const COMMIT_KEYS = ["confirm", "decline", "continue"] as const;
export type CommitKey = (typeof COMMIT_KEYS)[number];

/** The commit button whose centre is nearest `card`'s (ties go to Mulligan), or null with no commit rect. */
export function nearestCommit(card: Rect, rectOf: (key: string) => Rect | undefined): CommitKey | null {
  const mid = card.x + card.width / 2;
  let best: { key: CommitKey; gap: number } | null = null;
  for (const key of COMMIT_KEYS) {
    const rect = rectOf(key);
    if (!rect) continue;
    const gap = Math.abs(rect.x + rect.width / 2 - mid);
    if (!best || gap < best.gap) best = { key, gap };
  }
  return best?.key ?? null;
}

/**
 * The card of `route` in the next row over or under `card`, the one nearest it sideways; null on the last row that way.
 */
function nextRow(
  focus: string,
  card: Rect,
  way: 1 | -1,
  rectOf: (key: string) => Rect | undefined,
  route: readonly string[],
): string | null {
  const mid = card.x + card.width / 2;
  let best: { key: string; row: number; gap: number } | null = null;
  for (const key of route) {
    const rect = key !== focus && key.startsWith("option:") ? rectOf(key) : undefined;
    if (!rect) continue;
    const row = (rect.y - card.y) * way;
    if (row < card.height / 2) continue;
    const gap = Math.abs(rect.x + rect.width / 2 - mid);
    if (!best || row < best.row || (row === best.row && gap < best.gap)) best = { key, row, gap };
  }
  return best?.key ?? null;
}

/** Down from a hand card: the card in the row below, else from the last row the commit button. Null off a card. */
export function commitStepDown(
  focus: string | null,
  rectOf: (key: string) => Rect | undefined,
  route: readonly string[],
): string | null {
  if (!focus?.startsWith("option:")) return null;
  const card = rectOf(focus);
  return card ? (nextRow(focus, card, 1, rectOf, route) ?? nearestCommit(card, rectOf)) : null;
}

/**
 * Up from a commit button: the card it came from while that is still in the route. Up from a card: the row above.
 * Else null.
 */
export function commitStepUp(
  focus: string | null,
  cameFrom: string | null,
  rectOf: (key: string) => Rect | undefined,
  route: readonly string[],
): string | null {
  if (focus?.startsWith("option:")) {
    const card = rectOf(focus);
    return card ? nextRow(focus, card, -1, rectOf, route) : null;
  }
  if (!(COMMIT_KEYS as readonly (string | null)[]).includes(focus)) return null;
  return cameFrom !== null && route.includes(cameFrom) ? cameFrom : null;
}
