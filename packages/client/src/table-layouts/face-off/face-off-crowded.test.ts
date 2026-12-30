import { describe, expect, it } from "vitest";
import { cardsPlace, layGroup, SCHEME_ASPECT, schemesPlaces, type GroupLie } from "../../view/card-group.js";
import { type LayoutOptions, type Rect } from "../../view/layout.js";
import type { StackGroup } from "../../view/stack-state.js";
import { minionsLie } from "../../view/minions-lie.js";
import {
  SCHEME_CARD_READ,
  SCHEME_OPEN_READ,
  villainRow,
  type VillainPlace,
  type VillainRowContent,
} from "../../view/villain-row.js";
import { boardLayout } from "../board-layout.js";
import { chooseTableLayout } from "../index.js";

const at = (width: number, height: number): Rect => ({ x: 0, y: 0, width, height });
const content = (minions: number, attached = 0, environments = 0, sides = 0, mains = 1): VillainRowContent => ({
  minions,
  attached,
  environments,
  mains,
  sides,
});
const options = (row: VillainRowContent, group: StackGroup | null, more: Partial<LayoutOptions> = {}) => ({
  playerCount: 1,
  villainRow: row,
  ...(group ? { openGroup: { group, sideways: group === "schemes" } } : {}),
  ...more,
});

/** The villain's row as the drawer places it, on a table that leaves his card to his own side. */
const rowIn = (zone: Rect, row: VillainRowContent, out: VillainPlace | null) =>
  villainRow(
    { zone, attached: row.attached, out, foldsForSchemes: true },
    {
      villain: null,
      hasVillain: false,
      otherVillains: 0,
      minions: row.minions,
      environments: row.environments,
    },
  );

const front = (lie: GroupLie): Rect => (lie.cards.find((card) => card.front) ?? lie.cards[0]!).rect;
const everyMinionReadable = (lie: GroupLie): void => {
  for (const { rect, shown } of lie.cards) {
    expect(rect.width).toBeGreaterThanOrEqual(48);
    expect(shown.width).toBeGreaterThanOrEqual(30);
    expect(shown.height).toBeGreaterThanOrEqual(38);
  }
};

/** What the villain dock takes beside the table on a sideways tablet. */
const DOCK = 440;
const TABLES = [
  { name: "1024x768", viewport: at(1024, 768) },
  { name: "1180x820", viewport: at(1180, 820) },
  { name: "1440x900", viewport: at(1440, 900) },
  { name: "1024x768 docked", viewport: at(1024, 768), more: { villainDock: DOCK } },
  { name: "1180x820 docked", viewport: at(1180, 820), more: { villainDock: DOCK } },
];
const CROWDS = [content(4, 1, 1, 5), content(6, 1, 3, 5), content(8, 2, 2, 8), content(6, 0, 0, 5, 2)];

describe("Face-off's crowded rows stay readable", () => {
  for (const { name, viewport, more } of TABLES)
    for (const row of CROWDS) {
      const crowd = `${row.minions} minions, ${row.attached} attached, ${row.environments} environments`;

      it(`opens ${crowd} larger, or not at all, at ${name}`, async () => {
        await chooseTableLayout("face-off");
        const rest = boardLayout(viewport, options(row, null, more));
        const out = boardLayout(viewport, options(row, "enemies", more));
        if (out.cardGroups?.stays?.includes("enemies")) return expect(out.zones).toEqual(rest.zones);
        const lying = minionsLie(rowIn(rest.zones.enemies!, row, null).layout.minionArea, row.minions, false);
        const opened = minionsLie(rowIn(out.zones.enemies!, row, "enemies").layout.minionArea, row.minions, true);
        everyMinionReadable(opened);
        expect(front(opened).width).toBeGreaterThanOrEqual(front(lying).width - 1);
        expect(front(opened).height).toBeGreaterThanOrEqual(front(lying).height - 1);
      });

      it(`keeps the health of ${crowd} with ${row.sides} side schemes out at ${name}`, async () => {
        await chooseTableLayout("face-off");
        const rest = boardLayout(viewport, options(row, null, more));
        const out = boardLayout(viewport, options(row, "schemes", more));
        if (out.cardGroups?.stays?.includes("schemes")) return expect(out.zones).toEqual(rest.zones);
        everyMinionReadable(
          minionsLie(rowIn(out.zones.enemies!, row, "schemes").layout.minionArea, row.minions, false),
        );
        const sides = (zone: Rect, opened: boolean) => {
          const places = schemesPlaces(zone, {
            mains: row.mains,
            sides: row.sides,
            sidesOpen: opened,
            small: false,
            low: !opened,
          });
          const shape = { count: row.sides, front: 0, aspect: SCHEME_ASPECT, numbered: true, opened };
          return front(
            layGroup(cardsPlace(places.sides!), {
              ...shape,
              readable: opened ? SCHEME_OPEN_READ : SCHEME_CARD_READ,
            }),
          );
        };
        const lying = sides(rest.zones.threat!, false);
        const opened = sides(out.zones.threat!, true);
        expect(opened.height).toBeGreaterThanOrEqual(lying.height - 1);
        expect(opened.width).toBeGreaterThanOrEqual(lying.width - 1);
      });
    }

  it("fans out what gains by it on an undocked table, and keeps a docked narrow row as it is", async () => {
    await chooseTableLayout("face-off");
    const stays = (viewport: Rect, row: VillainRowContent, more?: Partial<LayoutOptions>) =>
      boardLayout(viewport, options(row, null, more)).cardGroups?.stays ?? [];
    expect(stays(at(1024, 768), content(6, 0, 0, 5))).not.toContain("enemies");
    expect(stays(at(1180, 820), content(6, 0, 0, 5))).not.toContain("enemies");
    expect(stays(at(1024, 768), content(5, 0, 0, 5))).not.toContain("schemes");
    expect(stays(at(1024, 768), content(4, 1, 1), { villainDock: DOCK })).toContain("enemies");
  });

  it("keeps a lone minion or side scheme, which already lies whole, where it is", async () => {
    await chooseTableLayout("face-off");
    for (const viewport of [at(1024, 768), at(1180, 820), at(1440, 900)]) {
      const stays = boardLayout(viewport, options(content(1, 0, 0, 1), null)).cardGroups?.stays;
      expect(stays, `${viewport.width}x${viewport.height}`).toContain("enemies");
    }
  });

  it("opens nothing on a squeezed wide table, whose rows make no way", async () => {
    await chooseTableLayout("face-off");
    const guideRail = { side: "right", width: 400 } as const;
    for (const viewport of [at(900, 768), at(1024, 768), at(1180, 820)]) {
      const layout = boardLayout(viewport, options(content(6), "enemies", { guideRail, villainDock: DOCK }));
      expect(layout.formFactor).toBe("tabletLandscape");
      expect(layout.cardGroups?.opens).not.toBe(true);
    }
    expect(boardLayout(at(900, 768), options(content(6), "schemes", { guideRail })).cardGroups?.opens).not.toBe(true);
  });
});

// A stack's front card is large already: the gain is the cards under it.
it.each([
  [1440, 900],
  [1024, 768],
])("fans a stack of minions out wherever that shows more of them, at %ix%i", async (width, height) => {
  await chooseTableLayout("face-off");
  for (let minions = 2; minions <= 8; minions++) {
    const row = content(minions);
    const more = { minionLayout: "stack" } as const;
    const rest = boardLayout(at(width, height), options(row, null, more));
    const out = boardLayout(at(width, height), options(row, "enemies", more));
    const lying = minionsLie(rowIn(rest.zones.enemies!, row, null).layout.minionArea, minions, false, "stack");
    if (lying.mode !== "stack") continue;
    expect(out.cardGroups?.stays ?? [], `${minions} minions`).not.toContain("enemies");
    const opened = minionsLie(rowIn(out.zones.enemies!, row, "enemies").layout.minionArea, minions, true, "stack");
    everyMinionReadable(opened);
  }
});
