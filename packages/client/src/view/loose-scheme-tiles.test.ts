import { describe, expect, it } from "vitest";
import type { SchemePanel } from "./board-model.js";
import type { Rect } from "./layout.js";
import {
  isSidewaysScan,
  looseSchemeTiles,
  MAIN_SCHEME_ART,
  MAIN_TILE_MAX_WIDTH,
  PICTURE_TILE_MIN_WIDTH,
  placeTileLines,
  SIDE_SCHEME_ART,
  SIDE_TILE_MIN_WIDTH,
  schemeTileLines,
  tileTextPlace,
  TILE_ROW_GAP,
  windowCrop,
} from "./loose-scheme-tiles.js";

const zone = { x: 300, y: 60, width: 784, height: 104 };

describe("looseSchemeTiles", () => {
  it("centers a lone main scheme, no wider than it looks good", () => {
    const { slots, scrolls } = looseSchemeTiles(zone, { mains: 1, sides: 0 });
    expect(scrolls).toBe(false);
    expect(slots[0]!.width).toBeLessThanOrEqual(MAIN_TILE_MAX_WIDTH);
    expect(slots[0]!.width).toBeGreaterThan(400);
    expect(slots[0]!.height).toBe(104);
    expect(slots[0]!.x + slots[0]!.width / 2).toBeCloseTo(zone.x + zone.width / 2, 0);
  });

  it("stands the schemes side by side inside the row, the main one first and wider", () => {
    const { slots, scrolls } = looseSchemeTiles(zone, { mains: 1, sides: 2 });
    expect(scrolls).toBe(false);
    expect(slots[0]!.width).toBeGreaterThan(slots[1]!.width);
    expect(slots[1]!.x).toBe(slots[0]!.x + slots[0]!.width + TILE_ROW_GAP);
    expect(slots[2]!.x + slots[2]!.width).toBeLessThanOrEqual(zone.x + zone.width);
  });

  it.each([
    [1, 6],
    [3, 0],
    [3, 3],
  ])("narrows to tiles of their pictures before a scheme goes out of view: %i main, %i side", (mains, sides) => {
    for (const scale of [1, 1.4]) {
      const { slots, scrolls } = looseSchemeTiles(zone, { mains, sides, scale });
      expect(scrolls).toBe(false);
      const last = slots.at(-1)!;
      expect(last.x + last.width).toBeLessThanOrEqual(zone.x + zone.width);
      for (const slot of slots) expect(slot.width).toBeGreaterThanOrEqual(PICTURE_TILE_MIN_WIDTH);
    }
  });

  it("scrolls rather than narrowing a tile past readable", () => {
    const { slots, scrolls } = looseSchemeTiles(zone, { mains: 1, sides: 12 });
    expect(scrolls).toBe(true);
    expect(slots[0]!.x).toBe(zone.x);
    for (const slot of slots) expect(slot.width).toBeGreaterThanOrEqual(SIDE_TILE_MIN_WIDTH);
  });
});

describe("windowCrop", () => {
  const scan = { width: 900, height: 630 };
  const tile = { x: 0, y: 0, width: 450, height: 104 };

  it("cuts inside the art window and fills the tile", () => {
    for (const window of [MAIN_SCHEME_ART, SIDE_SCHEME_ART]) {
      const { crop, scale } = windowCrop(scan, window, tile);
      expect(crop.x).toBeGreaterThanOrEqual(window.x * scan.width - 0.01);
      expect(crop.x + crop.width).toBeLessThanOrEqual((window.x + window.width) * scan.width + 0.01);
      expect(crop.y).toBeGreaterThanOrEqual(window.y * scan.height - 0.01);
      expect(crop.y + crop.height).toBeLessThanOrEqual((window.y + window.height) * scan.height + 0.01);
      expect(crop.width * scale).toBeCloseTo(tile.width);
      expect(crop.height * scale).toBeCloseTo(tile.height);
    }
  });

  it("keeps a main scheme's cut right of its text and a side scheme's left of it", () => {
    expect(windowCrop(scan, MAIN_SCHEME_ART, tile).crop.x).toBeGreaterThan(scan.width / 2);
    const side = windowCrop(scan, SIDE_SCHEME_ART, tile).crop;
    expect(side.x + side.width).toBeLessThan(scan.width / 2);
  });

  it("takes only a sideways scan as the printed template", () => {
    expect(isSidewaysScan(900, 630)).toBe(true);
    expect(isSidewaysScan(630, 900)).toBe(false);
  });
});

const chip = (id: string) =>
  ({
    instanceId: id,
    name: `Attachment ${id}`,
    counters: [],
    damage: 0,
    damageThreshold: null,
    exhausted: false,
  }) as unknown as SchemePanel["attachments"][number];
const scheme = {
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
  attachments: [chip("a1"), chip("a2")],
} as unknown as SchemePanel;

describe("placeTileLines", () => {
  // A 275x96 main tile.
  const place = tileTextPlace({ x: 0, y: 0, width: 275, height: 96 }, 275, false);
  const ability = { text: "▶ Use it", usable: true };

  it.each([false, true])("shows the ability and the urgent note together (tall bar: %s)", (tall) => {
    const at = tileTextPlace({ x: 0, y: 0, width: 275, height: 96 }, 275, tall);
    const lines = schemeTileLines({ ...scheme, icons: [], attachments: [] }, { ability, live: new Set() });
    const placed = placeTileLines(at.area, at.cover, lines);
    lines.forEach((line, i) => {
      if (line.kind === "note" || (line.kind === "text" && line.tone === "ability"))
        expect(placed.slots[i]).not.toBeNull();
    });
  });

  it("says the stage in full only when every line then has a slot", () => {
    const bare = { ...scheme, icons: [], areaNotes: [], attachments: [] };
    const roomy = placeTileLines(place.area, place.cover, schemeTileLines(bare, { ability: null, live: new Set() }));
    expect(roomy.lines[0]).toMatchObject({ text: "Main scheme 1B · +1 per round" });
    const crowded = placeTileLines(place.area, place.cover, schemeTileLines(scheme, { ability, live: new Set() }));
    expect(crowded.hidden).toBeGreaterThan(0);
    expect(crowded.lines[0]).toMatchObject({ text: "1B · +1 per round · Hazard +1 card" });
  });

  it("counts nothing when every line has a slot", () => {
    for (const attachment of ["Followed", "Under Surveillance", "Held"])
      for (let width = 100; width <= 460; width += 3) {
        const one = { ...scheme, areaNotes: [], attachments: [{ ...chip("a1"), name: attachment }] } as SchemePanel;
        const at = tileTextPlace({ x: 0, y: 0, width, height: 96 }, width, false);
        const placed = placeTileLines(at.area, at.cover, schemeTileLines(one, { ability: null, live: new Set() }));
        expect(placed.more !== null, `${attachment} at ${width}`).toBe(placed.slots.includes(null));
      }
  });

  it("never hides a higher rank behind a lower one that was given its room", () => {
    const lines = schemeTileLines(scheme, { ability, live: new Set() });
    for (let width = 100; width <= 460; width += 7) {
      const at = tileTextPlace({ x: 0, y: 0, width, height: 96 }, width, false);
      const placed = placeTileLines(at.area, at.cover, lines);
      // Without the lines below a hidden one ("+N more" still there for them), it is still hidden: they took nothing.
      const rest = { ...lines[0]!, rank: 99, height: () => 999 };
      placed.lines.forEach((_line, i) => {
        if (placed.slots[i]) return;
        const above = lines.filter((other) => other.rank <= lines[i]!.rank);
        const alone = placeTileLines(at.area, at.cover, [...above, rest]);
        expect(alone.slots[above.indexOf(lines[i]!)], `width ${width}`).toBeNull();
      });
    }
  });
});

describe("cards the player can press now", () => {
  const cards = ["a1", "a2", "a3", "a4", "a5"];
  const crowded = { ...scheme, attachments: cards.map(chip) } as SchemePanel;
  const overlap = (a: Rect, b: Rect): boolean =>
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

  it("each have a place of their own at any width, and only what is left is counted", () => {
    let grids = 0;
    for (const count of [1, 3, 5])
      for (let width = 160; width <= 460; width += 20) {
        const at = tileTextPlace({ x: 0, y: 0, width, height: 96 }, width, false);
        const live = new Set(cards.slice(0, count)) as never;
        const placed = placeTileLines(at.area, at.cover, schemeTileLines(crowded, { ability: null, live }));
        const where = `${count} at ${width}`;
        placed.lines.forEach((line, index) => {
          if (line.rank === 0) expect(placed.slots[index], where).not.toBeNull();
        });
        const spots = [...placed.slots, placed.more].filter((slot) => slot !== null);
        const bounds = placed.grid ? at.cover : at.area;
        spots.forEach((spot, index) => {
          expect(spot.x + spot.width, where).toBeLessThanOrEqual(bounds.x + bounds.width);
          expect(spot.y + spot.height, where).toBeLessThanOrEqual(bounds.y + bounds.height);
          for (const other of spots.slice(index + 1)) expect(overlap(spot, other), where).toBe(false);
        });
        expect(placed.more !== null, where).toBe(placed.slots.includes(null));
        if (placed.grid) grids += 1;
      }
    expect(grids).toBeGreaterThan(0);
  });
});

describe("schemeTileLines", () => {
  it("joins the stage, the per-round figure and the icons into one strip", () => {
    const lines = schemeTileLines(scheme, { ability: null, live: new Set() });
    expect(lines[0]).toMatchObject({ kind: "text", text: "1B · +1 per round · Hazard +1 card" });
    expect(lines.filter((line) => line.kind === "attachments")).toHaveLength(1);
  });

  it("gives an attachment that can be pressed now its own strip", () => {
    const lines = schemeTileLines(scheme, { ability: null, live: new Set(["a2"]) as never });
    const attached = lines.filter((line) => line.kind === "attachments");
    expect(attached.map((line) => [line.rank, line.count])).toEqual([
      [0, 1],
      [3, 1],
    ]);
  });
});
