import { describe, expect, it } from "vitest";
import { LUNGE_TIMES, lungePose, type LungeKind } from "./loose-lunge.js";
import { cubicBezier } from "./motion-math.js";

const rest = { x: 100, y: 500 };
const goal = { x: 900, y: 100 };
const pose = (ms: number, kind: LungeKind = "attack", phone = false) => lungePose(ms, kind, rest, goal, phone);
const length = (kind: LungeKind): number => Object.values(LUNGE_TIMES[kind]).reduce((sum, part) => sum + part, 0);
const pulled = (ms: number, kind: LungeKind, phone = false): number =>
  Math.hypot(pose(ms, kind, phone).x - rest.x, pose(ms, kind, phone).y - rest.y);

describe("a card attacking or thwarting", () => {
  it("leans back a short way, tilted, then strikes, holds and comes home", () => {
    expect(pulled(210, "attack")).toBeCloseTo(26);
    expect(pulled(210, "attack", true)).toBeCloseTo(10);
    expect(pose(210)).toMatchObject({ angle: -9, scale: 1.06 });
    expect(pose(399)).toMatchObject({ x: 740, y: 180, angle: 9, scale: 1.02 });
    expect(pose(628)).toEqual(pose(399));
    expect(pose(length("attack"))).toEqual({ ...rest, angle: 0, scale: 1 });
    expect(length("attack")).toBe(1049);
  });

  it("starts its strike slowly and lands it fast", () => {
    const from = pose(210).x;
    const half = pose(210 + 189 / 2).x;
    expect((half - from) / (pose(399).x - from)).toBeLessThan(0.3);
  });

  it("thwarts without a tilt, in 1250 ms", () => {
    expect([0, 250, 500, 625, 900].map((ms) => pose(ms, "thwart").angle)).toEqual([0, 0, 0, 0, 0]);
    expect(length("thwart")).toBe(1250);
  });

  it("returns at once from a drop, tilted 6 degrees at the blow", () => {
    expect(pose(331, "dropped").angle).toBe(6);
    expect(pose(400, "dropped").x).toBeLessThan(pose(331, "dropped").x);
    expect(length("dropped")).toBe(920);
  });

  it("does not tilt at a target straight ahead", () => {
    expect(lungePose(399, "attack", rest, { x: rest.x, y: 0 }, false).angle).toBe(0);
  });
});

describe("a CSS curve", () => {
  it("meets its ends and the middle of an even ease", () => {
    const ease = cubicBezier(0.42, 0, 0.58, 1);
    expect([ease(0), ease(0.5), ease(1)].map((v) => Number(v.toFixed(3)))).toEqual([0, 0.5, 1]);
  });
});
