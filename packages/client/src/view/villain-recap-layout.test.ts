import { describe, expect, test } from "vitest";
import type { FormFactor, Rect } from "./layout.js";
import { formFactorFor, rectsOverlap } from "./layout.js";
import {
  RECAP_ENTRY_PAD,
  recapNamePlacement,
  villainDockedRecapLayout,
  recapMarginFor,
  villainRecapLayout,
  type VillainRecapLayout,
} from "./villain-recap-layout.js";

const VIEWPORTS = [
  { name: "phone 390x844", width: 390, height: 844 },
  { name: "tablet portrait 768x1024", width: 768, height: 1024 },
  { name: "tablet landscape 1024x768", width: 1024, height: 768 },
  { name: "desktop 1280x720", width: 1280, height: 720 },
  { name: "desktop 1440x900", width: 1440, height: 900 },
];

function leafRects(layout: VillainRecapLayout): readonly Rect[] {
  return [layout.title, layout.hide, layout.fullLog, ...layout.tiles, ...layout.regions, layout.toggle, layout.cta];
}

describe("villainRecapLayout", () => {
  for (const { name, width, height } of VIEWPORTS) {
    const formFactor: FormFactor = formFactorFor(width, height);
    const bounds: Rect = { x: 0, y: 0, width, height };
    for (const tileCount of [3, 5, 8, 11]) {
      describe(`${name}, ${tileCount} tiles`, () => {
        const layout = villainRecapLayout(bounds, formFactor, tileCount);

        test("nothing overlaps", () => {
          const rects = leafRects(layout).filter((r) => r.width > 0 && r.height > 0);
          for (let i = 0; i < rects.length; i++) {
            for (let j = i + 1; j < rects.length; j++) {
              expect(rectsOverlap(rects[i]!, rects[j]!), `rect ${i} overlaps rect ${j}`).toBe(false);
            }
          }
        });

        test("everything is on screen", () => {
          for (const rect of [...leafRects(layout), layout.hint, layout.subtitle]) {
            expect(rect.x).toBeGreaterThanOrEqual(0);
            expect(rect.y).toBeGreaterThanOrEqual(0);
            expect(rect.x + rect.width).toBeLessThanOrEqual(width + 0.001);
            expect(rect.y + rect.height).toBeLessThanOrEqual(height + 0.001);
            expect(rect.width).toBeGreaterThanOrEqual(0);
            expect(rect.height).toBeGreaterThanOrEqual(0);
          }
        });

        test("the call to action is at the foot and big enough to press", () => {
          expect(layout.cta.height).toBeGreaterThanOrEqual(44);
          expect(layout.cta.y + layout.cta.height).toBeGreaterThan(height - 60);
          expect(layout.cta.y + layout.cta.height).toBeLessThanOrEqual(layout.panel.y + layout.panel.height);
        });

        test("every step has a region and every region has room", () => {
          expect(layout.stepRegion).toHaveLength(5);
          for (const index of layout.stepRegion) expect(layout.regions[index]).toBeDefined();
          for (const region of layout.regions) {
            expect(region.height).toBeGreaterThan(150);
            expect(region.width).toBeGreaterThan(150);
          }
        });

        test("one tile per change", () => {
          expect(layout.tiles).toHaveLength(tileCount);
        });
      });
    }
  }
});

describe("villainDockedRecapLayout", () => {
  const PANELS: readonly { name: string; kind: "rail" | "band"; panel: Rect }[] = [
    { name: "rail 676 (1280x720)", kind: "rail", panel: { x: 596, y: 64, width: 676, height: 600 } },
    { name: "rail 600", kind: "rail", panel: { x: 680, y: 64, width: 600, height: 736 } },
    { name: "rail 760", kind: "rail", panel: { x: 680, y: 64, width: 760, height: 836 } },
    { name: "rail 1100", kind: "rail", panel: { x: 1460, y: 64, width: 1100, height: 1376 } },
    { name: "band tall 1024x768", kind: "band", panel: { x: 8, y: 64, width: 1008, height: 470 } },
  ];
  for (const { name, kind, panel } of PANELS) {
    for (const tileCount of [3, 4, 5, 6, 9, 11]) {
      describe(`${name}, ${tileCount} tiles`, () => {
        const layout = villainDockedRecapLayout(panel, kind, tileCount);
        const inside = (r: Rect): boolean =>
          r.x >= panel.x - 0.5 &&
          r.y >= panel.y - 0.5 &&
          r.x + r.width <= panel.x + panel.width + 0.5 &&
          r.y + r.height <= panel.y + panel.height + 0.5;

        test("nothing overlaps and everything is inside the panel", () => {
          const rects = [
            layout.title,
            layout.hide,
            layout.fullLog,
            ...layout.tiles,
            ...layout.regions,
            layout.toggle,
            layout.cta,
          ];
          for (const r of rects) expect(inside(r)).toBe(true);
          const live = rects.filter((r) => r.width > 0 && r.height > 0);
          for (let i = 0; i < live.length; i++) {
            for (let j = i + 1; j < live.length; j++) {
              expect(rectsOverlap(live[i]!, live[j]!), `rect ${i} overlaps rect ${j}`).toBe(false);
            }
          }
        });

        test("every tile keeps the width of a name and its figures", () => {
          for (const tile of layout.tiles) expect(tile.width).toBeGreaterThanOrEqual(110);
          for (const region of layout.regions) expect(region.height).toBeGreaterThanOrEqual(70);
        });

        test("steps 1, 3 and 5 stack left and step 2 sits right of them; step 4 is across the bottom (rail) or last (band)", () => {
          expect(layout.stepRegion).toEqual([0, 1, 0, 2, 0]);
          const [left, middle, last] = layout.regions as [Rect, Rect, Rect];
          expect(left.x).toBeLessThan(middle.x);
          if (kind === "rail") {
            expect(last.y).toBeGreaterThanOrEqual(left.y + left.height);
            expect(last.width).toBeGreaterThan(left.width + middle.width);
          } else {
            expect(last.x).toBeGreaterThan(middle.x);
            expect(last.height).toBe(left.height);
          }
        });

        test("controls are at least 44 tall", () => {
          for (const r of [layout.hide, layout.fullLog, layout.toggle, layout.cta]) {
            expect(r.height).toBeGreaterThanOrEqual(44);
          }
        });
      });
    }
  }
});

describe("recapNamePlacement", () => {
  test("keeps the name beside a short chip and drops it under a chip that would squeeze it", () => {
    expect(recapNamePlacement(60, 120, 260)).toBe("inline");
    // "SPIDER-MAN (PETER PARKER)" and "Weapons Runner · minion" in a 220 wide entry.
    expect(recapNamePlacement(150, 150, 220)).toBe("below");
  });

  test("every entry keeps at least 12px inside its edge", () => {
    expect(RECAP_ENTRY_PAD).toBeGreaterThanOrEqual(12);
  });
});

describe("the tablet rail with many tiles (four heroes, more schemes, allies)", () => {
  for (const height of [700, 768]) {
    for (const tileCount of [6, 8, 9, 10]) {
      test(`${tileCount} tiles at 1024x${height} keep room for a label over figures, above the toggle`, () => {
        const layout = villainRecapLayout({ x: 0, y: 0, width: 1024, height }, "tabletLandscape", tileCount);
        for (const tile of layout.tiles) {
          expect(tile.height).toBeGreaterThanOrEqual(44);
          expect(tile.y + tile.height).toBeLessThanOrEqual(layout.toggle.y);
        }
        layout.tiles.forEach((tile, i) => {
          for (const other of layout.tiles.slice(i + 1)) expect(rectsOverlap(tile, other)).toBe(false);
        });
      });
    }
  }
});

describe("a phone's docked recap with many tiles (three heroes and hurt allies)", () => {
  // The docked tab at 375x667: 373px of panel between the top bar and the hand, inflated by the layout's own margin.
  const margin = recapMarginFor("phone");
  const docked = { x: -margin, y: 64 - margin, width: 375 + margin * 2, height: 373 + margin * 2 };
  for (const tileCount of [2, 3]) {
    test(`${tileCount} tiles stay put over the steps`, () => {
      const layout = villainRecapLayout(docked, "phone", tileCount);
      expect(layout.tilesScroll).toBeUndefined();
      expect(layout.regions[0]!.height).toBeGreaterThanOrEqual(110);
    });
  }
  for (const tileCount of [4, 5, 7, 9, 12]) {
    test(`${tileCount} tiles scroll with the steps instead of squeezing them out`, () => {
      const layout = villainRecapLayout(docked, "phone", tileCount);
      const region = layout.regions[0]!;
      expect(layout.tilesScroll).toBe(true);
      expect(layout.tiles[0]!.y).toBe(region.y);
      expect(region.height).toBeGreaterThanOrEqual(150);
      expect(region.y + region.height).toBeLessThanOrEqual(layout.toggle.y);
    });
  }
});

describe("a phone held sideways (860x360)", () => {
  for (const tileCount of [4, 6, 9, 11]) {
    test(`${tileCount} tiles keep their width and leave the steps room to scroll`, () => {
      const layout = villainRecapLayout({ x: 0, y: 0, width: 860, height: 360 }, formFactorFor(860, 360), tileCount);
      for (const tile of layout.tiles) expect(tile.width).toBeGreaterThanOrEqual(110);
      expect(layout.regions[0]!.height).toBeGreaterThanOrEqual(110);
      expect(layout.regions[0]!.y + layout.regions[0]!.height).toBeLessThanOrEqual(layout.toggle.y);
    });
  }
});

describe("Watch again", () => {
  const docks: readonly (readonly [string, Rect, "rail" | "band"])[] = [
    ["a rail 440 wide", { x: 1000, y: 0, width: 440, height: 900 }, "rail"],
    ["a rail 720 wide", { x: 720, y: 0, width: 720, height: 900 }, "rail"],
    ["a rail 1100 wide", { x: 800, y: 0, width: 1100, height: 1000 }, "rail"],
    ["a band", { x: 0, y: 380, width: 1024, height: 380 }, "band"],
  ];
  const cases: readonly (readonly [string, (again: boolean) => VillainRecapLayout])[] = [
    ...docks.map(
      ([name, panel, kind]) => [name, (again: boolean) => villainDockedRecapLayout(panel, kind, 5, again)] as const,
    ),
    ...[
      ...VIEWPORTS,
      { name: "iPhone SE", width: 375, height: 667 },
      { name: "Pixel sideways", width: 860, height: 360 },
    ].map(
      ({ name, width, height }) =>
        [
          name,
          (again: boolean) => villainRecapLayout({ x: 0, y: 0, width, height }, formFactorFor(width, height), 5, again),
        ] as const,
    ),
  ];

  test.each(cases)("%s: beside or above the red button, big enough to press, and over nothing", (_name, layoutOf) => {
    const layout = layoutOf(true);
    const again = layout.again!;
    expect(again.height).toBeGreaterThanOrEqual(44);
    expect(again.width).toBeGreaterThanOrEqual(110);
    expect(layout.cta.width).toBeGreaterThanOrEqual(200);
    const { panel } = layout;
    expect(again.x).toBeGreaterThanOrEqual(panel.x);
    expect(again.y + again.height).toBeLessThanOrEqual(panel.y + panel.height);
    for (const other of [...leafRects(layout), layout.hint])
      if (other.width > 0 && other.height > 0) expect(rectsOverlap(again, other)).toBe(false);
    expect(rectsOverlap(layout.toggle, layout.cta)).toBe(false);
    for (const region of layout.regions) expect(rectsOverlap(region, layout.toggle)).toBe(false);
  });

  test.each(cases)("%s: takes no room where it is not offered", (_name, layoutOf) => {
    expect(layoutOf(false).again).toBeUndefined();
  });

  test.each([5, 8, 11])("a narrow, short rail leaves the steps room to read under %i tiles", (tileCount) => {
    const layout = villainDockedRecapLayout({ x: 840, y: 60, width: 440, height: 660 }, "rail", tileCount, true);
    if (layout.tilesScroll) expect(layout.regions).toHaveLength(1);
    for (const region of layout.regions) {
      expect(region.height).toBeGreaterThanOrEqual(100);
      expect(rectsOverlap(region, layout.toggle)).toBe(false);
    }
  });
});
