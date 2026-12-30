/** Couch mode at its largest on a TV, and low windows: what every table's tests of them share. */
import { expect, it } from "vitest";
import { closedPlayLie, GROUP_HEADING, smallPlayLie, smallPlayRects } from "../view/card-group.js";
import { logDockWidthFor } from "../view/log-dock.js";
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
  return { groups, ...smallPlayLie(allies, rest, groups, "ally", GROUP_HEADING, { lowTable: true }) };
};
const inside = (at: Rect, area: Rect): boolean =>
  at.x >= area.x - 1 &&
  at.y >= area.y - 1 &&
  at.x + at.width <= area.x + area.width + 1 &&
  at.y + at.height <= area.y + area.height + 1;

/** What stands beside the table: nothing, the open log, a lesson's guide. */
const besideAt = (width: number): Readonly<Record<string, Partial<LayoutOptions>>> => ({
  nothing: {},
  "the log": { villainDock: logDockWidthFor(width, true) },
  "a guide": { guideRail: { side: "left", width: 360 } },
});
/** Heroes, the villain phase's dock, and the allies, upgrades and supports in play. */
const TABLES = [1, 2, 3, 4].flatMap((playerCount) =>
  [0, DOCK].flatMap((villainFoot) =>
    (
      [
        [2, 3, 2],
        [4, 4, 6],
        [3, 8, 1],
        [0, 2, 1],
        [1, 0, 0],
      ] as const
    ).map((cards) => [playerCount, villainFoot, cards] as const),
  ),
);
/** As narrow as the allies' place may be, for a closed stack of them that opens on a press. */
const LEAST_ALLIES = 24;

/** Every low table `id` has, crowded or not: no card or heading is lost, covered or off its place. */
export function sweepLowTables(id: string): void {
  it.each(LOW)("keeps every group in reach and every ally in sight at %ix%i", async (width, height) => {
    await chooseTableLayout(id);
    for (const [name, options] of Object.entries(besideAt(width)))
      for (const [playerCount, villainFoot, [ally, upgrade, support]] of TABLES) {
        const table = tableAt(width, height, { ...options, playerCount, villainFoot });
        const { places, headings, groups } = cardsOf(table, ally, upgrade, support);
        const at = `${name} beside, ${playerCount} heroes, foot ${villainFoot}, ${ally}/${upgrade}/${support}`;
        expect([...places, ...headings].map(({ group }) => group).sort(), at).toEqual(
          groups.map(({ group }) => group).sort(),
        );
        places.forEach(({ rect }, index) => {
          expect(inside(rect, table.zones.playArea!), at).toBe(true);
          for (const other of places.slice(index + 1)) expect(rectsOverlap(rect, other.rect), at).toBe(false);
        });
        const own = places.find(({ group }) => group === "ally");
        if (!own) continue;
        expect(own.rect.width, at).toBeGreaterThanOrEqual(LEAST_ALLIES);
        // Four allies are more than the rules let a player control: beside a team they lie in a stack, as any
        // number may beside the log or a guide.
        if (name === "nothing" && (playerCount === 1 || ally < 4))
          expect(["whole", "tiles"], at).toContain(closedPlayLie(own, ally, true).mode);
      }
  });
}
