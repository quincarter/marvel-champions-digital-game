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
  const card = (x: number) => ({
    x,
    y: 400,
    width: 100,
    height: 140,
    angle: 0,
    raised: { x, y: 360, width: 100, height: 140 },
  });
  const entries = ["a", "b"].map((id, i) => ({ id: id as InstanceId, card: card(i * 120), draw: () => undefined }));
  drawFan(ctx, entries as unknown as FanEntry[], 0).place(0);
  (ctx as { onRegionScroll: () => void }).onRegionScroll = () => undefined;
  const hover = (x: number) => listeners.get("move")!({ x, y: 470, wasTouch: false });
  return { ctx, hover, slid };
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
