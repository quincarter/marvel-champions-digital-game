import { afterEach, describe, expect, it } from "vitest";
import { BESIDE_RANK, type BesideItem } from "../view/beside-schemes.js";
import { formFactorFor, type LayoutOptions } from "../view/layout.js";
import { boardLayout } from "./board-layout.js";
import { currentTableLayout, DEFAULT_TABLE_LAYOUT_ID, TABLE_LAYOUTS, useTableLayout } from "./index.js";

const place: BesideItem = { goal: false, rank: BESIDE_RANK.other };
const viewportOf = (width: number, height: number) => ({ x: 0, y: 0, width, height });

const row = (environments: number, beside: number, sides: number) => ({
  minions: 4,
  attached: 0,
  environments,
  mains: 1,
  sides,
  beside: Array.from({ length: beside }, () => place),
});

const standing = currentTableLayout();
afterEach(() => useTableLayout(DEFAULT_TABLE_LAYOUT_ID, standing));

describe("environments the schemes take beside them", () => {
  it("are not counted in the villain's row when a table says which groups stay", async () => {
    for (const entry of TABLE_LAYOUTS) {
      const layout = await entry.load();
      for (const [width, height] of [
        [1920, 1080],
        [1440, 900],
        [1024, 768],
      ] as const)
        for (const minions of [2, 3, 4])
          for (const sides of [0, 1, 3]) {
            const stays = (villainRow: LayoutOptions["villainRow"]) => {
              const viewport = viewportOf(width, height);
              const options = { playerCount: 1, villainRow: villainRow! };
              const formFactor = formFactorFor(width, height);
              return layout.place({ formFactor, viewport, area: viewport, options }).cardGroups?.stays;
            };
            const at = `${entry.id} ${width}x${height}, ${minions} minions, ${sides} sides`;
            expect(stays({ ...row(1, 1, sides), minions }), at).toEqual(stays({ ...row(0, 0, sides), minions }));
          }
    }
  });

  it("leave no opened row behind once the schemes take every one of them, and keep it for the last one left", async () => {
    let checked = 0;
    for (const entry of TABLE_LAYOUTS) {
      useTableLayout(entry.id, await entry.load());
      for (const [width, height] of [
        [412, 924],
        [375, 667],
        [768, 1024],
      ] as const) {
        const opened = (environments: number, beside: number) =>
          boardLayout(viewportOf(width, height), {
            playerCount: 1,
            openGroup: { group: "environments", sideways: false },
            villainRow: row(environments, beside, 2),
          });
        if (!opened(3, 0).opened) continue;
        checked += 1;
        expect(opened(1, 1).opened, `${entry.id} ${width}x${height}`).toBeUndefined();
        // Its heading fans one card out as it does more.
        expect(opened(2, 1).opened, `${entry.id} ${width}x${height}`).toBeDefined();
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});
