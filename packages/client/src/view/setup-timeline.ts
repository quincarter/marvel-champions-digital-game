/**
 * The times of a table being set (#659): what is held up, lands, is dealt, swapped and dropped, and when. Plain data
 * and poses worked out from the time passed, so a redraw partway (an arriving picture, a resize) resumes where it was
 * and a press can jump to the end. `scenes/setup-table/` draws it.
 */

import type { AnimationSound } from "./animation-sounds.js";
import { CARD_ASPECT, type Rect } from "./layout.js";

/** The moments of a table being set that are heard (`view/animation-sounds.ts`). */
export type SetupCueName = Extract<
  AnimationSound,
  | "mat-roll"
  | "sides-slide-in"
  | "card-held-up"
  | "card-slams"
  | "card-dealt"
  | "card-discarded"
  | "encounter-dealt"
  | "token-lands"
>;

export interface SetupCue {
  readonly at: number;
  readonly name: SetupCueName;
}

export interface Span {
  readonly start: number;
  readonly duration: number;
}

export const SETUP_TIMING = {
  /** Before the first card, when the ground brings nothing in. */
  lead: 200,
  /** A card held up large and set down, and how long before its end it hits the table. */
  held: 1380,
  slam: 130,
  /** The shortest a card is held where there are many to hold. */
  heldShortest: 460,
  /** The whole opening, however many cards there are to hold up. */
  openingCap: 9000,
  /** A pile or card dropping into its place, and the gap between two. */
  land: 340,
  landGap: 90,
  /** A campaign game's table: nothing is held up, and what drops in comes close together. */
  campaignLand: 380,
  campaignLandGap: 55,
  /** How long before its slower mats are down the first of them drops. */
  campaignOverlap: 150,
  /** The heroes' obligations, shown together as the decks land, then into the encounter deck, which shakes. */
  shownAfter: 350,
  shown: 1450,
  shownGap: 110,
  shake: 420,
  /** When the villain's mat and the hero's each start to roll, for their sounds. */
  mats: [150, 550],
  /** One of two sides coming in, and how long after the first the other does. */
  side: 560,
  sideAfter: 250,
  sideGap: 320,
  /** A side's names and writing fade in where they stand, as the second side stops. */
  writing: { start: 850, duration: 300 },
  /** A side's health bar and numbers slam in from its own edge, the second side's this much later. */
  bars: { start: 770, gap: 320, duration: 340, reach: 40, scale: 1.15 },
  /** A card dealt from the deck into the hand. */
  deal: 520,
  dealGap: 125,
  /** A swapped card flying to the discard pile, the first after `outLead`. */
  outLead: 120,
  out: 430,
  outGap: 110,
  /** A new card reaching its gap after a mulligan, the first just before the last old one is in the pile. */
  swapIn: 380,
  swapInEarly: 20,
  /** A hand dealt later, with nothing swapped. */
  in: 950,
  inGap: 140,
  /** How long the new hand is looked at before it comes down. */
  rest: 710,
  /** When the line saying what was drawn comes up. */
  drewAt: 540,
  /** The hand coming down to its place for the first turn. */
  settle: 520,
  settleGap: 45,
  token: 620,
  /** How long before the last card is down the token sets out. */
  tokenOverlap: 125,
  /**
   * A phone, whose hand lay over the hero and the piles: the piles drop and the hero is held up large and slammed into
   * place, and the token sets out as it lands.
   */
  uncoverAt: 620,
  uncoverGap: 80,
  heroSlam: 1140,
  tokenAfterHero: 1050,
  heroHeld: 1.865,
  /** Reduced motion: one fade. */
  fade: 200,
} as const;

export const endOf = (span: Span): number => span.start + span.duration;

const spans = (from: number, count: number, duration: number, gap: number): Span[] =>
  Array.from({ length: Math.max(0, count) }, (_, i) => ({ start: from + i * gap, duration }));

const lastEnd = (list: readonly Span[], otherwise: number): number =>
  list.reduce((latest, span) => Math.max(latest, endOf(span)), otherwise);

const byTime = (cues: SetupCue[]): readonly SetupCue[] => cues.sort((a, b) => a.at - b.at);

export interface OpeningPlan {
  readonly held: readonly Span[];
  readonly lands: readonly Span[];
  readonly shown: readonly Span[];
  readonly shake: Span | null;
  readonly deals: readonly Span[];
  readonly total: number;
  readonly cues: readonly SetupCue[];
}

/**
 * The grounds come in, `held` cards are held up and slammed down one at a time, `lands` groups drop into place while
 * `shown` obligations go into the encounter deck, then `cards` are dealt.
 */
export function openingPlan(input: {
  readonly groundMs: number;
  /** The ground is two sides that slide in, not mats that roll out. */
  readonly sides?: boolean;
  readonly held: number;
  readonly lands: number;
  readonly shown?: number;
  readonly cards: number;
  /** A game of a campaign: its cards drop in close together once its own mat is down. */
  readonly campaign?: boolean;
}): OpeningPlan {
  const T = input.campaign
    ? { ...SETUP_TIMING, land: SETUP_TIMING.campaignLand, landGap: SETUP_TIMING.campaignLandGap }
    : SETUP_TIMING;
  const first = Math.max(T.lead, input.groundMs - (input.campaign ? T.campaignOverlap : 100));
  // What comes after the held cards takes the same time however long each is held: it is taken off the cap first.
  const shownCount = input.shown ?? 0;
  const showing = shownCount > 0 ? T.shownAfter + (shownCount - 1) * T.shownGap + T.shown + T.shake : 0;
  const landing = Math.max(input.lands > 0 ? (input.lands - 1) * T.landGap + T.land : 0, showing);
  const dealing = input.cards > 0 ? T.lead + (input.cards - 1) * T.dealGap + T.deal : 0;
  const each = Math.floor((T.openingCap - first - landing - dealing) / Math.max(1, input.held));
  const duration = Math.max(T.heldShortest, Math.min(T.held, each));
  const held = spans(first, input.held, duration, duration);
  const lands = spans(lastEnd(held, first), input.lands, T.land, T.landGap);
  const shown = spans(lastEnd(held, first) + T.shownAfter, shownCount, T.shown, T.shownGap);
  const shake = shownCount > 0 ? { start: lastEnd(shown, 0), duration: T.shake } : null;
  const deals = spans(
    lastEnd(shake ? [...lands, shake] : lands, lastEnd(held, first)) + T.lead,
    input.cards,
    T.deal,
    T.dealGap,
  );
  const grounds: readonly SetupCue[] = input.sides
    ? [0, 1].map((order) => ({ at: T.sideAfter + order * T.sideGap, name: "sides-slide-in" }))
    : input.groundMs > 0
      ? T.mats.map((at) => ({ at, name: "mat-roll" }))
      : [];
  const cues: SetupCue[] = [
    ...grounds,
    ...held.flatMap((span) => [
      { at: span.start, name: "card-held-up" as const },
      { at: endOf(span) - T.slam, name: "card-slams" as const },
    ]),
    ...(lands[0] ? [{ at: lands[0].start, name: "encounter-dealt" as const }] : []),
    ...deals.map((span) => ({ at: span.start, name: "card-dealt" as const })),
  ];
  return {
    held,
    lands,
    shown,
    shake,
    deals,
    total: Math.max(
      input.groundMs,
      // Two sides are not done until the second one's bar is down.
      input.sides ? T.bars.start + T.bars.gap + T.bars.duration : 0,
      lastEnd(deals, lastEnd(shake ? [...lands, shake] : lands, lastEnd(held, first))),
    ),
    cues: byTime(cues),
  };
}

export interface SwapPlan {
  readonly outs: readonly Span[];
  readonly ins: readonly Span[];
  readonly total: number;
  readonly cues: readonly SetupCue[];
}

export function swapPlan(out: number, incoming: number): SwapPlan {
  const T = SETUP_TIMING;
  const outs = spans(T.outLead, out, T.out, T.outGap);
  const ins =
    out > 0 ? spans(lastEnd(outs, 0) - T.swapInEarly, incoming, T.swapIn, T.inGap) : spans(0, incoming, T.in, T.inGap);
  const landed = lastEnd(ins, lastEnd(outs, 0));
  return {
    outs,
    ins,
    total: out > 0 ? landed + T.rest : landed,
    cues: byTime([
      ...(outs[0] ? [{ at: outs[0].start, name: "card-discarded" as const }] : []),
      ...ins.map((span) => ({ at: span.start, name: "card-dealt" as const })),
    ]),
  };
}

export interface ClosingPlan {
  readonly settles: readonly Span[];
  /** The deck and the discard pile dropping in, and the hero slammed down; a phone only. */
  readonly piles: readonly Span[];
  readonly hero: Span | null;
  readonly token: Span;
  readonly total: number;
  readonly cues: readonly SetupCue[];
}

/** The hand comes down to its place, then the first player token drops in last. */
export function closingPlan(cards: number, uncover = false): ClosingPlan {
  const T = SETUP_TIMING;
  const settles = spans(0, cards, T.settle, T.settleGap);
  const hero = uncover ? { start: T.uncoverAt, duration: T.heroSlam } : null;
  const piles = uncover ? spans(T.uncoverAt, 2, T.land, T.uncoverGap) : [];
  const token: Span = {
    start: hero ? hero.start + T.tokenAfterHero : Math.max(0, lastEnd(settles, 0) - T.tokenOverlap),
    duration: T.token,
  };
  return {
    settles,
    piles,
    hero,
    token,
    total: endOf(token),
    cues: [{ at: endOf(token), name: "token-lands" }],
  };
}

/** The cues passed between two times: after `from`, up to and including `to`. */
export const cuesBetween = (cues: readonly SetupCue[], from: number, to: number): readonly SetupCueName[] =>
  cues.filter((cue) => cue.at > from && cue.at <= to).map((cue) => cue.name);

// ---------------------------------------------------------------- poses

/** Where something is drawn: its centre, how large against the size it was drawn at, its tilt and its opacity. */
export interface Pose {
  readonly x: number;
  readonly y: number;
  readonly scaleX: number;
  readonly scaleY: number;
  readonly angle: number;
  readonly alpha: number;
}

const clamp = (value: number): number => Math.max(0, Math.min(1, value));
const lerp = (a: number, b: number, p: number): number => a + (b - a) * p;
const easeOut = (p: number): number => 1 - (1 - p) ** 3;
const easeIn = (p: number): number => p * p * p;
const easeInOut = (p: number): number => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);

/** How far through `span` the time `t` is, 0..1. */
export const progress = (t: number, span: Span): number =>
  span.duration <= 0 ? 1 : clamp((t - span.start) / span.duration);

export const centreOf = (rect: Rect): { x: number; y: number } => ({
  x: rect.x + rect.width / 2,
  y: rect.y + rect.height / 2,
});

/** The size a card is held up at: as large as reads at table scale, in the proportions of the place it goes to. */
export function heldSize(to: Rect, viewport: Rect): { width: number; height: number } {
  const aspect = to.width / Math.max(1, to.height);
  const height = Math.min(viewport.height * 0.55, 460, (viewport.width * 0.8) / aspect, 540 / aspect);
  return { width: Math.round(height * aspect), height: Math.round(height) };
}

/**
 * The held card at `t`, for a card drawn at `large` and bound for `to`: it comes up in the middle, stays there to be
 * read, then drops and lands with a small squash. Null before it comes up and once it has landed for good.
 */
export function heldPose(t: number, span: Span, large: { width: number }, to: Rect, viewport: Rect): Pose | null {
  if (t < span.start || t >= endOf(span)) return null;
  const at = t - span.start;
  const middle = { x: viewport.x + viewport.width / 2, y: viewport.y + viewport.height * 0.46 };
  const target = centreOf(to);
  const landed = to.width / Math.max(1, large.width);
  const slam = span.duration - SETUP_TIMING.slam;
  // A shorter hold comes up and drops quicker.
  const pace = Math.min(1, span.duration / SETUP_TIMING.held);
  const rise = 240 * pace;
  const drop = slam - 330 * pace;
  if (at < rise) {
    const p = easeOut(at / rise);
    const scale = lerp(0.7, 1, p);
    return { x: middle.x, y: middle.y, scaleX: scale, scaleY: scale, angle: lerp(-4, 0, p), alpha: p };
  }
  if (at < drop) {
    const scale = 1 + 0.03 * ((at - rise) / Math.max(1, drop - rise));
    return { x: middle.x, y: middle.y, scaleX: scale, scaleY: scale, angle: 0, alpha: 1 };
  }
  if (at < slam) {
    const p = easeIn((at - drop) / (slam - drop));
    const scale = lerp(1.03, landed, p);
    return {
      x: lerp(middle.x, target.x, p),
      y: lerp(middle.y, target.y, p),
      scaleX: scale,
      scaleY: scale,
      angle: 0,
      alpha: 1,
    };
  }
  // The squash: down to 96.5% and back.
  const after = (at - slam) / SETUP_TIMING.slam;
  const scale = landed * (1 - 0.035 * Math.sin(Math.PI * clamp(after)));
  return { x: target.x, y: target.y, scaleX: scale, scaleY: scale, angle: 0, alpha: 1 };
}

/** A card flying from one place to another, drawn at `to`'s size. Null before it sets out. */
export function flightPose(
  t: number,
  span: Span,
  from: { x: number; y: number; scale: number; angle: number },
  to: { x: number; y: number; scale: number; angle: number },
  ease: "out" | "inOut" = "out",
): Pose | null {
  if (t < span.start) return null;
  const p = (ease === "out" ? easeOut : easeInOut)(progress(t, span));
  const scale = lerp(from.scale, to.scale, p);
  return {
    x: lerp(from.x, to.x, p),
    y: lerp(from.y, to.y, p),
    scaleX: scale,
    scaleY: scale,
    angle: lerp(from.angle, to.angle, p),
    alpha: clamp(progress(t, span) * 8),
  };
}

/** `cubic-bezier(x1,y1,x2,y2)` at share `p` of the time. */
export function bezier(x1: number, y1: number, x2: number, y2: number, p: number): number {
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  const at = (s: number, one: number, two: number): number =>
    3 * (1 - s) * (1 - s) * s * one + 3 * (1 - s) * s * s * two + s * s * s;
  let low = 0;
  let high = 1;
  for (let step = 0; step < 24; step++) {
    const mid = (low + high) / 2;
    if (at(mid, x1, x2) < p) low = mid;
    else high = mid;
  }
  return at((low + high) / 2, y1, y2);
}

/** A swapped card leaving: it waits its turn where it lies, then goes to the pile ever faster and is gone into it. */
export function outPose(
  t: number,
  span: Span,
  from: { x: number; y: number },
  to: { x: number; y: number; scale: number },
): Pose | null {
  if (t >= endOf(span)) return null;
  const p = progress(t, span);
  const q = bezier(0.5, 0, 0.8, 0.6, p);
  const go = clamp(q / 0.92);
  const gone = clamp((q - 0.92) / 0.08);
  const scale = lerp(1, to.scale, go) * (1 - 0.15 * gone);
  return {
    x: lerp(from.x, to.x, go),
    y: lerp(from.y, to.y, go),
    scaleX: scale,
    scaleY: scale,
    angle: -14 * go,
    alpha: 1 - gone,
  };
}

/** A new card after a mulligan: it comes off the deck face up, straight into its gap. */
export function swapInPose(
  t: number,
  span: Span,
  from: { x: number; y: number; scale: number },
  to: { x: number; y: number },
): Pose | null {
  if (t < span.start) return null;
  const p = progress(t, span);
  const scale = lerp(from.scale, 1, p);
  return {
    x: lerp(from.x, to.x, p),
    y: lerp(from.y, to.y, p),
    scaleX: scale,
    scaleY: scale,
    angle: lerp(10, 0, p),
    alpha: clamp((p * span.duration) / 60),
  };
}

/** A card dealt from the deck: it flies face down and turns over on the way. */
export function dealPose(
  t: number,
  span: Span,
  from: { x: number; y: number; scale: number },
  to: { x: number; y: number },
): (Pose & { readonly faceUp: boolean }) | null {
  const flown = flightPose(t, span, { ...from, angle: 12 }, { ...to, scale: 1, angle: 0 });
  if (!flown) return null;
  const p = progress(t, span);
  // Edge on two thirds of the way, then face up.
  const turn = p < 0.55 || p > 0.95 ? 1 : Math.abs(p - 0.75) / 0.2;
  return { ...flown, scaleX: flown.scaleX * Math.max(0.04, turn), faceUp: p >= 0.75 };
}

/** A card dropping into its place: how opaque it is, how far above its place and how large against it. */
export function landAt(t: number, span: Span): { readonly alpha: number; readonly dy: number; readonly scale: number } {
  const p = progress(t, span);
  const left = 1 - bezier(0.2, 0.8, 0.3, 1, p);
  return { alpha: clamp(p / 0.4), dy: -30 * left, scale: 1 + 0.15 * left };
}

/**
 * A phone's hero held up large and slammed into place: `mix` is how far from where it is held (0) to its own place (1),
 * `scale` is against its size there.
 */
export function heroSlamPose(
  t: number,
  span: Span,
): { readonly mix: number; readonly scale: number; readonly angle: number; readonly alpha: number } {
  const p = progress(t, span);
  const held = SETUP_TIMING.heroHeld;
  const [up, drop, down, squash] = [240 / 1140, 660 / 1140, 1010 / 1140, 1070 / 1140];
  const part = (from: number, to: number): number => clamp((p - from) / (to - from));
  if (p < up) {
    const q = part(0, up);
    return { mix: 0, scale: held * lerp(0.7, 1, q), angle: lerp(-4, 0, q), alpha: q };
  }
  if (p < drop) return { mix: 0, scale: held * lerp(1, 1.03, part(up, drop)), angle: 0, alpha: 1 };
  if (p < down) {
    const q = bezier(0.6, 0, 0.9, 0.5, part(drop, down));
    return { mix: q, scale: lerp(held * 1.03, 1, q), angle: 0, alpha: 1 };
  }
  const scale = p < squash ? lerp(1, 0.965, part(down, squash)) : lerp(0.965, 1, part(squash, 1));
  return { mix: 1, scale, angle: 0, alpha: 1 };
}

/** A card shown at `at` and then put into the pile at `to`, for a card drawn at the size it is shown. Null once it is in. */
export function shownPose(t: number, span: Span, at: Rect, to: Rect): Pose | null {
  if (t < span.start || t >= endOf(span)) return null;
  const p = progress(t, span);
  const from = centreOf(at);
  const pile = centreOf(to);
  if (p < 0.62) {
    const up = easeOut(clamp(p / 0.14));
    const scale = p < 0.14 ? lerp(0.7, 1, up) : 1 + 0.03 * ((p - 0.14) / 0.48);
    return { ...from, scaleX: scale, scaleY: scale, angle: 0, alpha: clamp(p / 0.14) };
  }
  const go = easeInOut(clamp((p - 0.62) / 0.34));
  const scale = lerp(1.03, to.width / Math.max(1, at.width), go);
  return {
    x: lerp(from.x, pile.x, go),
    y: lerp(from.y, pile.y, go),
    scaleX: scale,
    scaleY: scale,
    angle: 0,
    alpha: 1 - clamp((p - 0.96) / 0.04),
  };
}

/** Where `count` cards stand side by side while they are shown: over the middle, as large as the width allows. */
export function shownRects(count: number, viewport: Rect): readonly Rect[] {
  const gap = 10;
  const width = Math.floor(
    Math.min(200, viewport.width * 0.36, viewport.height * 0.36, (viewport.width * 0.9 - gap * (count - 1)) / count),
  );
  const height = Math.round(width / CARD_ASPECT);
  const left = viewport.x + (viewport.width - count * width - (count - 1) * gap) / 2;
  const y = Math.round(viewport.y + viewport.height * 0.46 - height / 2);
  return Array.from({ length: count }, (_, i) => ({ x: Math.round(left + i * (width + gap)), y, width, height }));
}

/** How far to the side a shuffled pile is at `t`, and how far it is turned. */
export function shakeAt(t: number, span: Span): { readonly dx: number; readonly angle: number } {
  const steps = [
    [0, 0],
    [-7, -3],
    [7, 3],
    [-5, 0],
    [0, 0],
  ] as const;
  const at = progress(t, span) * 4;
  const i = Math.min(3, Math.floor(at));
  const [from, to] = [steps[i]!, steps[i + 1]!];
  return { dx: lerp(from[0], to[0], at - i), angle: lerp(from[1], to[1], at - i) };
}

/**
 * How much of the way in a side of the table still has to come, 1 to 0, going a little past its place (below 0) before
 * it stops: `order` 0 sets out first.
 */
export function sideLeft(t: number, order: number): number {
  const p = progress(t, {
    start: SETUP_TIMING.sideAfter + order * SETUP_TIMING.sideGap,
    duration: SETUP_TIMING.side,
  });
  const past = -0.015 / 1.05;
  // Drawn easing is over the whole move, with straight steps between the keyframes.
  const share = bezier(0.2, 0.8, 0.3, 1, p);
  return share < 0.8 ? lerp(1, past, share / 0.8) : lerp(past, 0, (share - 0.8) / 0.2);
}

/** How much of a side's names and writing shows at `t`. */
export function writingShown(t: number): number {
  return bezier(0.2, 0.8, 0.3, 1, progress(t, SETUP_TIMING.writing));
}

/** A side's health bar and numbers at `t`: `order` 0 from the left, 1 from the right. */
export function barPose(t: number, order: number): { alpha: number; dx: number; scale: number } {
  const { start, gap, duration, reach, scale } = SETUP_TIMING.bars;
  const share = bezier(0.2, 0.8, 0.3, 1, progress(t, { start: start + order * gap, duration }));
  return {
    alpha: Math.min(1, share / 0.4),
    dx: (order === 0 ? -reach : reach) * (1 - share),
    scale: lerp(scale, 1, share),
  };
}

/** The first player token at `t`: it spins down large from above its spot, hits, and settles. */
export function tokenPose(t: number, span: Span, spot: { x: number; y: number }): Pose & { readonly lift: number } {
  const p = progress(t, span);
  const fall = easeIn(clamp(p / 0.8));
  const squash = p < 0.8 ? 1 : 1 - 0.1 * Math.sin(Math.PI * ((p - 0.8) / 0.2));
  const scale = lerp(2.2, 1, fall) * squash;
  const lift = 120 * (1 - fall);
  return {
    x: spot.x,
    y: spot.y - lift,
    scaleX: scale,
    scaleY: scale,
    angle: -200 * (1 - fall),
    alpha: clamp(p / 0.3),
    lift,
  };
}
