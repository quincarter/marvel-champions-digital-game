import { describe, expect, test } from "vitest";
import {
  closingPlan,
  cuesBetween,
  endOf,
  heldPose,
  heroSlamPose,
  landAt,
  shakeAt,
  sideLeft,
  barPose,
  openingPlan,
  SETUP_TIMING,
  shownPose,
  shownRects,
  swapPlan,
} from "./setup-timeline.js";

const viewport = { x: 0, y: 0, width: 1440, height: 900 };
const to = { x: 733, y: 64, width: 198, height: 284 };

describe("the times of a table being set", () => {
  test("one card is held at a time, after the ground, and nothing is left running past the total", () => {
    const plan = openingPlan({ groundMs: 1700, held: 3, lands: 2, cards: 6 });
    plan.held.forEach((span, i) => {
      expect(span.duration).toBeGreaterThanOrEqual(1340);
      expect(span.duration).toBeLessThanOrEqual(1420);
      if (i > 0) expect(span.start).toBeGreaterThanOrEqual(endOf(plan.held[i - 1]!));
    });
    for (const span of [...plan.held, ...plan.lands, ...plan.deals])
      expect(endOf(span)).toBeLessThanOrEqual(plan.total);
    // The hand is dealt only once the table is laid.
    expect(plan.deals[0]!.start).toBeGreaterThanOrEqual(endOf(plan.lands.at(-1)!));
  });

  test("several villains are each held up, shorter, and the opening keeps under its cap", () => {
    for (const held of [3, 4, 6, 8]) {
      const plan = openingPlan({ groundMs: 1700, held, lands: 6, cards: 8 });
      expect(plan.held).toHaveLength(held);
      expect(plan.total).toBeLessThanOrEqual(SETUP_TIMING.openingCap);
      for (const span of plan.held) expect(span.duration).toBeGreaterThanOrEqual(SETUP_TIMING.heldShortest);
    }
  });

  test("a held card hits its place just before its time is up, at the size of the place", () => {
    const [span] = openingPlan({ groundMs: 0, held: 1, lands: 0, cards: 0 }).held;
    const hit = heldPose(endOf(span!) - SETUP_TIMING.slam, span!, { width: 396 }, to, viewport)!;
    expect(hit.x).toBeCloseTo(to.x + to.width / 2);
    expect(hit.y).toBeCloseTo(to.y + to.height / 2);
    expect(hit.scaleX).toBeCloseTo(to.width / 396);
  });

  test("the obligations go into the encounter deck before it is shuffled, and the hand waits for that", () => {
    // Six villains and the scheme, four heroes, and the largest hands: still inside the cap.
    const plan = openingPlan({ groundMs: 1700, held: 7, lands: 6, shown: 4, cards: 8 });
    expect(plan.total).toBeLessThanOrEqual(SETUP_TIMING.openingCap);
    expect(plan.shake!.start).toBe(endOf(plan.shown.at(-1)!));
    expect(plan.deals[0]!.start).toBeGreaterThanOrEqual(endOf(plan.shake!));
    const [rect] = shownRects(1, viewport);
    const landed = shownPose(endOf(plan.shown[0]!) - 40, plan.shown[0]!, rect!, to)!;
    expect(landed.x).toBeCloseTo(to.x + to.width / 2);
    expect(landed.scaleX).toBeCloseTo(to.width / rect!.width);
  });

  test("four obligations stand side by side on the narrowest phone", () => {
    const rects = shownRects(4, { x: 0, y: 0, width: 375, height: 667 });
    expect(rects[0]!.x).toBeGreaterThanOrEqual(0);
    expect(rects[3]!.x + rects[3]!.width).toBeLessThanOrEqual(375);
    for (let i = 1; i < 4; i++) expect(rects[i]!.x).toBeGreaterThan(rects[i - 1]!.x + rects[i - 1]!.width);
  });

  test("the cues are heard once each, in order, however the frames fall", () => {
    const plan = openingPlan({ groundMs: 1700, held: 1, lands: 1, cards: 2 });
    const heard: string[] = [];
    for (let from = -1; from < plan.total; from += 97) heard.push(...cuesBetween(plan.cues, from, from + 97));
    expect(heard).toEqual(plan.cues.map((cue) => cue.name));
    expect(heard.slice(0, 3)).toEqual(["mat-roll", "mat-roll", "card-held-up"]);
  });

  test("two sides are heard sliding in as each starts, never as mats", () => {
    const plan = openingPlan({ groundMs: 1130, sides: true, held: 0, lands: 0, cards: 0 });
    expect(plan.cues).toEqual([
      { at: 250, name: "sides-slide-in" },
      { at: 570, name: "sides-slide-in" },
    ]);
    expect(openingPlan({ groundMs: 0, held: 0, lands: 0, cards: 0 }).cues).toEqual([]);
  });

  test("a mulligan of two: old cards out, new ones in their gaps in 380 ms, then the hand is the player's to read", () => {
    const plan = swapPlan(2, 2);
    expect(plan.outs.map((span) => span.start)).toEqual([120, 230]);
    expect(plan.ins).toEqual([
      { start: 640, duration: 380 },
      { start: 780, duration: 380 },
    ]);
    expect(plan.total).toBe(1160);
    expect(plan.cues.slice(0, 2)).toEqual([
      { at: 120, name: "card-discarded" },
      { at: 640, name: "card-dealt" },
    ]);
    // With the hand coming down straight after, the token sets out and lands when it is drawn to.
    expect(plan.total + closingPlan(6).token.start).toBe(1780);
  });

  test("a mulligan that swaps nothing takes no time, and the token lands last", () => {
    expect(swapPlan(0, 0).total).toBe(0);
    const plan = closingPlan(6);
    expect(plan.token.duration).toBe(620);
    // The token sets out as the last card comes down.
    expect(endOf(plan.settles.at(-1)!) - plan.token.start).toBe(SETUP_TIMING.tokenOverlap);
    expect(plan.total).toBe(endOf(plan.token));
  });
});

describe("a phone's table uncovered as the hand comes down", () => {
  test("the piles drop, the hero is slammed down, and the token sets out after", () => {
    const plan = closingPlan(6, true);
    expect(plan.hero).toEqual({ start: 620, duration: 1140 });
    expect(plan.piles.map((span) => span.start)).toEqual([620, 700]);
    expect(plan.token.start).toBe(1670);
    expect(closingPlan(6).hero).toBeNull();
    const span = plan.hero!;
    expect(heroSlamPose(span.start, span)).toMatchObject({ mix: 0, alpha: 0 });
    expect(heroSlamPose(span.start + 240, span).scale).toBeCloseTo(1.865);
    expect(heroSlamPose(span.start + 1010, span).mix).toBeCloseTo(1);
    expect(heroSlamPose(endOf(span), span)).toEqual({ mix: 1, scale: 1, angle: 0, alpha: 1 });
  });

  test("a pile drops from 30 px up and 15% large", () => {
    const span = { start: 0, duration: 340 };
    expect(landAt(0, span)).toEqual({ alpha: 0, dy: -30, scale: 1.15 });
    expect(landAt(340, span)).toEqual({ alpha: 1, dy: -0, scale: 1 });
  });

  test("a shuffled deck is turned as it shakes, and ends straight", () => {
    const span = { start: 0, duration: 420 };
    expect(shakeAt(105, span)).toEqual({ dx: -7, angle: -3 });
    expect(shakeAt(210, span)).toEqual({ dx: 7, angle: 3 });
    expect(shakeAt(420, span)).toEqual({ dx: 0, angle: 0 });
  });

  test("a side goes a little past its place before it stops", () => {
    // Drawn, the furthest is about 175 ms of 560 in.
    expect(sideLeft(SETUP_TIMING.sideAfter + 175, 0)).toBeCloseTo(-0.0143, 2);
    expect(sideLeft(SETUP_TIMING.sideAfter, 0)).toBe(1);
    expect(sideLeft(SETUP_TIMING.sideAfter + SETUP_TIMING.side, 0)).toBeCloseTo(0);
  });
});

describe("a campaign game's table", () => {
  it("drops its cards 55 ms apart, after the slower roll", () => {
    const plan = openingPlan({ groundMs: 2050, held: 0, lands: 6, cards: 6, campaign: true });
    expect(plan.lands.map((span) => span.start - plan.lands[0]!.start)).toEqual([0, 55, 110, 165, 220, 275]);
    expect(plan.lands[0]!.start).toBe(1900);
    expect(plan.cues.some((cue) => cue.name === "card-held-up")).toBe(false);
  });
});

test("a side's health bar slams in from its own edge, the villain's 320 ms after the hero's", () => {
  expect(barPose(770, 0)).toEqual({ alpha: 0, dx: -40, scale: 1.15 });
  expect(barPose(1110, 0)).toEqual({ alpha: 1, dx: -0, scale: 1 });
  expect(barPose(1090, 1)).toEqual({ alpha: 0, dx: 40, scale: 1.15 });
  expect(openingPlan({ groundMs: 0, held: 0, lands: 0, cards: 0, sides: true }).total).toBeGreaterThanOrEqual(1430);
});
