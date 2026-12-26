import type Phaser from "phaser";
import { describe, expect, it } from "vitest";
import type { Rect } from "../../../view/layout.js";
import { LASTING } from "../passing.js";
import { Sceneries } from "./sceneries.js";
import { drawnRects } from "./standing-ground.js";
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
    expect(all.keepClear).toEqual([rect(20), rect(40)]);
    expect(all.opening).toBe(true);
    expect([...all.hoverCards().keys()]).toEqual(["card-20", "card-40"]);
    expect(all.debug()).toEqual({ first: 20, second: 40 });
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
});
