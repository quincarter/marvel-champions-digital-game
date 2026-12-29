/**
 * A held card once it is let go (`hand-drag.ts`): it lies where it was dropped until its play is answered, however long
 * that takes (a guest online waits for the host), then glides home or is gone. The pictures are a fake.
 */
import { beforeEach, expect, test, vi } from "vitest";
import type { InstanceId } from "@mc/engine";
import type Phaser from "phaser";
import { playablePull, refusedPull } from "../../view/hand-drag.js";
import type { Rect } from "../../view/layout.js";
import { HandDragLayer, type PullTable } from "./hand-drag.js";

vi.mock("./drag-table.js", async (original) => ({
  ...(await original<typeof import("./drag-table.js")>()),
  paintLitTable: () => {},
  buildAimLabel: () => ({ box: box(), width: 100, height: 40 }),
}));
vi.mock("../../ui/theme.js", () => ({ textStyle: () => ({}) }));

function box() {
  const it: Record<string, () => unknown> = {};
  for (const name of ["setDepth", "setPosition", "setScale", "setAlpha", "destroy"]) it[name] = () => it;
  return it;
}

const CARD = "card" as InstanceId;
const SLOT: Rect = { x: 400, y: 700, width: 100, height: 140 };
const time = { now: 0 };
let slot: Rect | null;
let reduced: boolean;
let alpha: number;
let ally: Rect | null;
let layer: HandDragLayer;
let pointer: { x: number; y: number; downX: number; downY: number; downTime: number; isDown: boolean };

beforeEach(() => {
  time.now = 1000;
  slot = SLOT;
  reduced = false;
  alpha = 1;
  ally = null;
  pointer = { x: 450, y: 760, downX: 450, downY: 760, downTime: 1, isDown: true };
  const view = { x: 0, y: 0, width: 1200, height: 900 };
  const table = {
    view: () => view,
    labels: () => ({ view, under: 40, buttons: 690 }),
    rectOf: () => ally,
    shapeOf: () => undefined,
    standIns: (targets: ReadonlyMap<InstanceId, unknown>) => [...targets.keys()].map((id) => [id, id]),
    reduced: () => reduced,
    hand: () => ({ x: 0, y: 690, width: 1200, height: 210 }),
    drops: () => ({ x: 0, y: 40, width: 1200, height: 650 }),
    slotOf: () => slot,
    dimSlot: (_id: InstanceId, to: number) => (alpha = to),
    face: () => [],
  } as unknown as PullTable;
  const scene = { time, add: { container: box, graphics: box } } as unknown as Phaser.Scene;
  layer = new HandDragLayer(scene, table, () => layer.cancel());
});

function pullOut(pull = playablePull(CARD, "Get Ready", null)): void {
  layer.begin(pull, pointer as unknown as Phaser.Input.Pointer);
  Object.assign(pointer, { x: 600, y: 300 });
  time.now += 500;
  layer.tick();
}

test("a dropped card lies there until its play is answered, then glides home", () => {
  pullOut();
  expect(layer.drop()).toEqual({ source: CARD, target: null });
  const { at } = layer.dropped!;
  time.now += 60_000;
  layer.tick();
  // The table drawn again meanwhile, as when a teammate plays.
  layer.render();
  expect(layer.dropped).toEqual({ source: CARD, at });
  expect(alpha).toBeLessThan(1);
  layer.goBack();
  expect(layer.dropped).toBeNull();
  time.now += 50;
  layer.tick();
  expect(alpha).toBeLessThan(1);
  time.now += 1000;
  layer.tick();
  expect(alpha).toBe(1);
});

test("one that was played is gone with the draw that takes it out of the hand", () => {
  pullOut();
  layer.drop();
  slot = null;
  layer.render();
  expect(layer.dropped).toBeNull();
});

test("with less motion a card not played is back at once", () => {
  reduced = true;
  pullOut();
  layer.drop();
  layer.goBack();
  expect([layer.dropped, alpha]).toEqual([null, 1]);
  pullOut();
  layer.cancel();
  expect(alpha).toBe(1);
});

test("one that can't be played, or is let go over the hand, is not dropped", () => {
  pullOut(refusedPull(CARD, "Mockingbird", "Not enough resources"));
  expect(layer.drop()).toBeNull();
  pullOut();
  Object.assign(pointer, { x: 450, y: 760 });
  expect(layer.drop()).toBeNull();
  expect(layer.dropped).toBeNull();
});

test("a small move on a raised card that lies over an ally drops nothing on them", () => {
  ally = { x: 380, y: 500, width: 140, height: 180 };
  const hawkeye = "hawkeye" as InstanceId;
  const words = { allowed: true, title: "Play on Hawkeye", lines: [] };
  const pull = { ...playablePull(CARD, "Inspired", null), targets: new Map([[hawkeye, words]]) };
  Object.assign(pointer, { y: 670, downY: 670 });
  layer.begin(pull, pointer as unknown as Phaser.Input.Pointer);
  pointer.y = 650;
  expect(layer.drop()).toBeNull();
  layer.begin(pull, pointer as unknown as Phaser.Input.Pointer);
  pointer.y = 600;
  expect(layer.drop()).toEqual({ source: CARD, target: hawkeye });
});
