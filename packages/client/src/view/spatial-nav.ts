/**
 * Spatial focus movement: an arrow key or a d-pad press moves focus to the stop that is actually in that direction
 * on screen, from wherever the ring is now (issue #206). Tab and Shift+Tab still walk each screen's stated route
 * (`focus.ts`, `screen-focus.ts`), which stays the predictable, accessible order; the arrows stop following it.
 *
 * Pure over rects, so every screen (the shared `FocusRoute`, the Board, the choice sheet, the mulligan) asks the
 * same question the same way, and the rule is testable without a canvas.
 */

import type { Rect } from "./layout.js";

export type FocusDirection = "up" | "down" | "left" | "right";

export interface SpatialCandidate<K> {
  readonly key: K;
  readonly rect: Rect;
}

/**
 * How much a stop's sideways distance counts against it, relative to its distance straight ahead. Heavier than 1 so
 * the next card in the same row beats a nearer-looking card a row away, which is what a player pressing Right means.
 */
const OFF_AXIS_WEIGHT = 3;

/** Larger than any on-screen distance, so it only ranks stops in the same row or column ahead of every other. */
const OFF_ROW_PENALTY = 100_000;

/**
 * The key of the stop nearest `from` in `direction`, or null when nothing lies that way (focus then stays put: the
 * arrows never wrap, so a press at the edge of the screen does nothing rather than jumping across it).
 *
 * A candidate counts only when its centre is past `from`'s centre in that direction, and its gap across that
 * direction is no larger than how far ahead it is (a 90° cone); one that lies over `from` counts only the way it is
 * mostly off to. Stops that share `from`'s row
 * (or column, for Up and Down) come first; within each group the score is the gap between the two rects along the
 * direction (0 when they overlap) plus `OFF_AXIS_WEIGHT` times the gap across it; ties go to the nearer centre, then to the earlier candidate, so the route order
 * still decides between two stops at the same spot.
 */
export function spatialPick<K>(
  candidates: readonly SpatialCandidate<K>[],
  from: Rect,
  direction: FocusDirection,
  /** Skips the 90 degree cone: any stop strictly that way counts, for a control that sits off to one side of its column. */
  relaxed = false,
): K | null {
  const horizontal = direction === "left" || direction === "right";
  const sign = direction === "right" || direction === "down" ? 1 : -1;
  const fromCentre = centreOf(from);
  let best: { key: K; score: number; centre: number } | null = null;
  for (const candidate of candidates) {
    const rect = candidate.rect;
    const centre = centreOf(rect);
    const ahead = horizontal ? (centre.x - fromCentre.x) * sign : (centre.y - fromCentre.y) * sign;
    if (ahead < 1) continue;
    const along = horizontal
      ? gapBetween(from.x, from.x + from.width, rect.x, rect.x + rect.width)
      : gapBetween(from.y, from.y + from.height, rect.y, rect.y + rect.height);
    const across = horizontal
      ? gapBetween(from.y, from.y + from.height, rect.y, rect.y + rect.height)
      : gapBetween(from.x, from.x + from.width, rect.x, rect.x + rect.width);
    // Two stops that lie over each other are the way their centres are furthest apart: the next card of a fanned hand is
    // beside this one, never above or below it for sitting a little higher or lower on the arc.
    const aside = Math.abs(horizontal ? centre.y - fromCentre.y : centre.x - fromCentre.x);
    if (along === 0 && across === 0 && aside > ahead) continue;
    // Outside a 90° cone it is not "that way": Down from a short button must not land on a taller one far across.
    if (!relaxed && across > ahead) continue;
    // A stop that shares the row (or column) always beats one that doesn't: Right means "along this row" first.
    const score = (across > 0 ? OFF_ROW_PENALTY : 0) + along + across * OFF_AXIS_WEIGHT;
    const centreDistance = Math.hypot(centre.x - fromCentre.x, centre.y - fromCentre.y);
    if (!best || score < best.score - 0.5 || (Math.abs(score - best.score) <= 0.5 && centreDistance < best.centre)) {
      best = { key: candidate.key, score, centre: centreDistance };
    }
  }
  return best?.key ?? null;
}

/**
 * One arrow press over a keyed route: the stop `spatialPick` finds from the focused one. With nothing focused yet (or
 * a focused key whose rect is gone), the press lands on the route's first stop, the same place Tab would.
 */
export function spatialStep<K>(
  order: readonly K[],
  rectOf: (key: K) => Rect | null | undefined,
  current: K | null,
  direction: FocusDirection,
  /** When the strict cone finds nothing, take the nearest stop strictly that way (Down from a corner button reaches the grid under it). */
  reachAcross = false,
): K | null {
  const from = current === null ? null : rectOf(current);
  if (current === null || !from || !order.includes(current)) return order[0] ?? null;
  const candidates: SpatialCandidate<K>[] = [];
  for (const key of order) {
    if (key === current) continue;
    const rect = rectOf(key);
    if (rect) candidates.push({ key, rect });
  }
  return (
    spatialPick(candidates, from, direction) ??
    (reachAcross ? spatialPick(candidates, from, direction, true) : null) ??
    current
  );
}

/**
 * `spatialStep`, then past the 90 degree cone when nothing is inside it: every direction with a stop that way moves (a
 * table whose few stops stand far apart, such as a payment's). A stop on `from`'s own line (beside it for Up and Down,
 * stacked with it for Left and Right) is not "that way", however little further its centre is.
 */
export function reachStep<K>(
  order: readonly K[],
  rectOf: (key: K) => Rect | null | undefined,
  current: K | null,
  direction: FocusDirection,
): K | null {
  const stepped = spatialStep(order, rectOf, current, direction);
  const from = current === null ? null : rectOf(current);
  if (stepped !== current || current === null || !from) return stepped;
  const sameLine = direction === "up" || direction === "down" ? besideEachOther : stackedWith;
  const candidates: SpatialCandidate<K>[] = [];
  for (const key of order) {
    const rect = key === current ? null : rectOf(key);
    if (rect && !sameLine(rect, from)) candidates.push({ key, rect });
  }
  return spatialPick(candidates, from, direction, true) ?? current;
}

/** Whether two stops are in one column: they share at least half the narrower one's width. */
function stackedWith(a: Rect, b: Rect): boolean {
  const shared = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  return shared >= Math.min(a.width, b.width) / 2;
}

/** A stop of a screen whose page scrolls under a bar that stays put. */
export interface PageStop {
  readonly rect: Rect;
  /** One of the page's own stops, not the bar's or a tab. */
  readonly inPage: boolean;
  /** The region the stop is seen through, or null when nothing scrolls it. */
  readonly view: Rect | null;
}

/** The part of a stop its region shows, or null when it is scrolled out of sight. */
function seenRect({ rect, view }: PageStop): Rect | null {
  if (!view) return rect;
  const x = Math.max(rect.x, view.x);
  const y = Math.max(rect.y, view.y);
  const width = Math.min(rect.x + rect.width, view.x + view.width) - x;
  const height = Math.min(rect.y + rect.height, view.y + view.height) - y;
  return width > 0 && height > 0 ? { x, y, width, height } : null;
}

/** Whether two stops are on one line: they share at least half the shorter one's height. */
function besideEachOther(a: Rect, b: Rect): boolean {
  const shared = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return shared >= Math.min(a.height, b.height) / 2;
}

/** The nearest line above or below `from`, and on it the stop nearest `from` sideways. */
function lineAboveOrBelow<K>(
  page: readonly SpatialCandidate<K>[],
  from: Rect,
  direction: "up" | "down",
): SpatialCandidate<K> | null {
  const sign = direction === "down" ? 1 : -1;
  const distance = (rect: Rect) => (centreOf(rect).y - centreOf(from).y) * sign;
  const ahead = page.filter(({ rect }) => distance(rect) > 0 && !besideEachOther(rect, from));
  if (ahead.length === 0) return null;
  const nearest = ahead.reduce((a, b) => (distance(b.rect) < distance(a.rect) ? b : a));
  const aside = ({ rect }: SpatialCandidate<K>) =>
    gapBetween(from.x, from.x + from.width, rect.x, rect.x + rect.width) * 1000 +
    Math.abs(centreOf(rect).x - centreOf(from).x);
  return ahead
    .filter(({ rect }) => besideEachOther(rect, nearest.rect))
    .reduce((a, b) => (aside(b) < aside(a) ? b : a));
}

/**
 * One arrow press on a page of rows under a bar and tabs that stay put (Settings), or null when nothing lies that way.
 * Its rows hold their controls at one side or across the whole width, so the nearest stop on screen is often not the
 * next one:
 *
 * - Up and Down go line by line through the whole page, seen or not, and leave it only at its ends.
 * - Left and Right keep to the line they are on and end with it. What is hidden behind the bar is not beside it.
 */
export function pageStep<K>(
  order: readonly K[],
  stopOf: (key: K) => PageStop | null | undefined,
  current: K,
  direction: FocusDirection,
): K | null {
  const from = stopOf(current);
  if (!from) return null;
  const page: SpatialCandidate<K>[] = [];
  const seen: SpatialCandidate<K>[] = [];
  for (const key of order) {
    const stop = key === current ? null : stopOf(key);
    if (!stop) continue;
    if (stop.inPage) page.push({ key, rect: stop.rect });
    const rect = seenRect(stop);
    if (rect) seen.push({ key, rect });
  }
  const fromSeen = seenRect(from);
  if (direction === "up" || direction === "down") {
    const line = from.inPage ? lineAboveOrBelow(page, from.rect, direction) : null;
    return line ? line.key : spatialPick(seen, fromSeen ?? from.rect, direction);
  }
  // A focused stop that is itself out of sight steps along its own line in the page, which brings it back.
  const at = fromSeen ?? from.rect;
  const beside = (fromSeen ? seen : page).filter(({ rect }) => besideEachOther(rect, at));
  return spatialPick(beside, at, direction);
}

function centreOf(rect: Rect): { x: number; y: number } {
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
}

/** The empty space between two ranges on one axis; 0 when they overlap. */
function gapBetween(aStart: number, aEnd: number, bStart: number, bEnd: number): number {
  return Math.max(0, bStart - aEnd, aStart - bEnd);
}
