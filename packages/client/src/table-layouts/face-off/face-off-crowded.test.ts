import { describe, expect, it } from "vitest";
import { foldedAside, layGroup, SCHEME_ASPECT, schemesPlaces, type GroupLie } from "../../view/card-group.js";
import { CARD_ASPECT, type LayoutOptions, type Rect } from "../../view/layout.js";
import { attachedBlock, looseEnemiesLayout } from "../../view/loose-enemies.js";
import type { StackGroup } from "../../view/stack-state.js";
import { boardLayout } from "../board-layout.js";
import { chooseTableLayout } from "../index.js";

const at = (width: number, height: number): Rect => ({ x: 0, y: 0, width, height });
const options = (group: StackGroup | null): LayoutOptions => ({
  playerCount: 1,
  ...(group ? { openGroup: { group, alone: false, sideways: group === "schemes" } } : {}),
});
const zonesAt = async (viewport: Rect, group: StackGroup | null) => {
  await chooseTableLayout("face-off");
  return boardLayout(viewport, options(group));
};

/** The room a group's heading takes off its place. */
const HEADING = 22;
const under = (rect: Rect): Rect => ({ ...rect, y: rect.y + HEADING, height: rect.height - HEADING });
/** The smallest card or tile of a lie, by the side that is seen. */
const front = (lie: GroupLie): Rect => (lie.cards.find((card) => card.front) ?? lie.cards[0]!).rect;

/** The minions' place in the villain's row, as `drawLooseEnemies` works it out on a table of groups. */
function minionPlace(zone: Rect, attached: number, environments: number, minions: number, folds: boolean): Rect {
  const folded =
    folds && (attached > 0 || environments > 0) ? foldedAside(zone, { attached: attached > 0, environments }) : null;
  const block = attachedBlock(attached, {
    rect: zone,
    otherVillains: 0,
    otherCards: false,
    minions,
    environments,
    chipRoom: 0,
  });
  return looseEnemiesLayout({
    rect: folded?.rest ?? block?.rest ?? zone,
    villain: null,
    hasVillain: false,
    otherVillains: 0,
    minions,
    environments: folded ? 0 : environments,
    attachments: 0,
    chipRoom: 0,
  }).minionArea;
}

const minionLie = (area: Rect, count: number, opened: boolean): GroupLie =>
  layGroup(under(area), { count, front: 0, aspect: CARD_ASPECT, numbered: true, readable: 96, opened });

const CROWDS = [
  { minions: 4, attached: 1, environments: 1 },
  { minions: 6, attached: 1, environments: 3 },
  { minions: 8, attached: 2, environments: 2 },
];
const TABLES = [at(1024, 768), at(1180, 820), at(1440, 900)];

describe("Face-off's crowded rows stay readable", () => {
  for (const viewport of TABLES)
    for (const { minions, attached, environments } of CROWDS) {
      const crowd = `${minions} minions, ${attached} attached, ${environments} environments`;

      it(`opens ${crowd} no smaller than they lie at ${viewport.width}x${viewport.height}`, async () => {
        const rest = (await zonesAt(viewport, null)).zones.enemies!;
        const out = (await zonesAt(viewport, "enemies")).zones.enemies!;
        const lying = front(minionLie(minionPlace(rest, attached, environments, minions, false), minions, false));
        const opened = front(minionLie(minionPlace(out, attached, environments, minions, true), minions, true));
        expect(opened.width).toBeGreaterThanOrEqual(lying.width);
        expect(opened.height).toBeGreaterThanOrEqual(lying.height);
        expect(opened.width).toBeGreaterThanOrEqual(60);
        expect(opened.height).toBeGreaterThanOrEqual(84);
      });

      it(`keeps the health of ${crowd} with the side schemes out at ${viewport.width}x${viewport.height}`, async () => {
        const out = (await zonesAt(viewport, "schemes")).zones.enemies!;
        const lie = minionLie(minionPlace(out, attached, environments, minions, true), minions, false);
        for (const card of lie.cards) {
          // Every one in the row, none a sliver: a strip with its number, or a tile wide enough for its own.
          expect(card.shown.width).toBeGreaterThanOrEqual(40);
          expect(card.shown.height).toBeGreaterThanOrEqual(38);
        }
      });
    }

  for (const viewport of [...TABLES, at(1280, 620), at(1920, 1080), at(1024, 640)])
    for (const mains of [1, 2])
      it(`opens 8 side schemes no smaller than they lie at ${viewport.width}x${viewport.height}, ${mains} main`, async () => {
        const rest = await zonesAt(viewport, null);
        const out = await zonesAt(viewport, "schemes");
        const lieIn = (layout: typeof rest, opened: boolean): Rect => {
          const sidesOpen = opened;
          const places = schemesPlaces(layout.zones.threat!, {
            mains,
            sides: 8,
            sidesOpen,
            small: false,
            low: !sidesOpen,
          });
          const shape = { count: 8, front: 0, aspect: SCHEME_ASPECT, numbered: true, readable: 130, opened };
          return front(layGroup(under(places.sides!), shape));
        };
        // Too low to gain: the row stays as it is and no press fans it (`schemesStay`).
        if (out.cardGroups?.schemesStay) return expect(out.zones.threat).toEqual(rest.zones.threat);
        const lying = lieIn(rest, false);
        const opened = lieIn(out, true);
        expect(opened.height).toBeGreaterThanOrEqual(Math.min(lying.height, 60));
        expect(opened.width * opened.height).toBeGreaterThanOrEqual(lying.width * lying.height);
        expect(opened.height).toBeGreaterThanOrEqual(36);
      });

  it("opens nothing on a squeezed wide table, whose rows make no way", async () => {
    await chooseTableLayout("face-off");
    const guideRail = { side: "right", width: 400 } as const;
    for (const viewport of [at(900, 768), at(1024, 768)]) {
      const layout = boardLayout(viewport, { ...options("schemes"), guideRail });
      expect(layout.formFactor).toBe("tabletLandscape");
      if (viewport.width - guideRail.width < 520) expect(layout.cardGroups?.opens).not.toBe(true);
    }
  });
});
