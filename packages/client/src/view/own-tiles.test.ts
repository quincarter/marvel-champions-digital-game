import { describe, expect, it } from "vitest";
import { closedPlayLie } from "./card-group.js";
import { rectsOverlap, type Rect } from "./layout.js";
import { ownTiles, type OwnTilesInput } from "./own-tiles.js";

type Kind = "ally" | "support" | "upgrade";
const HOSTS: readonly Kind[] = ["support", "upgrade", "ally"];
const HEADING = 18;

/** Beside the hero and under him, as on a mat; and one column, as beside a hero who is a side of the table. */
const MAT = { allies: { x: 134, y: 460, width: 270, height: 160 }, rest: { x: 12, y: 626, width: 332, height: 124 } };
const COLUMN: Rect = { x: 200, y: 460, width: 204, height: 290 };

const input = (more: Partial<OwnTilesInput<Kind>>): OwnTilesInput<Kind> => ({
  ...{ ...MAT, apart: false, ally: "ally", hosts: HOSTS, heading: HEADING, column: false, tiles: 3, folded: 1 },
  groups: [
    { group: "ally", count: 3 },
    { group: "upgrade", count: 4 },
  ],
  ...more,
});

const inside = (at: Rect, area: Rect): boolean =>
  at.x >= area.x - 0.5 &&
  at.y >= area.y - 0.5 &&
  at.x + at.width <= area.x + area.width + 0.5 &&
  at.y + at.height <= area.y + area.height + 0.5;

describe("ownTiles", () => {
  it.each([1, 2, 3])("lays %i tiles in the row under the hero, off the cards and wide enough to press", (tiles) => {
    const laid = ownTiles(input({ tiles }))!;
    expect(laid.tiles).toHaveLength(tiles);
    laid.tiles.forEach((tile, index) => {
      expect(inside(tile, MAT.rest)).toBe(true);
      const next = laid.tiles[index + 1];
      if (next) expect(next.x - tile.x).toBeGreaterThanOrEqual(44);
      for (const { rect } of laid.places) expect(rectsOverlap(tile, rect)).toBe(false);
    });
    expect(laid.places.find(({ group }) => group === "ally")!.rect).toEqual(MAT.allies);
  });

  it("shares the row of a group in a hero's own column, and leaves that group a card", () => {
    const groups = [
      { group: "ally", count: 2 },
      { group: "support", count: 1 },
    ] as const;
    const laid = ownTiles(input({ allies: COLUMN, rest: COLUMN, apart: true, groups, tiles: 2, folded: 2 }))!;
    const support = laid.places.find(({ group }) => group === "support")!.rect;
    for (const tile of laid.tiles) {
      expect(tile.y + tile.height).toBeCloseTo(support.y + support.height);
      expect(tile.x + tile.width).toBeLessThan(support.x);
    }
    expect(support.width).toBeGreaterThanOrEqual(56);
  });

  it("hides no card and leaves the first heading its name and Sort, whatever a phone's column holds", () => {
    const seen = { shared: 0, own: 0 };
    const rank = { small: 0, stack: 1, whole: 2, tiles: 2 } as Record<string, number>;
    for (const [width, height] of [
      [194, 343],
      [176, 198],
      [343, 92],
    ] as const)
      for (const tiles of [1, 2])
        for (let ally = 0; ally <= 4; ally++)
          for (let upgrade = 0; upgrade <= 7; upgrade++)
            for (let support = 0; support <= 3; support++) {
              const counts = { ally, upgrade, support };
              const groups = (["ally", "upgrade", "support"] as const)
                .filter((group) => counts[group] > 0)
                .map((group) => ({ group, count: counts[group] }));
              const column = { x: 0, y: 0, width, height };
              const laid = ownTiles(
                input({ allies: column, rest: column, apart: true, groups, tiles, folded: tiles }),
              )!;
              for (const tile of laid.tiles) {
                expect(inside(tile, column)).toBe(true);
                for (const { rect } of laid.places) expect(rectsOverlap(tile, rect)).toBe(false);
              }
              const host = laid.places.find((place, index) => place.rect !== laid.whole[index]?.rect);
              if (!host) {
                seen.own += 1;
                continue;
              }
              seen.shared += 1;
              const before = laid.whole.find(({ group }) => group === host.group)!;
              const mode = ({ rect }: { rect: Rect }): number =>
                rank[closedPlayLie({ rect }, counts[host.group], host.group === "ally").mode] ?? 1;
              expect(before.rect.width).toBe(width);
              expect(mode(host)).toBeGreaterThanOrEqual(mode(before));
              if (host.rect.y === laid.whole[0]!.rect.y) expect(host.rect.width).toBeGreaterThanOrEqual(120);
            }
    expect(seen.shared).toBeGreaterThan(0);
    expect(seen.own).toBeGreaterThan(0);
  });

  it("folds a set of forms onto one tile before the allies' health is lost", () => {
    const low = { ...COLUMN, height: 48 };
    const groups = [{ group: "ally", count: 3 }] as const;
    const laid = ownTiles(input({ allies: low, rest: low, apart: true, groups }))!;
    expect(laid.tiles).toHaveLength(1);
  });

  it("stands them in a column between the hero and the allies where the screen is tall", () => {
    const allies = { x: 230, y: 560, width: 520, height: 280 };
    const laid = ownTiles(input({ allies, rest: { x: 12, y: 850, width: 740, height: 100 }, column: true }))!;
    expect(new Set(laid.tiles.map((tile) => tile.x)).size).toBe(1);
    expect(laid.places.find(({ group }) => group === "ally")!.rect.x).toBeGreaterThan(allies.x + laid.tiles[0]!.width);
  });

  it("has nothing to lay for a hero who brings none", () => {
    expect(ownTiles(input({ tiles: 0, folded: 0 }))).toBeNull();
  });
});
