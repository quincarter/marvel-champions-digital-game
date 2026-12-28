import { beforeEach, describe, expect, it, vi } from "vitest";
import { closedStack } from "../../../view/stack-fan.js";
import { StackState } from "../../../view/stack-state.js";
import type { BoardDrawContext } from "../context.js";
import { moveStack, type StackMotion } from "./stack-motion.js";

vi.mock("../../../components/campaign/shared/entrance.controller.js", () => ({ prefersLessMotion: () => false }));
vi.mock("../../../session.js", () => ({ appSession: () => ({ settings: {} }) }));
vi.mock("../../../ui/idle-render.js", () => ({ markRenderDirty: () => {} }));
vi.mock("../../../ui/rex.js", () => ({ setMask: () => {} }));

const area = { x: 10, y: 100, width: 230, height: 90 };
const ids = ["a", "b", "c", "d"];
const lieAt = (front: number) => closedStack(area, ids.length, front, "attached")!;

function fakes() {
  let now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  const listeners = new Map<string, () => void>();
  const boxes: { x: number; scene: unknown }[] = [];
  const list: { type: string }[] = [];
  const scene = {
    children: { list },
    add: {
      container: () => {
        const box = { type: "Container", x: 0, scene: {}, add: () => {}, setAlpha: () => {} };
        boxes.push(box);
        return box;
      },
    },
    make: {
      graphics: () => {
        const mask = { clear: () => mask, fillStyle: () => mask, fillRect: () => mask };
        return mask;
      },
    },
    events: {
      on: (name: string, run: () => void) => void listeners.set(name, run),
      once: (name: string, run: () => void) => void listeners.set(name, run),
      off: (name: string) => void listeners.delete(name),
    },
  };
  const stacks = new StackState(() => {});
  const requestDraw = vi.fn<() => void>();
  const ctx = { scene, stacks, requestDraw, frame: { masks: [] } } as unknown as BoardDrawContext;
  const draw = (front: number): StackMotion | null => {
    stacks.drawing();
    const motion = moveStack(ctx, "upgrade", ids, area, lieAt(front), front);
    for (const card of lieAt(front)) motion?.card(ids[card.index]!, card.shown.x, () => {});
    return motion;
  };
  /** The boxes of the last draw, in the cards' order. */
  const last = () => boxes.slice(-ids.length).map((box) => box.x);
  const tick = (at: number) => {
    now = at;
    listeners.get("update")?.();
  };
  return { draw, last, tick, listeners, requestDraw, set: (at: number) => void (now = at) };
}

describe("a stack's cards on their way", () => {
  beforeEach(() => void vi.restoreAllMocks());

  it("start where they showed, end where they show now, and ask for one draw at the end", () => {
    const { draw, last, tick, listeners, requestDraw } = fakes();
    expect(draw(0)).toBeNull();
    const motion = draw(2)!;
    const was = lieAt(0).map((card) => card.shown.x);
    const is = lieAt(2).map((card) => card.shown.x);
    expect(motion.from("b").x).toBe(was[1]);
    expect(last()).toEqual(was.map((x, at) => x - is[at]!));
    tick(100);
    expect(requestDraw).not.toHaveBeenCalled();
    tick(400);
    expect(last()).toEqual([0, 0, 0, 0]);
    expect(requestDraw).toHaveBeenCalledOnce();
    expect(listeners.has("update")).toBe(false);
    expect(listeners.has("shutdown")).toBe(false);
  });

  it("carry on from where they are through a redraw partway", () => {
    const { draw, last, tick, set } = fakes();
    draw(0);
    draw(2);
    tick(100);
    const there = last();
    set(100);
    draw(2);
    expect(last()).toEqual(there);
  });

  it("stop listening when the table shuts down", () => {
    const { draw, listeners, requestDraw } = fakes();
    draw(0);
    draw(2);
    listeners.get("shutdown")!();
    expect(listeners.has("update")).toBe(false);
    expect(requestDraw).not.toHaveBeenCalled();
  });
});
