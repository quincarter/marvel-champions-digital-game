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

// The prototype eases its whole lunge out as well, so there the card arrives a little before the number bursts. Here the
// card lands on the number and its sound, on purpose.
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

/** How big the card is where it strikes, and the degrees a drop always tilts. */
const STRUCK_SCALE: Readonly<Record<LungeKind, number>> = { attack: 1.02, thwart: 1.02, dropped: 0.96 };
const DROP_TILT = 6;
/** Otherwise a degree for every this many px to the side, up to the most; a thwart does not tilt. */
const TILT_PER_PX = 60;
const TILT_MOST = 9;
/** How far back the card leans: a short pull, never a share of a long way to go. */
const LEAN = { desktop: 26, dropped: 18, phone: 10 };
const LEAN_SCALE = 1.06;
/** It stops this share of the target's shorter side before the target's middle. */
const STOP_SHORT = 0.5;
/** A dropped card goes this far of the way, and a thwarting one less, ending smaller. */
const DROP_REACH = { attack: 0.86, thwart: 0.72 };
const DROP_THWART_SCALE = 0.9;

type Point = { readonly x: number; readonly y: number };

export interface LungePose extends Point {
  readonly scale: number;
  /** Degrees. */
  readonly angle: number;
}

export interface Lunge {
  readonly kind: LungeKind;
  readonly rest: Point;
  /** The target's middle and size. */
  readonly goal: Point & { readonly width: number; readonly height: number };
  readonly phone: boolean;
  /** A drop that thwarts. */
  readonly thwart?: boolean;
}

/** Where the card is where it strikes `goal`. */
export function lungeReach({ kind, rest, goal, thwart }: Omit<Lunge, "phone">): Point {
  const dx = goal.x - rest.x;
  const dy = goal.y - rest.y;
  const far = Math.hypot(dx, dy) || 1;
  const share =
    kind === "dropped"
      ? DROP_REACH[thwart ? "thwart" : "attack"]
      : Math.max(0, 1 - (Math.min(goal.width, goal.height) * STOP_SHORT) / far);
  return { x: rest.x + dx * share, y: rest.y + dy * share };
}

/** The card by the ms since it set off from `rest` for `goal`. */
export function lungePoses(lunge: Lunge): (ms: number) => LungePose {
  const { kind, rest, goal, phone, thwart } = lunge;
  const times = LUNGE_TIMES[kind];
  const curve = CURVES[kind];
  const dx = goal.x - rest.x;
  const far = Math.hypot(dx, goal.y - rest.y) || 1;
  const lean = Math.min(far * 0.3, phone ? LEAN.phone : kind === "dropped" ? LEAN.dropped : LEAN.desktop);
  const tilt =
    kind === "thwart"
      ? 0
      : kind === "dropped"
        ? DROP_TILT * (dx > 0 ? 1 : -1)
        : Math.max(-TILT_MOST, Math.min(TILT_MOST, dx / TILT_PER_PX));
  const home: LungePose = { x: rest.x, y: rest.y, scale: 1, angle: 0 };
  const wound: LungePose = {
    x: rest.x - (dx / far) * lean,
    y: rest.y - ((goal.y - rest.y) / far) * lean,
    scale: LEAN_SCALE,
    angle: -tilt,
  };
  const struck: LungePose = {
    ...lungeReach(lunge),
    scale: kind === "dropped" && thwart ? DROP_THWART_SCALE : STRUCK_SCALE[kind],
    angle: tilt,
  };
  const mix = (a: LungePose, b: LungePose, t: number): LungePose => ({
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    scale: lerp(a.scale, b.scale, t),
    angle: lerp(a.angle, b.angle, t),
  });
  const hit = times.lean + times.strike;
  const leaving = hit + times.hold;
  return (ms) => {
    const part = (from: number, length: number): number => clampedProgress(ms - from, length);
    if (ms < times.lean) return mix(home, wound, EASE_OUT(part(0, times.lean)));
    if (ms < hit) return mix(wound, struck, curve.strike(part(times.lean, times.strike)));
    if (ms < leaving) return struck;
    return mix(struck, home, curve.back(part(leaving, times.back)));
  };
}
