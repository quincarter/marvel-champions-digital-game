/**
 * The first turn's opening on the new tables (#659): "Round 1, your turn" stamped across the table, and the action
 * buttons sliding up as it leaves. Times and poses only; `scenes/board/opening-turn.ts` draws it.
 */
import { bezier } from "./setup-timeline.js";

export const OPENING_TURN = {
  burst: 1350,
  /** When the buttons start up, and how long they take, from how far below. */
  buttonsAt: 1150,
  buttons: 320,
  rise: 40,
  total: 1470,
  /** Reduced motion: the words stand still this long, with the buttons already there. */
  still: 700,
} as const;

const span = (t: number, from: number, to: number): number => Math.max(0, Math.min(1, (t - from) / (to - from)));
const lerp = (a: number, b: number, p: number): number => a + (b - a) * p;

export interface BurstPose {
  readonly scale: number;
  readonly angle: number;
  readonly alpha: number;
}

/** The stamp at `t`: it lands large, settles, swells a little and goes. Null once it has gone. */
export function burstPose(t: number): BurstPose | null {
  const p = t / OPENING_TURN.burst;
  if (p >= 1) return null;
  if (p < 0.16) {
    const q = span(p, 0, 0.16);
    return { scale: lerp(0.3, 1.08, q), angle: lerp(-10, -3, q), alpha: Math.max(0, q) };
  }
  const scale =
    p < 0.24
      ? lerp(1.08, 1, span(p, 0.16, 0.24))
      : p < 0.8
        ? lerp(1, 1.03, span(p, 0.24, 0.8))
        : lerp(1.03, 1.25, span(p, 0.8, 1));
  return { scale, angle: -3, alpha: 1 - span(p, 0.8, 1) };
}

/** The buttons at `t`: how far below their place, and how solid. */
export function buttonsPose(t: number): { readonly dy: number; readonly alpha: number } {
  const p = bezier(0.2, 0.8, 0.3, 1, span(t, OPENING_TURN.buttonsAt, OPENING_TURN.total));
  return { dy: OPENING_TURN.rise * (1 - p), alpha: p };
}
