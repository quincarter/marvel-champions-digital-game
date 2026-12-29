import type Phaser from "phaser";
import { describe, expect, it, vi } from "vitest";
import type { BoardLayout } from "../../view/layout.js";
import { rollMats } from "./mat-rollout.js";

const options = vi.hoisted(() => ({ rollOut: true }));
const opened = vi.hoisted(() => [] as { x: number; width: number }[]);

const game = vi.hoisted(() => ({ config: {} as { campaign?: object } }));
vi.mock("../../session.js", () => ({ appSession: () => ({ settings: {}, store: { state: game } }) }));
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

/** The display list, bottom first. */
const list: object[] = [];
const listed = <T extends object>(object: T): T => (list.push(object), object);
function move(a: object, b: object, needed: (from: number, to: number) => boolean, after: number): void {
  if (!needed(list.indexOf(a), list.indexOf(b))) return;
  list.splice(list.indexOf(a), 1);
  list.splice(list.indexOf(b) + after, 0, a);
}

const scene = {
  add: {
    container: () => listed({ kind: "box", active: true, add: () => {}, once: () => {} }),
    graphics: () => listed(Object.assign(graphics(null), { kind: "roll" })),
  },
  make: { graphics: () => graphics(opened) },
  children: {
    // As Phaser's list does both: nothing when the object is already on that side.
    moveBelow: (a: object, b: object) => move(a, b, (from, to) => from > to, 0),
    moveAbove: (a: object, b: object) => move(a, b, (from, to) => from < to, 1),
  },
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

  it("keeps the roll just over the mats, under all that setup draws over them", () => {
    options.rollOut = true;
    list.length = 0;
    listed(ground[0]!);
    listed({ kind: "card" });
    rollMats(scene, {} as BoardLayout, ground);
    expect(list.map((one) => (one as { kind?: string }).kind)).toEqual(["box", "roll", undefined, "card"]);
  });

  it("rolls a campaign game's mats slower, 1,500 ms each", () => {
    options.rollOut = true;
    expect(rollMats(scene, {} as BoardLayout, ground).durationMs).toBe(1700);
    game.config.campaign = {};
    expect(rollMats(scene, {} as BoardLayout, ground).durationMs).toBe(2050);
    delete game.config.campaign;
  });

  it("leaves the mats simply there with the option off", () => {
    options.rollOut = false;
    expect(rollMats(scene, {} as BoardLayout, ground).durationMs).toBe(0);
  });

  it("wipes with no rolled end when the layout is changed to, even with rolling out at a game's start off", () => {
    options.rollOut = false;
    const wipe = { villain: { from: 0, to: 620 }, hero: { from: 90, to: 710 }, tube: false };
    const setting = rollMats(scene, {} as BoardLayout, ground, wipe);
    expect(setting.durationMs).toBe(710);
    setting.pose(300);
    expect(opened).toHaveLength(2);
    options.rollOut = true;
  });
});
