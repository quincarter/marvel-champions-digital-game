import { describe, expect, it } from "vitest";
import type { GameEvent, InstanceId, PlayerId } from "@mc/engine";
import { handLandsAt, pileLandsAt, planLooseMotion, type MotionCard } from "./loose-motion.js";
import {
  aimAt,
  beatenPose,
  EVENT_HIT_MS,
  shownDrop,
  shownRise,
  SPEND_MS,
  spendPose,
  throwPoses,
  type EventThrow,
} from "./loose-throw.js";

const p1 = "p1" as PlayerId;

const card = (id: InstanceId): MotionCard => ({
  role: id === "kick" ? "event" : id === "hero" ? "hero" : id === "minion" ? "enemy" : "other",
  playerId: id === "minion" ? null : p1,
});

const paid = (instanceId: string): object => ({
  type: "cardDiscardedFromHand",
  playerId: p1,
  instanceId,
  why: { kind: "spent", paidFor: p1 },
});

const played = (payments: string[]) =>
  planLooseMotion({
    events: [
      ...payments.map(paid),
      { type: "cardPlayed", playerId: p1, instanceId: "kick" },
      { type: "damageDealt", sourceInstanceId: "hero", targetInstanceId: "minion", amount: 2 },
      { type: "cardMoved", instanceId: "kick", from: { kind: "resolving" }, to: { kind: "discard", playerId: p1 } },
    ] as unknown as GameEvent[],
    card,
    beats: [{ anchor: "minion" as InstanceId, text: "-2" }],
    choicePending: false,
  })!;

describe("a played event's motion", () => {
  it("follows the last payment, or goes at once when nothing is paid", () => {
    const starts = [[], ["a"], ["a", "b"], ["a", "b", "c"]].map((payments) => {
      const act = played(payments).acts.find((each) => each.kind === "throw");
      return act?.kind === "throw" ? [act.start, act.hit] : null;
    });
    expect(starts).toEqual([
      [0, 1380],
      [470, 1850],
      [580, 1960],
      [690, 2070],
    ]);
  });

  it("shows on its discard pile only as it lands, with its sound just before", () => {
    const plan = played(["a", "b"]);
    expect(pileLandsAt(plan, p1)).toBe(1960 + 630);
    expect(plan.cues.filter((cue) => cue.name !== "card-spent").map((cue) => [cue.name, cue.at])).toEqual([
      ["event-rise", 580],
      ["event-strike", 1960],
      ["card-discarded", 1960 + 620],
    ]);
  });
});

describe("the event's way to its target", () => {
  const at: EventThrow = {
    start: 0,
    hit: EVENT_HIT_MS,
    held: false,
    from: { x: 300, y: 800, scale: 0.6, angle: 8 },
    up: { x: 500, y: 600 },
    goal: { x: 900, y: 200, scale: 0.5 },
    pile: { x: 1200, y: 700, scale: 0.35 },
    phone: false,
  };

  it("rises in 300 ms, holds, pulls back and grows, then turns into its target", () => {
    expect(throwPoses(at)(0)).toEqual({ x: 300, y: 800, scale: 0.6, angle: 8, alpha: 1 });
    expect(throwPoses(at)(300)).toMatchObject({ x: 500, y: 600, scale: 1, angle: 0 });
    expect(throwPoses(at)(1020)).toEqual(throwPoses(at)(300));
    const wound = throwPoses(at)(1170);
    expect(Math.hypot(wound.x - 500, wound.y - 600)).toBeCloseTo(32);
    expect(wound.scale).toBe(1.03);
    expect(throwPoses(at)(1380)).toMatchObject({ x: 900, y: 200, scale: 0.5, angle: 10 });
  });

  it("stays on the target a moment and is on the pile 630 ms after the blow", () => {
    expect(throwPoses(at)(1550)).toEqual(throwPoses(at)(1380));
    expect(throwPoses(at)(2010)).toMatchObject({ x: 1200, y: 700, scale: 0.35, angle: 0 });
  });

  it("draws its line of aim during the hold", () => {
    expect(aimAt(at, 519)).toBeNull();
    expect(aimAt(at, 826)).toEqual({ from: 0, to: 1 });
    expect(aimAt(at, 1200)).toBeNull();
  });
});

describe("a card spent as payment", () => {
  const from = { x: 800, y: 840, scale: 1, angle: 6 };
  const pile = { x: 1300, y: 600, scale: 0.59 };

  it("hops up, waits, then flies to the discard pile in 640 ms", () => {
    expect(spendPose(180, from, pile, false)).toMatchObject({ x: 800, y: 780, scale: 1, angle: 0 });
    expect(spendPose(300, from, pile, false)).toEqual(spendPose(180, from, pile, false));
    expect(spendPose(180, from, pile, true).y).toBe(810);
    expect(spendPose(SPEND_MS, from, pile, false)).toMatchObject({ x: 1300, y: 600, scale: 0.59 });
  });
});

describe("the hand's places", () => {
  it("are empty until the event lands, and the motion lasts until the hand has closed over them", () => {
    const plan = played(["a", "b"]);
    expect(handLandsAt(plan.acts, plan.leftHand)).toBe(2590);
    expect(plan.endAt).toBeGreaterThanOrEqual(2590 + 320);
  });
});

describe("cards on their way to a pile", () => {
  it("lifts a defeated card, leaning and barely grown, waits, then drops it", () => {
    expect(beatenPose(170, 650, false)).toMatchObject({ up: 24, scale: 1.06, angle: -5, drop: 0 });
    expect(beatenPose(228, 650, true)).toMatchObject({ up: 8, drop: 0 });
    expect(beatenPose(650, 650, false)).toMatchObject({ drop: 1 });
    expect(beatenPose(650, 650, false).angle).toBeCloseTo(0);
  });

  it("brings a shown discard up fast and drops it away late", () => {
    expect(shownRise(0.5)).toBeGreaterThan(0.85);
    expect(shownDrop(0.5)).toBeLessThan(0.2);
    expect([shownRise(1), shownDrop(1)]).toEqual([1, 1]);
  });
});
