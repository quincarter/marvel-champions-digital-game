import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { SchemePanel } from "../../view/board-model.js";
import {
  looseSchemeTiles,
  placeTileLines,
  schemeTileLines,
  tileTextPlace,
  type SchemeTileLine,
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

/** The tiles the real layout's row of schemes gives a screen: a lone main scheme, or with two side schemes. */
const tiles = (width: number, height: number, sides: number) => {
  const zone = boardLayout({ x: 0, y: 0, width, height }, { playerCount: 1 }).zones.threat!;
  return looseSchemeTiles(zone, { mains: 1, sides }).slots;
};

/** How many things the lines with a slot stand for. */
const shownCount = (lines: readonly SchemeTileLine[], slots: readonly unknown[]) =>
  lines.reduce((sum, line, i) => sum + (slots[i] ? line.count : 0), 0);

describe.each([
  [1280, 720],
  [1024, 768],
])("a scheme tile's lines at %ix%i", (width, height) => {
  it.each([false, true])("shows or counts everything (tall Threat bar: %s)", (tall) => {
    for (const tile of tiles(width, height, 2)) {
      const place = tileTextPlace(tile, tile.width, tall);
      const lines = schemeTileLines(scheme, { ability: { text: "▶ Use it", usable: true }, live: new Set() });
      // The hazard icon (in the joined strip), the urgent note, both attachments and the ability.
      expect(lines.map((line) => [line.kind, line.count])).toEqual([
        ["text", 1],
        ["note", 1],
        ["attachments", 2],
        ["text", 1],
      ]);
      const placed = placeTileLines(place.area, lines, place.reach);
      expect(shownCount(lines, placed.slots) + placed.hidden).toBe(5);
      expect(placed.more !== null).toBe(placed.hidden > 0);
      expect(placed.slots[3], "the ability line").not.toBeNull();
      const bottom = place.area.y + place.area.height;
      for (const slot of [...placed.slots, placed.more])
        if (slot) expect(slot.y + slot.height).toBeLessThanOrEqual(bottom);
    }
  });

  it("shows the urgent note on a lone main scheme", () => {
    const [tile] = tiles(width, height, 0);
    const place = tileTextPlace(tile!, tile!.width, false);
    const lines = schemeTileLines(scheme, { ability: null, live: new Set() });
    expect(placeTileLines(place.area, lines, place.reach).slots[1]).not.toBeNull();
  });

  it("keeps every live attachment pressable", () => {
    for (const tile of tiles(width, height, 2)) {
      const place = tileTextPlace(tile, tile.width, false);
      const lines = schemeTileLines(scheme, { ability: null, live: new Set(["a1", "a2"]) as never });
      const placed = placeTileLines(place.area, lines, place.reach);
      lines.forEach((line, i) => {
        if (line.kind === "attachments") expect(placed.slots[i]).not.toBeNull();
      });
    }
  });
});
