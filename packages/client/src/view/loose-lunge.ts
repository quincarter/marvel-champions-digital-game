/**
 * Where a character's card is as it attacks or thwarts (#659), as the designs draw it: it leans back, goes in, holds
 * and comes home. A thwart is softer and does not tilt; a card dropped on its target strikes and returns at once.
 */
import { clampedProgress, cubicBezier, lerp } from "./motion-math.js";

export interface LungeTimes {
  /** From setting off to the end of the lean back. */
  readonly lean: number;
  /** From there to the hit. */
  readonly strike: number;
  readonly hold: number;
  readonly back: number;
}

export type LungeKind = "attack" | "thwart" | "dropped";

export const LUNGE_TIMES: Readonly<Record<LungeKind, LungeTimes>> = {
  attack: { lean: 210, strike: 189, hold: 230, back: 420 },
  thwart: { lean: 250, strike: 375, hold: 125, back: 500 },
  dropped: { lean: 129, strike: 202, hold: 0, back: 589 },
};

const EASE_OUT = cubicBezier(0, 0, 0.58, 1);
const CURVES: Readonly<Record<LungeKind, { strike: (t: number) => number; back: (t: number) => number }>> = {
  attack: { strike: cubicBezier(0.7, 0, 0.9, 0.5), back: cubicBezier(0.4, 0, 0.2, 1) },
  thwart: { strike: cubicBezier(0.42, 0, 0.58, 1), back: cubicBezier(0.4, 0, 0.2, 1) },
  dropped: { strike: cubicBezier(0.6, 0, 0.9, 0.4), back: cubicBezier(0.2, 0.7, 0.3, 1) },
};

/** Degrees at the most, and how big the card is where it strikes. */
const TILT: Readonly<Record<LungeKind, number>> = { attack: 9, thwart: 0, dropped: 6 };
const STRUCK_SCALE: Readonly<Record<LungeKind, number>> = { attack: 1.02, thwart: 1.02, dropped: 0.96 };
/** A target this far to the side or further gets the whole tilt; one straight ahead gets none. */
const TILT_REACH = 400;
/** How far back the card leans: a short pull, never a share of a long way to go. */
const LEAN = { desktop: 26, dropped: 18, phone: 10 };
const LEAN_SCALE = 1.06;
/** How far of the way to its target's middle the card goes. */
const REACH = 0.8;

type Point = { readonly x: number; readonly y: number };

export interface LungePose extends Point {
  readonly scale: number;
  /** Degrees. */
  readonly angle: number;
}

/** The card `ms` after it set off from `rest` for `goal`. */
export function lungePose(ms: number, kind: LungeKind, rest: Point, goal: Point, phone: boolean): LungePose {
  const times = LUNGE_TIMES[kind];
  const curve = CURVES[kind];
  const dx = goal.x - rest.x;
  const far = Math.hypot(dx, goal.y - rest.y) || 1;
  const lean = Math.min(far * 0.3, phone ? LEAN.phone : kind === "dropped" ? LEAN.dropped : LEAN.desktop);
  const tilt = TILT[kind] * Math.max(-1, Math.min(1, dx / TILT_REACH));
  const home: LungePose = { x: rest.x, y: rest.y, scale: 1, angle: 0 };
  const wound: LungePose = {
    x: rest.x - (dx / far) * lean,
    y: rest.y - ((goal.y - rest.y) / far) * lean,
    scale: LEAN_SCALE,
    angle: -tilt,
  };
  const struck: LungePose = {
    x: lerp(rest.x, goal.x, REACH),
    y: lerp(rest.y, goal.y, REACH),
    scale: STRUCK_SCALE[kind],
    angle: tilt,
  };
  const mix = (a: LungePose, b: LungePose, t: number): LungePose => ({
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    scale: lerp(a.scale, b.scale, t),
    angle: lerp(a.angle, b.angle, t),
  });
  const part = (from: number, length: number): number => clampedProgress(ms - from, length);
  const hit = times.lean + times.strike;
  const leaving = hit + times.hold;
  if (ms < times.lean) return mix(home, wound, EASE_OUT(part(0, times.lean)));
  if (ms < hit) return mix(wound, struck, curve.strike(part(times.lean, times.strike)));
  if (ms < leaving) return struck;
  return mix(struck, home, curve.back(part(leaving, times.back)));
}
