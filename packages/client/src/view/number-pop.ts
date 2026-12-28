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

/** The burst `ms` after it began. */
export function numberPop(ms: number): NumberPopFrame {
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
