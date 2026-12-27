import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { SchemePanel } from "../../view/board-model.js";
import type { Rect } from "../../view/layout.js";
import {
  LINE_MIN_WIDTH,
  looseSchemeTiles,
  placeTileLines,
  schemeTileLines,
  tileTextPlace,
  type PlacedTileLines,
} from "../../view/loose-scheme-tiles.js";
import { boardLayout } from "../board-layout.js";
import { chooseTableLayout, DEFAULT_TABLE_LAYOUT_ID } from "../index.js";

beforeEach(async () => {
  expect(await chooseTableLayout("face-off")).toBe("face-off");
});
afterEach(() => chooseTableLayout(DEFAULT_TABLE_LAYOUT_ID));

const chip = (id: string) =>
  ({
    instanceId: id,
    name: `Attachment ${id}`,
    counters: [],
    damage: 0,
    damageThreshold: null,
    exhausted: false,
  }) as unknown as SchemePanel["attachments"][number];
const CARDS = ["a1", "a2", "a3", "a4"];
const scheme = (attached: number) =>
  ({
    instanceId: "s1",
    name: "The Break-In!",
    subtitle: "Main scheme 1B · +1 per round",
    stage: "1B",
    isMain: true,
    icons: [{ icon: "hazard", count: 1 }],
    accelerationTokens: 0,
    perRound: {},
    counters: [],
    tuckedCount: 0,
    tuckedLabel: null,
    targetNote: null,
    areaNotes: [
      {
        name: "The Collection",
        caption: "The Collection · lose at 5",
        count: 4,
        limit: 5,
        urgent: true,
        instanceIds: [],
      },
    ],
    attachments: CARDS.slice(0, attached).map(chip),
  }) as unknown as SchemePanel;

/** The tiles the real layout's row of schemes gives a screen: a main scheme and two side schemes. */
const tiles = (width: number, height: number) => {
  const zone = boardLayout({ x: 0, y: 0, width, height }, { playerCount: 1 }).zones.threat!;
  return looseSchemeTiles(zone, { mains: 1, sides: 2 }).slots;
};
/** What a tile's words have: all of it, or what Large schemes' whole card at its end leaves. */
const textWidth = (tile: Rect, large: boolean) =>
  large ? tile.width - Math.min(Math.round(tile.height * 1.4), Math.round(tile.width * 0.5)) : tile.width;

const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** The placing's rules, whatever the tile. */
function holds(placed: PlacedTileLines, area: Rect, cover: Rect): void {
  const { lines, slots, more, hidden } = placed;
  const rects = [...slots, more].filter((rect): rect is Rect => rect !== null);
  // Inside the tile and above the bar, none over another.
  const within = placed.grid ? cover : area;
  for (const [at, rect] of rects.entries()) {
    expect(rect.x).toBeGreaterThanOrEqual(within.x);
    expect(rect.y).toBeGreaterThanOrEqual(within.y);
    expect(rect.x + rect.width).toBeLessThanOrEqual(within.x + within.width + 0.5);
    expect(rect.y + rect.height).toBeLessThanOrEqual(cover.y + cover.height);
    for (const other of rects.slice(at + 1)) expect(overlaps(rect, other)).toBe(false);
  }
  // Everything is shown or counted, and "+N more" is there exactly when something is counted: no "+0".
  expect(hidden).toBe(lines.reduce((sum, line, i) => sum + (slots[i] ? 0 : line.count), 0));
  expect(more !== null).toBe(hidden > 0);
  // A live card is never inside a count.
  lines.forEach((line, i) => {
    if (line.rank === 0) expect(slots[i], "a live card").not.toBeNull();
  });
  if (placed.grid) return;
  for (const [i, line] of lines.entries()) {
    const slot = slots[i];
    if (slot) expect(slot.width).toBeGreaterThanOrEqual(Math.min(line.natural, area.width, LINE_MIN_WIDTH));
  }
}

describe.each([
  [1280, 720],
  [1024, 768],
  [768, 1024],
])("a scheme tile's lines at %ix%i", (width, height) => {
  describe.each([false, true])("Large schemes: %s", (large) => {
    it.each([0, 1, 2, 3, 4])("keeps the rules with %i live attachments", (live) => {
      for (const tall of [false, true])
        for (const tile of tiles(width, height))
          for (const ability of [null, { text: "▶ Use it", usable: true }]) {
            const place = tileTextPlace(tile, textWidth(tile, large), tall);
            const lines = schemeTileLines(scheme(Math.max(live, 2)), {
              ability,
              live: new Set(CARDS.slice(0, live)) as never,
            });
            holds(placeTileLines(place.area, place.cover, lines), place.area, place.cover);
          }
    });
  });

  it("gives three and four live cards buttons of their own on the narrow side tiles", () => {
    for (const live of [3, 4])
      for (const large of [false, true])
        for (const tile of tiles(width, height).slice(1)) {
          const place = tileTextPlace(tile, textWidth(tile, large), false);
          const lines = schemeTileLines(scheme(live), { ability: null, live: new Set(CARDS.slice(0, live)) as never });
          const placed = placeTileLines(place.area, place.cover, lines);
          expect(placed.grid).toBe(true);
          const cells = lines.flatMap((line, i) => (line.rank === 0 ? [placed.slots[i]!] : []));
          expect(cells).toHaveLength(live);
          expect(new Set(cells.map((cell) => `${cell.width}x${cell.height}`)).size).toBe(1);
          for (const cell of cells) expect(cell.height).toBeGreaterThanOrEqual(18);
        }
  });
});
