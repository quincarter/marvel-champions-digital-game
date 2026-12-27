import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { rectsOverlap, SCROLLING_ZONES, type LayoutOptions, type Rect } from "../../view/layout.js";
import { boardLayout } from "../board-layout.js";
import { chooseTableLayout, DEFAULT_TABLE_LAYOUT_ID } from "../index.js";
import { isPlayed, LAYOUT_CASES } from "../layout-cases.js";

const screen = (width: number, height: number): Rect => ({ x: 0, y: 0, width, height });
const SCREENS = {
  desktop: screen(1440, 900),
  "small laptop": screen(1280, 720),
  "wide desktop": screen(2560, 1440),
  "sideways tablet": screen(1180, 820),
  "small sideways tablet": screen(1024, 768),
  "upright tablet": screen(820, 1180),
  "small upright tablet": screen(768, 1024),
};

beforeEach(async () => {
  expect(await chooseTableLayout("face-off")).toBe("face-off");
});
afterEach(() => chooseTableLayout(DEFAULT_TABLE_LAYOUT_ID));

const inside = (inner: Rect, outer: Rect): boolean =>
  inner.x >= outer.x - 1 &&
  inner.y >= outer.y - 1 &&
  inner.x + inner.width <= outer.x + outer.width + 1 &&
  inner.y + inner.height <= outer.y + outer.height + 1;

describe.each(Object.entries(SCREENS))("on a %s", (_screen, viewport) => {
  it.each(Object.entries(LAYOUT_CASES))("gives everything room of its own: %s", (_name, options: LayoutOptions) => {
    const layout = boardLayout(viewport, options);
    if (!isPlayed(layout.formFactor, options)) return;
    const { zones, sides, basics } = layout;
    const { me: _side, ...rest } = zones;
    const parts: [string, Rect][] = [
      ...Object.entries(rest).flatMap(([name, rect]): [string, Rect][] =>
        rect && rect.height > 0 ? [[name, rect]] : [],
      ),
      ["hero numbers", sides!.hero.info],
      ["villain numbers", sides!.villain.info],
      ...(basics ? [["basic powers", basics] as [string, Rect]] : []),
    ];
    for (const [name, rect] of parts) {
      expect(inside(rect, viewport), `${name} is on the screen`).toBe(true);
      expect(Math.min(rect.width, rect.height), `${name} has a size`).toBeGreaterThan(40);
    }
    for (const [i, [a, first]] of parts.entries())
      for (const [b, second] of parts.slice(i + 1))
        expect(rectsOverlap(first, second), `${a} is clear of ${b}`).toBe(false);
    expect(inside(sides!.hero.info, sides!.hero.rect)).toBe(true);
    expect(inside(sides!.villain.info, sides!.villain.rect)).toBe(true);
    expect(sides!.hero.rect).toEqual(zones.me);
  });

  it("shows every zone at once, with your hero left of the villain", () => {
    const layout = boardLayout(viewport, { playerCount: 2 });
    expect(layout.tabbed).toBe(false);
    for (const name of SCROLLING_ZONES) expect(layout.zones[name], name).not.toBeNull();
    expect(layout.sides!.hero.info.x).toBeLessThan(layout.sides!.villain.info.x);
  });

  it("keeps the table still at larger cards, whose rows scroll instead", () => {
    expect(boardLayout(viewport, { playerCount: 1, cardScale: 1.5 }).maxScroll).toBe(0);
  });
});

it.each([
  ["upright", screen(375, 667)],
  ["sideways", screen(860, 360)],
])("leaves a phone held %s the table it had", async (_way, viewport) => {
  const options: LayoutOptions = { playerCount: 2, activeTab: "enemies" };
  const here = boardLayout(viewport, options);
  await chooseTableLayout(DEFAULT_TABLE_LAYOUT_ID);
  expect(here).toEqual(boardLayout(viewport, options));
});
