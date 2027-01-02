import { CARD_ASPECT, type Rect } from "./layout.js";
import { clampedProgress, cubicBezier } from "./motion-math.js";
import { MOST_HIT } from "./power-clips.js";

/**
 * How a number bursts over a card that was hit, thwarted or schemed on: it grows past its size with a twist, settles,
 * holds, then floats up as it fades. One curve for the players' own motion and the villain phase's.
 */

export const NUMBER_POP_MS = 1050;

export interface NumberPopFrame {
  readonly scale: number;
  /** Degrees. */
  readonly angle: number;
  readonly alpha: number;
  /** Pixels down from where it burst: negative as it floats up. */
  readonly dy: number;
}

/** The whole burst runs through one ease-out, so it is at its biggest early and fades over a long tail. */
const EASE_OUT = cubicBezier(0, 0, 0.58, 1);

interface Key extends NumberPopFrame {
  readonly at: number;
}

const KEYS: readonly Key[] = [
  { at: 0, scale: 0.2, angle: -14, alpha: 1, dy: 0 },
  { at: 147, scale: 1.18, angle: 4, alpha: 1, dy: 0 },
  { at: 252, scale: 1, angle: 0, alpha: 1, dy: 0 },
  { at: 840, scale: 1, angle: 0, alpha: 1, dy: 0 },
  { at: NUMBER_POP_MS, scale: 1, angle: 0, alpha: 0, dy: -22 },
];

/** The burst `elapsed` ms after it began. */
export function numberPop(elapsed: number): NumberPopFrame {
  const ms = EASE_OUT(clampedProgress(elapsed, NUMBER_POP_MS)) * NUMBER_POP_MS;
  const next = KEYS.findIndex((key) => key.at > ms);
  if (next === 0) return KEYS[0]!;
  if (next < 0) return KEYS.at(-1)!;
  const from = KEYS[next - 1]!;
  const to = KEYS[next]!;
  const share = (ms - from.at) / (to.at - from.at);
  const mix = (a: number, b: number): number => a + (b - a) * share;
  return {
    scale: mix(from.scale, to.scale),
    angle: mix(from.angle, to.angle),
    alpha: mix(from.alpha, to.alpha),
    dy: mix(from.dy, to.dy),
  };
}

/** How much bigger than its size a number gets as it pops. */
const POP = Math.max(...KEYS.map((key) => key.scale));

/** Whether a blow on `rect` from the card at `from` comes from the right: not if that card is unknown. */
export const comesFromRight = (rect: Rect, from: Rect | null): boolean =>
  from !== null && from.x + from.width / 2 > rect.x + rect.width / 2;

/**
 * The middle of the number on what was hit in `rect`: its top corner, so the blow on its middle is seen. It is the
 * corner away from the side the blow came from, and a number `half` its size each way stays inside `window`.
 */
export function numberSpot(
  rect: Rect,
  fromRight: boolean,
  half: { readonly width: number; readonly height: number },
  window: Rect,
): { readonly x: number; readonly y: number } {
  const x = rect.x + rect.width / 2;
  const y = rect.y + rect.height / 2;
  const height = Math.min(rect.height, window.height * MOST_HIT);
  const width = Math.min(rect.width, height * (rect.width > rect.height ? 1 / CARD_ASPECT : CARD_ASPECT));
  const inside = (at: number, start: number, size: number, reach: number): number =>
    Math.max(start + reach * POP, Math.min(start + size - reach * POP, at));
  return {
    x: inside(x + (fromRight ? -width : width) / 2, window.x, window.width, half.width),
    y: inside(y - height / 2, window.y, window.height, half.height),
  };
}
