/**
 * How a character's own card goes to its new place when the player shows, tucks or hides it (Face-off's "Hero and
 * villain cards"). A card tucked away leaves its side, clear of the edge, and goes in under it; shown again it comes
 * back the same way. A hidden one fades where it lies.
 */

import type { CardSpot } from "./character-card.js";
import type { Point } from "./side-panel-layout.js";
import { clampedProgress, lerp } from "./motion-math.js";

/** One moment of a card on its way. */
export interface CardPlace {
  /** The card's middle, its height, and how it leans (radians). */
  readonly x: number;
  readonly y: number;
  readonly height: number;
  readonly angle: number;
  readonly alpha: number;
  /** Under its side, which covers all of it but what reaches past the edge. */
  readonly under: boolean;
}

export interface CardPath {
  readonly from: CardPlace;
  readonly to: CardPlace;
  /** Where it is clear of the side, between lying on it and lying under it. Null where it need not come out. */
  readonly out: Point | null;
}

/** Straight to its place, or fading. */
const STRAIGHT_MS = 460;
/** Out from its side and in under it. */
const ROUND_MS = 680;
const FADE_MS = 360;
/** Neither half of the way round is over before it is seen. */
const LEAST_HALF = 0.35;

const middle = (spot: CardSpot, of: "rest" | "out"): Point => ({
  x: spot[of].x + spot[of].width / 2,
  y: spot[of].y + spot[of].height / 2,
});

/** A card at rest at `spot`, leaning by `angle` and drawn at `fit` of its size. */
export function restingPlace(spot: CardSpot, angle = 0, fit = 1): CardPlace {
  return {
    ...middle(spot, "rest"),
    height: spot.rest.height * fit,
    angle,
    alpha: 1,
    under: spot.mode !== "shown",
  };
}

/**
 * The way from where a card is now (`from`, null where it was not on the table) to `to` (null where it no longer is).
 * `spots`: where it lay and will lie, one of which says how far out it comes to clear its side.
 */
export function cardPath(
  from: CardPlace | null,
  to: CardPlace | null,
  spots: readonly (CardSpot | null)[],
): CardPath | null {
  if (!to) return from && { from, to: { ...from, alpha: 0 }, out: null };
  if (!from) return { from: { ...to, alpha: 0 }, to, out: null };
  const tucks = spots.find((spot) => spot !== null && spot.mode !== "shown");
  return { from, to, out: from.under !== to.under && tucks ? middle(tucks, "out") : null };
}

export const pathMs = (path: CardPath): number => (path.out ? ROUND_MS : STRAIGHT_MS);

const easeBoth = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/** Where the card is `ms` after it set out. */
export function placeAt(path: CardPath, ms: number): CardPlace {
  const { from, to, out } = path;
  const share = clampedProgress(ms, pathMs(path));
  const alpha = lerp(from.alpha, to.alpha, clampedProgress(ms, FADE_MS));
  const all = easeBoth(share);
  const size = { height: lerp(from.height, to.height, all), angle: lerp(from.angle, to.angle, all), alpha };
  if (!out) return { ...size, x: lerp(from.x, to.x, all), y: lerp(from.y, to.y, all), under: to.under };
  const [first, second] = [Math.hypot(out.x - from.x, out.y - from.y), Math.hypot(to.x - out.x, to.y - out.y)];
  const turn = Math.min(1 - LEAST_HALF, Math.max(LEAST_HALF, first / (first + second || 1)));
  const [a, b, half] =
    share < turn ? ([from, out, share / turn] as const) : ([out, to, (share - turn) / (1 - turn)] as const);
  const gone = easeBoth(half);
  return { ...size, x: lerp(a.x, b.x, gone), y: lerp(a.y, b.y, gone), under: share < turn ? from.under : to.under };
}
