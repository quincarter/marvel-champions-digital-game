import { describe, expect, it } from "vitest";
import { closedPlayLie, sortPlace } from "./card-group.js";
import type { Rect } from "./layout.js";
import { deckTilePlaces, deckTilesInColumn } from "./own-deck-tile.js";

const HEADING = 18;
const places = [
  { group: "ally", rect: { x: 0, y: 0, width: 190, height: 120 } },
  { group: "upgrade", rect: { x: 0, y: 126, width: 190, height: 80 } },
] as const;
const ORDER = ["upgrade", "ally"] as const;

describe("a second deck's tile among your cards", () => {
  it("lies at the head of a group's row and takes no height from any group", () => {
    const laid = deckTilePlaces(places, ORDER, [{ hasDiscard: false }], HEADING)!;
    const [ally, upgrade] = laid.places;
    expect(ally).toEqual(places[0]);
    expect(upgrade!.rect).toMatchObject({ y: 126, height: 80 });
    const tile = laid.tiles[0]!;
    expect(tile.y + tile.height).toBe(126 + 80);
    expect(upgrade!.rect.x).toBeGreaterThanOrEqual(tile.x + tile.width);
    expect(upgrade!.rect.x + upgrade!.rect.width).toBe(190);
  });

  it("leaves room for Sort at the end of the first group's heading, which starts after the tile", () => {
    const laid = deckTilePlaces(places, ["ally"], [{ hasDiscard: false }], HEADING)!;
    expect(laid.places[0]!.rect.width).toBeLessThan(190);
    const sort = sortPlace(places, laid.places)!;
    expect(sort.chip.x + sort.chip.width).toBe(190);
    expect(sort.heading.x).toBe(laid.places[0]!.rect.x);
    expect(sort.heading.x + sort.heading.width).toBeLessThan(sort.chip.x);
    expect(sort.heading.width).toBeGreaterThan(50);
  });

  it("gives a deck with a discard two piles, and every deck its own tile", () => {
    const wide = places.map(({ group, rect }) => ({ group, rect: { ...rect, width: 260 } }));
    const laid = deckTilePlaces(wide, ORDER, [{ hasDiscard: true }, { hasDiscard: false }], HEADING)!;
    const [two, one] = laid.tiles;
    expect(two!.width).toBeGreaterThan(one!.width * 2);
    expect(one!.x).toBeGreaterThanOrEqual(two!.x + two!.width);
    expect(laid.places[1]!.rect.width).toBeGreaterThanOrEqual(90);
  });

  it("goes to the next group where one is too low, and nowhere where all are", () => {
    const low = [places[0], { group: "upgrade", rect: { x: 0, y: 126, width: 190, height: 40 } }] as const;
    const laid = deckTilePlaces(low, ORDER, [{ hasDiscard: false }], HEADING)!;
    expect(laid.places[0]!.rect.x).toBeGreaterThan(0);
    expect(deckTilePlaces([low[1]], ORDER, [{ hasDiscard: false }], HEADING)).toBeNull();
  });

  it("leaves the heading its name, folds no card that lay open, and shares no group's part of a row", () => {
    const seen = { rows: 0, sorted: 0, refused: 0 };
    const open = (mode: string): boolean => mode === "whole" || mode === "tiles";
    // The hero's column on upright phones and tablets, on a phone held sideways, and with a group open.
    for (const [width, height] of [
      [420, 380],
      [370, 300],
      [366, 282],
      [194, 343],
      [194, 315],
      [176, 198],
      [343, 92],
    ] as const)
      for (const hasDiscard of [false, true])
        for (let ally = 0; ally <= 4; ally++)
          for (let upgrade = 0; upgrade <= 7; upgrade++)
            for (let support = 0; support <= 3; support++) {
              const counts = { ally, upgrade, support };
              const groups = (["ally", "upgrade", "support"] as const)
                .filter((group) => counts[group] > 0)
                .map((group) => ({ group, count: counts[group] }));
              if (groups.length === 0) continue;
              const column = { x: 0, y: 0, width, height };
              const order = ["support", "upgrade", "ally"] as const;
              const laid = deckTilesInColumn(column, groups, "ally", order, [{ hasDiscard }], HEADING);
              if (!laid) {
                seen.refused += 1;
                continue;
              }
              seen.rows += 1;
              const at = laid.places.findIndex((place, index) => place.rect.x !== laid.whole.places[index]!.rect.x);
              const [host, before] = [laid.places[at]!, laid.whole.places[at]!];
              expect(before.rect.width).toBe(width);
              expect(host.rect.width).toBeGreaterThanOrEqual(72);
              const lie = ({ rect }: { rect: Rect }) =>
                closedPlayLie({ rect }, counts[host.group], host.group === "ally").mode;
              if (open(lie(before))) expect(open(lie(host))).toBe(true);
              if (lie(before) !== "small") expect(lie(host)).not.toBe("small");
              const sort = sortPlace(laid.whole.places, laid.places);
              if (sort?.group === host.group) {
                seen.sorted += 1;
                expect(sort.heading.width).toBeGreaterThanOrEqual(72);
              }
            }
    expect(seen.rows).toBeGreaterThan(100);
    expect(seen.sorted).toBeGreaterThan(0);
    expect(seen.refused).toBeGreaterThan(0);
  });

  it("keeps a place of its own where two upgrades would fold for it on a phone", () => {
    const column = { x: 0, y: 0, width: 194, height: 343 };
    const two = [{ group: "upgrade", count: 2 }] as const;
    expect(deckTilesInColumn(column, two, "ally" as string, ["upgrade"], [{ hasDiscard: true }], HEADING)).toBeNull();
  });
});
