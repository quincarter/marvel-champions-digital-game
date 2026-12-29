/**
 * A played event on its way to its target (#659), as the designs draw it: it rises from the hand, is held up, pulls
 * back, strikes, stays on the target a moment and drops into its discard pile. Times in ms.
 */
import { clampedProgress, cubicBezier, lerp } from "./motion-math.js";

/** From the first card paid to the event leaving the hand, and between one payment and the next. */
export const PAY_LEAD_MS = 470;
export const PAY_GAP_MS = 110;

export const EVENT_RISE_MS = 300;
const EVENT_HOLD_MS = 720;
const EVENT_WIND_MS = 150;
export const EVENT_STRIKE_MS = 210;
/** From leaving the hand to the blow; an event already held up has only the end of its hold. */
export const EVENT_HIT_MS = EVENT_RISE_MS + EVENT_HOLD_MS + EVENT_WIND_MS + EVENT_STRIKE_MS;
export const HELD_HIT_MS = 700;
/** After the blow: still on the target, and then on the discard pile. */
export const EVENT_STAY_MS = 170;
export const EVENT_LANDS_MS = 630;
/** An event no pile takes fades where it struck. */
export const EVENT_FADE_MS = 160;

/** The line of aim, within the hold: it grows, stands, then draws in after its tip. */
const AIM_AFTER_RISE_MS = 220;
const AIM_GROWS_MS = 306;
const AIM_STANDS_MS = 578;
const AIM_MS = 680;

const MOVE = cubicBezier(0.4, 0, 0.3, 1);
const DROP = cubicBezier(0.42, 0, 1, 1);
/** How far it pulls back before it strikes, and the degrees it turns as it goes in. */
const PULL = { wide: 32, phone: 27 };
const TURN = 10;

type Point = { readonly x: number; readonly y: number };

export interface ThrowPose extends Point {
  /** Of the held card's own size. */
  readonly scale: number;
  readonly angle: number;
  readonly alpha: number;
}

export interface EventThrow {
  /** Times from the plan's start: leaving the hand, and the blow. */
  readonly start: number;
  readonly hit: number;
  /** Already held up by the command before: no rise. */
  readonly held: boolean;
  /** Where it lay in the hand, tilted as the fan had it. */
  readonly from: Point & { readonly scale: number; readonly angle: number };
  readonly up: Point;
  readonly goal: Point & { readonly scale: number };
  readonly pile: (Point & { readonly scale: number }) | null;
  readonly phone: boolean;
}

/** The card by the plan's clock. */
export function throwPoses(at: EventThrow): (now: number) => ThrowPose {
  const still = { angle: 0, alpha: 1 };
  const mix = (a: ThrowPose, b: ThrowPose, t: number): ThrowPose => ({
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    scale: lerp(a.scale, b.scale, t),
    angle: lerp(a.angle, b.angle, t),
    alpha: lerp(a.alpha, b.alpha, t),
  });
  const strike = at.hit - EVENT_STRIKE_MS;
  const wind = strike - EVENT_WIND_MS;
  const dx = at.goal.x - at.up.x;
  const far = Math.hypot(dx, at.goal.y - at.up.y) || 1;
  const pull = at.phone ? PULL.phone : PULL.wide;
  const from: ThrowPose = { ...at.from, alpha: 1 };
  const held: ThrowPose = { ...at.up, scale: 1, ...still };
  const wound: ThrowPose = {
    x: at.up.x - (dx / far) * pull,
    y: at.up.y - ((at.goal.y - at.up.y) / far) * pull,
    scale: 1.03,
    ...still,
  };
  const struck: ThrowPose = { ...at.goal, angle: TURN * Math.sign(dx), alpha: 1 };
  const onPile: ThrowPose | null = at.pile ? { ...at.pile, ...still } : null;
  const leaving = at.hit + EVENT_STAY_MS;
  return (now) => {
    const part = (start: number, length: number): number => clampedProgress(now - start, length);
    if (now < wind) return at.held ? held : mix(from, held, MOVE(part(at.start, EVENT_RISE_MS)));
    if (now < strike) return mix(held, wound, MOVE(part(wind, EVENT_WIND_MS)));
    if (now < at.hit) return mix(wound, struck, MOVE(part(strike, EVENT_STRIKE_MS)));
    if (onPile) return mix(struck, onPile, DROP(part(leaving, EVENT_LANDS_MS - EVENT_STAY_MS)));
    return { ...struck, alpha: 1 - part(leaving, EVENT_FADE_MS) };
  };
}

/** The line of aim at `now`: how much of the way its tail and its tip have gone; null while there is none. */
export function aimAt(
  at: Pick<EventThrow, "start" | "hit" | "held">,
  now: number,
): { from: number; to: number } | null {
  const ms = now - at.start - (at.held ? 0 : AIM_AFTER_RISE_MS + EVENT_RISE_MS);
  // Held up already, the line has only the time before the card pulls back.
  const length = at.held ? at.hit - at.start - EVENT_STRIKE_MS - EVENT_WIND_MS : AIM_MS;
  if (ms < 0 || ms >= length) return null;
  const share = length / AIM_MS;
  return {
    from: clampedProgress(ms - AIM_STANDS_MS * share, (AIM_MS - AIM_STANDS_MS) * share),
    to: clampedProgress(ms, AIM_GROWS_MS * share),
  };
}

/** A card spent as payment: it hops out of the hand, waits a beat, then flies to the discard pile. */
export const SPEND_MS = 640;
const HOP_MS = 180;
const HOP_WAIT_MS = 120;
const HOP = { wide: 60, phone: 30 };

/** The spent card `ms` after it left. */
export function spendPose(
  ms: number,
  from: EventThrow["from"],
  pile: Point & { readonly scale: number },
  phone: boolean,
): ThrowPose {
  const up = { x: from.x, y: from.y - (phone ? HOP.phone : HOP.wide) };
  const hop = MOVE(clampedProgress(ms, HOP_MS));
  const fly = MOVE(clampedProgress(ms - HOP_MS - HOP_WAIT_MS, SPEND_MS - HOP_MS - HOP_WAIT_MS));
  return {
    x: lerp(lerp(from.x, up.x, hop), pile.x, fly),
    y: lerp(lerp(from.y, up.y, hop), pile.y, fly),
    scale: lerp(lerp(from.scale, 1, hop), pile.scale, fly),
    angle: lerp(from.angle, 0, hop),
    alpha: 1,
  };
}

/** A card chosen to be discarded comes up and drops away on the curves of one held up. */
export const SHOWN_RISE_MS = 450;
export const shownRise = cubicBezier(0.2, 0.8, 0.3, 1);
export const shownDrop = cubicBezier(0.6, 0, 0.8, 0.4);

/** A defeated card lifts and leans, waits a moment, then drops. */
const BEATEN = { liftMs: 170, waitMs: 58, liftPx: { wide: 24, phone: 8 }, lean: -5, grown: 1.06 };
const BEATEN_MOVE = cubicBezier(0.4, 0, 0.3, 1);

/** How a defeated card stands `ms` after it starts to lift, of `length` to its pile. */
export function beatenPose(ms: number, length: number, phone: boolean) {
  const rise = BEATEN_MOVE(clampedProgress(ms, BEATEN.liftMs));
  const fall = BEATEN.liftMs + BEATEN.waitMs;
  const drop = BEATEN_MOVE(clampedProgress(ms - fall, length - fall));
  return {
    rise,
    drop,
    /** How far above its place it lifts. */
    up: phone ? BEATEN.liftPx.phone : BEATEN.liftPx.wide,
    scale: lerp(1, BEATEN.grown, rise),
    angle: BEATEN.lean * rise * (1 - drop),
  };
}
