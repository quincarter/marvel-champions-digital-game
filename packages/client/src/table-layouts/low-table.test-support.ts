/** Couch mode at its largest on a TV, and low windows: what every table's tests of them share. */
import { expect, it } from "vitest";
import { closedPlayLie, GROUP_HEADING, smallPlayLie, smallPlayRects } from "../view/card-group.js";
import { rectsOverlap, type LayoutOptions, type Rect } from "../view/layout.js";
import { boardLayout } from "./board-layout.js";
import { chooseTableLayout } from "./index.js";

/** What 1080p at 200%, 1440x900 or 1280x800 at 200%, and low windows lay out at. */
export const LOW = [
  [960, 540],
  [800, 500],
  [889, 500],
  [1024, 560],
] as const;
/** What the villain phase's dock takes along the foot. */
export const DOCK = 120;

export const tableAt = (width: number, height: number, options: Partial<LayoutOptions> = {}) =>
  boardLayout({ x: 0, y: 0, width, height }, { playerCount: 1, ...options });

export const cardsOf = (table: ReturnType<typeof tableAt>, ally: number, upgrade: number, support: number) => {
  const { playArea, me, myPiles } = table.zones;
  const { allies, rest } = smallPlayRects(playArea!, me!, myPiles!, null);
  const groups = [
    { group: "ally", count: ally },
    { group: "upgrade", count: upgrade },
    { group: "support", count: support },
  ].filter(({ count }) => count > 0);
  return { groups, ...smallPlayLie(allies, rest, groups, "ally", GROUP_HEADING, true, true) };
};
const inside = (at: Rect, area: Rect): boolean =>
  at.x >= area.x - 1 &&
  at.y >= area.y - 1 &&
  at.x + at.width <= area.x + area.width + 1 &&
  at.y + at.height <= area.y + area.height + 1;

/** Every low table `id` has, crowded or not: no card or heading is lost, covered or off its place. */
export function sweepLowTables(id: string): void {
  it.each(LOW)("keeps every group in reach and every ally in sight at %ix%i", async (width, height) => {
    await chooseTableLayout(id);
    for (const playerCount of [1, 2, 4])
      for (const villainFoot of [0, DOCK])
        for (const [ally, upgrade, support] of [
          [2, 3, 2],
          [4, 4, 6],
          [3, 8, 1],
          [0, 2, 1],
          [1, 0, 0],
        ] as const) {
          const table = tableAt(width, height, { playerCount, ...(villainFoot ? { villainFoot } : {}) });
          const { places, headings, groups } = cardsOf(table, ally, upgrade, support);
          const at = `${playerCount} heroes, foot ${villainFoot}, ${ally}/${upgrade}/${support}`;
          expect([...places, ...headings].map(({ group }) => group).sort(), at).toEqual(
            groups.map(({ group }) => group).sort(),
          );
          places.forEach(({ rect }, index) => {
            expect(inside(rect, table.zones.playArea!), at).toBe(true);
            for (const other of places.slice(index + 1)) expect(rectsOverlap(rect, other.rect), at).toBe(false);
          });
          const own = places.find(({ group }) => group === "ally");
          if (own && playerCount === 1) expect(["whole", "tiles"], at).toContain(closedPlayLie(own, ally, true).mode);
        }
  });
}
