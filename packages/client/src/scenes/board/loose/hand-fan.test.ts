import type { InstanceId } from "@mc/engine";
import { describe, expect, it, vi } from "vitest";
import type { BoardDrawContext } from "../context.js";
import { closingBoxes } from "./closing-boxes.js";
import { drawFan, type FanEntry } from "./hand-fan.js";

vi.mock("phaser", () => ({ default: { Input: { Events: { POINTER_MOVE: "move", GAME_OUT: "out" } } } }));
vi.mock("../../../components/campaign/shared/entrance.controller.js", () => ({ prefersLessMotion: () => false }));
vi.mock("../../../session.js", () => ({ appSession: () => ({ settings: { reducedMotion: false } }) }));
vi.mock("../../../ui/rex.js", () => ({ setMask: () => undefined }));
vi.mock("../selection.js", () => ({ focusKey: () => "" }));

/** Two cards side by side, and the mouse to move over them. */
function table() {
  const listeners = new Map<string, (pointer: unknown) => void>();
  const slid: unknown[] = [];
  const container = (x: number, y: number) => {
    const box = {
      x,
      y,
      angle: 0,
      scaleX: 1,
      setScale: (scale: number) => ((box.scaleX = scale), box),
      setPosition: (nx: number, ny: number) => (Object.assign(box, { x: nx, y: ny }), box),
      setAngle: (angle: number) => ((box.angle = angle), box),
      setX: () => box,
      add: () => box,
      bringToTop: () => box,
    };
    return box;
  };
  const ctx = {
    hand: {},
    frame: {
      handBoxes: new Map(),
      hitRects: new Map(),
      focusRects: new Map(),
      handTurns: new Map(),
      hoverSizeRects: new Map(),
      regions: [],
    },
    scene: {
      children: { list: [] },
      scale: { gameSize: { width: 800, height: 600 } },
      add: { container },
      tweens: { killTweensOf: () => undefined, add: (config: { targets: unknown }) => void slid.push(config.targets) },
      input: {
        activePointer: null,
        on: (name: string, run: (pointer: unknown) => void) => void listeners.set(name, run),
        off: () => undefined,
      },
    },
  } as unknown as BoardDrawContext;
  const draw = (row = 400, focused: number | null = null) => {
    const card = (x: number) => ({
      x,
      y: row,
      width: 100,
      height: 140,
      angle: 0,
      raised: { x, y: row - 40, width: 100, height: 140 },
    });
    const entries = ["a", "b"].map((id, i) => ({ id: id as InstanceId, card: card(i * 120), draw: () => undefined }));
    drawFan(ctx, entries as unknown as FanEntry[], 0, null, undefined, focused).place(0);
  };
  draw();
  (ctx as { onRegionScroll: () => void }).onRegionScroll = () => undefined;
  const hover = (x: number) => listeners.get("move")!({ x, y: 470, wasTouch: false });
  return { ctx, hover, slid, draw };
}

describe("the mouse over the fan", () => {
  it("lifts a card by moving it, but leaves one still sliding shut to its own motion", () => {
    const { ctx, hover, slid } = table();
    const box = ctx.frame.handBoxes.get("a" as InstanceId)!;
    closingBoxes.add(box);
    const stood = { x: box.x, y: box.y };
    hover(50);
    expect(slid).not.toContain(box);
    expect(box).toMatchObject(stood);
    // Where it is to be is still said, for the slide to follow.
    expect(ctx.frame.handTurns.get("a" as InstanceId)!.rect.y).toBe(360);
    closingBoxes.delete(box);
    hover(170);
    hover(50);
    expect(slid).toContain(box);
  });
});

it("carries the hand with a row that moves, rather than gliding from where the row was", () => {
  const { ctx, draw, slid } = table();
  for (const row of [360, 300, 240]) {
    draw(row);
    expect(ctx.frame.handBoxes.get("a" as InstanceId)).toMatchObject({ y: row + 70 });
  }
  expect(slid).toEqual([]);
});

it("keeps a lifted card up over a row that moves, without lifting it again on each draw", () => {
  const { ctx, draw, slid } = table();
  // A hand first drawn with the card already focused: it stands lifted at once.
  Object.assign(ctx, { hand: {} });
  draw(400, 0);
  for (const row of [360, 300]) {
    draw(row, 0);
    expect(ctx.frame.handBoxes.get("a" as InstanceId)).toMatchObject({ y: row + 30 });
  }
  expect(slid).toEqual([]);
});

it("glides a hand put down from the hand held large, from where each card stood to its place", () => {
  const { ctx, draw, slid } = table();
  // Held large over the table: twice the fan's width, and lower.
  Object.assign(ctx.frame, {
    handReturns: new Map([["a" as InstanceId, { x: 0, y: 600, width: 200, height: 280 }]]),
  });
  draw();
  const box = ctx.frame.handBoxes.get("a" as InstanceId)!;
  // It starts large where it was held, and a slide takes it home.
  expect(box).toMatchObject({ x: 100, y: 740, scaleX: 2 });
  expect(slid).toContain(box);
  expect(slid).not.toContain(ctx.frame.handBoxes.get("b" as InstanceId));
});

it("takes where the hand was held from this draw alone: a later draw does not glide again", () => {
  const { ctx, draw, slid } = table();
  // The draw that puts the hand down is not of this fan (another layout), and its frame goes with it.
  Object.assign(ctx.frame, { handReturns: new Map() });
  draw();
  expect(ctx.frame.handBoxes.get("a" as InstanceId)).toMatchObject({ scaleX: 1, y: 470 });
  expect(slid).toEqual([]);
});
