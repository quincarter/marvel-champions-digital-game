import type Phaser from "phaser";
import { describe, expect, it } from "vitest";
import type { Rect } from "../../../view/layout.js";
import { GROUND, LASTING } from "../passing.js";
import { Sceneries } from "./sceneries.js";
import { drawnRects, passingOver } from "./standing-ground.js";
import type { SceneryOverView, TableScenery } from "./table-scenery.js";

const viewport: Rect = { x: 0, y: 0, width: 800, height: 600 };
const rect = (x: number): Rect => ({ x, y: 0, width: 10, height: 10 });

describe("a table's sceneries", () => {
  it("counts each drawn mark as taken for the next, and reports them all", () => {
    const seen: (readonly Rect[])[] = [];
    const mark = (at: number, opening: boolean): TableScenery => ({
      keepClear: rect(at),
      opening,
      drawOver: (view) => void seen.push(view.taken()),
      debug: () => at,
      hoverCards: () => new Map([[`card-${at}`, { ...rect(at), cardId: "x" as never, face: "front" as never }]]),
    });
    const all = new Sceneries([
      { name: "first", scenery: mark(20, false) },
      { name: "second", scenery: mark(40, true) },
    ]);
    all.drawOver({ taken: () => [rect(0)] } as unknown as SceneryOverView);
    expect(seen).toEqual([[rect(0)], [rect(0), rect(20)]]);
    expect(all.passingRects).toEqual([rect(20), rect(40)]);
    expect(all.opening).toBe(true);
    expect([...all.hoverCards().keys()]).toEqual(["card-20", "card-40"]);
    expect(all.debug()).toEqual({ first: 20, second: 40 });
  });
});

describe("what the story line keeps off", () => {
  it("is what passes over the table, not a mark that stays on it", () => {
    const all = new Sceneries([
      { name: "mark", scenery: { lasting: true, keepClear: rect(0) } },
      { name: "door", scenery: { keepClear: rect(20) } },
    ]);
    expect(all.passingRects).toEqual([rect(20)]);
  });
});

describe("a moment a band was drawn over", () => {
  it("gets one redraw once the table is free again, and only then", () => {
    let stalled = false;
    let redraws = 0;
    const all = new Sceneries([
      {
        name: "door",
        scenery: {
          get stalled() {
            return stalled;
          },
        },
      },
    ]);
    const frame = (busy: boolean): number => {
      all.tick(
        16,
        () => busy,
        () => redraws++,
      );
      return redraws;
    };
    expect([frame(false), frame(true)]).toEqual([0, 0]);
    stalled = true;
    expect([frame(true), frame(false), frame(false)]).toEqual([0, 1, 1]);
    stalled = false;
    expect([frame(true), frame(false)]).toEqual([1, 1]);
  });
});

describe("the writing and pictures a mark keeps off", () => {
  const object = (x: number, depth: number, data: Record<string, unknown> = {}) => ({
    type: "Image",
    visible: true,
    alpha: 1,
    depth,
    getData: (key: string) => data[key],
    getBounds: () => rect(x),
  });
  const scene = (...list: object[]) => ({ children: { list } }) as unknown as Phaser.Scene;

  it("leaves out what passes over the table, and keeps what stands there however high", () => {
    const standing = object(0, 0);
    const ghost = object(100, 900);
    const token = object(200, 900, { [LASTING]: true });
    const band = { ...object(300, 1150), type: "Container", list: [object(300, 0)] };
    expect(drawnRects(scene(standing, ghost, token, band), viewport)).toEqual([rect(0), rect(200)]);
  });

  it("takes a mat's own print for ground, and of a cropped picture only what shows", () => {
    const mat = object(0, 0, { [GROUND]: true });
    const bounds = { x: -300, y: -80, width: 600, height: 400 };
    const art = {
      ...object(0, 0),
      isCropped: true,
      frame: { realWidth: 300, realHeight: 200 },
      _crop: { x: 160, y: 50, width: 40, height: 25 },
      getBounds: () => bounds,
    };
    const large = { x: 0, y: 0, width: 1000, height: 1000 };
    expect(drawnRects(scene(mat, art), large)).toEqual([{ x: 20, y: 20, width: 80, height: 50 }]);
  });

  it("sees a bubble or a strip standing over a mark, and nothing that stands there to stay", () => {
    const mark = rect(100);
    const bubble = { ...object(0, 1000), type: "Container", list: [object(105, 0)] };
    expect(passingOver(scene(bubble), mark, viewport)).toBe(true);
    expect(passingOver(scene(object(100, 0), object(100, 900, { [LASTING]: true })), mark, viewport)).toBe(false);
    expect(passingOver(scene(object(300, 1000)), mark, viewport)).toBe(false);
  });
});
