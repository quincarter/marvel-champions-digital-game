import type { GameState } from "@mc/engine";
import type Phaser from "phaser";
import { describe, expect, it, vi } from "vitest";
import type { SessionState } from "../../../store/session-store.js";
import type { Rect } from "../../../view/layout.js";
import { CLEAR_MS } from "../../../view/scenery/arrivals.js";
import { LastingMark } from "./lasting-mark.js";
import type { SceneryOverView } from "./table-scenery.js";

const viewport: Rect = { x: 0, y: 0, width: 1440, height: 900 };

/** One mark, showing whatever `items` holds. */
class Mark extends LastingMark<string, true, true, { width: number; height: number }> {
  items = new Map<string, true>();
  version = 0;
  drawOver(view: SceneryOverView): void {
    this.place(view, [{ width: 120, height: 40 }], { x: 700, y: 400 });
    this.moves.drawn(this.items, this.version, false);
  }
  get spot(): Rect | null {
    return this.rect;
  }
  lose(): void {
    this.rect = null;
  }
  get startedAt(): number | null | undefined {
    return this.moves.get("a")?.startedAt;
  }
}

/** A mark on screen with one arrival waiting to play, on a scene holding only what the test puts in it. */
function waiting() {
  const children: unknown[] = [];
  const time = { now: 1000 };
  const scene = { children: { list: children }, time } as unknown as Phaser.Scene;
  const mark = new Mark(scene, false, (before) => (before === undefined ? true : null));
  const view = {
    viewport,
    taken: () => [],
    ground: () => ({ panels: [], reserved: [], scrollY: 0, sliding: false, tab: null }),
  } as unknown as SceneryOverView;
  const state = (version: number) => ({ version, resumedHistory: [] }) as unknown as SessionState;
  mark.version = 4;
  mark.observe(state(4), null);
  mark.drawOver(view);
  mark.version = 5;
  mark.items = new Map([["a", true]]);
  mark.observe(state(5), {} as GameState);
  mark.drawOver(view);
  const redraw = vi.fn();
  const tick = (ms: number): void => mark.tick(ms, () => false, redraw);
  return { mark, children, tick, redraw };
}

/** Something passing (a story bubble, a card in flight) standing over `rect`. */
const passing = (rect: Rect) => ({
  depth: 1000,
  visible: true,
  alpha: 1,
  type: "Image",
  getData: () => undefined,
  getBounds: () => rect,
});

describe("a lasting mark's burst", () => {
  it("waits while something passing stands over it, plays once it has gone, and waits again when it is back", () => {
    const { mark, children, tick, redraw } = waiting();
    const bubble = passing(mark.spot!);
    children.push(bubble);
    for (let frame = 0; frame < 100; frame++) tick(100);
    expect(mark.startedAt).toBeNull();
    expect(redraw).not.toHaveBeenCalled();

    children.length = 0;
    tick(CLEAR_MS - 1);
    expect(redraw).not.toHaveBeenCalled();
    tick(1);
    expect(mark.startedAt).toBe(1000);
    expect(redraw).toHaveBeenCalledTimes(1);

    children.push(bubble);
    tick(16);
    expect(mark.startedAt).toBeNull();
    expect(redraw).toHaveBeenCalledTimes(2);
    for (let frame = 0; frame < 100; frame++) tick(100);
    expect(mark.startedAt).toBeNull();
    expect(redraw).toHaveBeenCalledTimes(2);
  });

  it("waits while the mark has no place on the table", () => {
    const { mark, tick, redraw } = waiting();
    mark.lose();
    for (let frame = 0; frame < 100; frame++) tick(100);
    expect(mark.startedAt).toBeNull();
    expect(redraw).not.toHaveBeenCalled();
  });
});
