import { describe, expect, it } from "vitest";
import type { EnvironmentPanel } from "./board-model.js";
import { rectsOverlap } from "./layout.js";
import type { CardMark } from "./loose-marks.js";
import { placeStripParts, stripFramed, stripPlates, type StripPlate } from "./place-strip.js";

const env = (over: Partial<EnvironmentPanel> = {}): EnvironmentPanel =>
  ({ subtitle: "Environment", counters: [], ...over }) as EnvironmentPanel;
const mark = (kind: CardMark["kind"], words: string): CardMark => ({ kind, words, tone: "good" });

const PLATES: readonly StripPlate[] = [
  { words: "VILLAIN HERE", tone: "danger" },
  { words: "YOU ARE HERE", tone: "good" },
  { words: "3 evasion", tone: "ability" },
];

describe("what a place strip says", () => {
  it("says the table's marks and then each count with what it counts", () => {
    const plates = stripPlates(
      env({
        counters: [
          { name: "evasion", count: 3 },
          { name: "synergy", count: 0, limit: 1 },
        ],
      }),
      [mark("current", "IN PLAY")],
    );
    expect(plates.map((plate) => plate.words)).toEqual(["IN PLAY", "3 evasion", "0/1 synergy"]);
  });

  it("frames the one you can use, stand in or that is in play, not where only the villain is", () => {
    expect(stripFramed(true, [])).toBe(true);
    expect(stripFramed(false, [mark("yourSpot", "YOU ARE HERE")])).toBe(true);
    expect(stripFramed(false, [mark("current", "IN PLAY")])).toBe(true);
    expect(stripFramed(false, [mark("villainSpot", "VILLAIN HERE")])).toBe(false);
  });

  it("keeps the name, the ability and every plate apart inside the strip, at every size it can have", () => {
    for (const width of [80, 120, 200, 340])
      for (const height of [40, 46, 54, 84, 104, 190])
        for (let count = 0; count <= PLATES.length; count += 1)
          for (const ability of [null, "▶ spend up to 2 resources"]) {
            const rect = { x: 10, y: 20, width, height };
            const placed = placeStripParts(rect, PLATES.slice(0, count), ability, "Nebula's Ship".length);
            const parts = [
              placed.name.rect,
              ...(placed.ability ? [placed.ability] : []),
              ...placed.plates.map((plate) => plate.rect),
            ];
            const at = `${width}x${height}, ${count} plates, ${ability}`;
            parts.forEach((part, index) => {
              expect(part.x, at).toBeGreaterThanOrEqual(rect.x);
              expect(part.x + part.width, at).toBeLessThanOrEqual(rect.x + rect.width);
              expect(part.y, at).toBeGreaterThanOrEqual(rect.y);
              expect(part.y + part.height, at).toBeLessThanOrEqual(rect.y + rect.height);
              for (const other of parts.slice(index + 1)) expect(rectsOverlap(part, other), at).toBe(false);
            });
            // Nothing said is left out: what has no row of its own is on the last plate.
            const said = placed.plates.map((plate) => plate.words).join(" · ");
            for (const plate of PLATES.slice(0, count)) expect(said, at).toContain(plate.words);
          }
  });
});
