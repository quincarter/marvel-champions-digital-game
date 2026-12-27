import type Phaser from "phaser";
import { describe, expect, it, vi } from "vitest";
import type { BoardLayout } from "../../view/layout.js";
import { rollMats } from "./mat-rollout.js";

const options = vi.hoisted(() => ({ rollOut: true }));
const opened = vi.hoisted(() => [] as { x: number; width: number }[]);

vi.mock("../../session.js", () => ({ appSession: () => ({ settings: {} }) }));
vi.mock("../../ui/rex.js", () => ({ setMask: () => {} }));
vi.mock("./mat-options.js", () => ({ matOptionsOf: () => options }));
vi.mock("./playmat-zones.js", () => ({
  matRects: () => ({
    hero: { x: 0, y: 500, width: 1000, height: 300 },
    villain: { x: 0, y: 0, width: 1000, height: 300 },
  }),
}));

const graphics = (into: { x: number; width: number }[] | null) => {
  const g = {
    clear: () => {
      if (into) into.length = 0;
      return g;
    },
    fillStyle: () => g,
    fillRect: (x: number, _y: number, width: number) => {
      into?.push({ x, width });
      return g;
    },
    fillRoundedRect: () => g,
    destroy: () => {},
  };
  return g;
};

const scene = {
  add: {
    container: () => ({ active: true, add: () => {}, once: () => {} }),
    graphics: () => graphics(null),
  },
  make: { graphics: () => graphics(opened) },
  children: { moveBelow: () => {}, moveAbove: () => {} },
} as unknown as Phaser.Scene;

const ground = [{}] as unknown as Phaser.GameObjects.GameObject[];

describe("the mats rolling out", () => {
  it("opens the villain's mat from the right first, then the hero's from the left, until both are whole", () => {
    options.rollOut = true;
    const setting = rollMats(scene, {} as BoardLayout, ground);
    setting.pose(0);
    expect(opened).toEqual([]);
    setting.pose(400);
    expect(opened).toHaveLength(1);
    expect(opened[0]!.x).toBeGreaterThan(500);
    setting.pose(900);
    expect(opened[1]!.x).toBeLessThan(0);
    expect(opened[1]!.width).toBeLessThan(500);
    setting.pose(setting.durationMs);
    for (const mat of opened) {
      expect(mat.x).toBeLessThanOrEqual(0);
      expect(mat.x + mat.width).toBeGreaterThanOrEqual(1000);
    }
  });

  it("leaves the mats simply there with the option off", () => {
    options.rollOut = false;
    expect(rollMats(scene, {} as BoardLayout, ground).durationMs).toBe(0);
  });
});
