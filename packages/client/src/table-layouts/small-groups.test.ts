import { describe, expect, it } from "vitest";
import {
  alliesRead,
  cardsPlace,
  GROUP_HEADING,
  headingPress,
  layGroup,
  LOWEST_GROUP,
  PLAY_READ,
  smallPlayLie,
  smallPlayRects,
} from "../view/card-group.js";
import { CARD_ASPECT, rectsOverlap, type LayoutOptions, type Rect } from "../view/layout.js";
import type { StackGroup } from "../view/stack-state.js";
import { ownTiles } from "../view/own-tiles.js";
import { boardLayout } from "./board-layout.js";
import { chooseTableLayout, TABLE_LAYOUTS } from "./index.js";

const SCREENS = [
  ["iPhone SE", 375, 667],
  ["Pixel", 412, 924],
  ["iPhone SE sideways", 667, 375],
  ["Pixel sideways", 860, 360],
  ["short phone", 360, 640],
  ["tablet upright", 768, 1024],
  ["large tablet upright", 820, 1180],
] as const;
const GROUPS: readonly StackGroup[] = ["ally", "upgrade", "support", "schemes", "enemies"];
const NO_DECKS = { tiles: 0, folded: 0 };
const SECOND_DECK = { tiles: 2, folded: 2 };
const FORM_CARDS = { tiles: 3, folded: 1 };
const KINDS = ["ally", "support", "upgrade", "other"] as const;

describe.each(TABLE_LAYOUTS.map((entry) => entry.id))("a small table's groups: %s", (table) => {
  describe.each(SCREENS)("%s", (_name, width, height) => {
    it.each([1, 2, 4])("keeps the enemies and every closed group in reach with %i heroes", async (playerCount) => {
      await chooseTableLayout(table);
      for (const group of GROUPS) {
        const options: LayoutOptions = { playerCount, openGroup: { group, sideways: group === "schemes" } };
        const layout = boardLayout({ x: 0, y: 0, width, height }, options);
        // A table that fans nothing lies as it always does.
        if (!layout.cardGroups?.opens) {
          expect(layout.opened).toBeUndefined();
          continue;
        }
        const { enemies, playArea, me, myPiles } = layout.zones;
        // The fan itself is large enough to read and to press, however low its row.
        if (group !== "schemes")
          for (const count of [1, 4, 16]) {
            const shape = { count, front: 0, aspect: CARD_ASPECT, numbered: false, readable: PLAY_READ, opened: true };
            const { rect } = layGroup(cardsPlace(layout.opened!.rect), shape).cards[0]!;
            expect(rect.width, `${group}: ${count} fanned out`).toBeGreaterThanOrEqual(40);
            expect(rect.height, `${group}: ${count} fanned out`).toBeGreaterThanOrEqual(40);
          }
        expect(enemies!.height, `${group}: enemies`).toBeGreaterThanOrEqual(LOWEST_GROUP);
        const rects = smallPlayRects(playArea!, me!, myPiles ?? null, layout.opened!.rect);
        const closed = KINDS.filter((kind) => kind !== group).map((kind) => ({ group: kind, count: 3 }));
        const lie = smallPlayLie(rects.allies, rects.rest, closed, "ally", GROUP_HEADING);
        const found = [...lie.places, ...lie.headings];
        expect(found.map((each) => each.group).sort(), `${group}: every group`).toEqual(
          closed.map((each) => each.group).sort(),
        );
        for (const { group: kind, rect } of lie.places)
          expect(rect.height, `${group}: ${kind}`).toBeGreaterThanOrEqual(LOWEST_GROUP);
        for (const { group: kind, rect } of lie.headings) {
          expect(rect.height, `${group}: ${kind}`).toBeGreaterThanOrEqual(15);
          expect(rect.width, `${group}: ${kind}`).toBeGreaterThanOrEqual(24);
        }
        // Your allies keep their cards.
        if (group !== "ally")
          expect(
            lie.places.map((each) => each.group),
            `${group}: allies`,
          ).toContain("ally");
        const all: readonly Rect[] = found.map((each) => each.rect);
        all.forEach((rect, index) => {
          for (const other of all.slice(index + 1)) {
            const apart =
              rect.x + rect.width <= other.x ||
              other.x + other.width <= rect.x ||
              rect.y + rect.height <= other.y ||
              other.y + other.height <= rect.y;
            expect(apart, `${group}: ${JSON.stringify([rect, other])}`).toBe(true);
          }
        });
      }
    });
  });
});

describe.each([...SCREENS, ["iPhone", 390, 844]] as const)(
  "your allies under an open group: %s",
  (_name, width, height) => {
    it.each(TABLE_LAYOUTS.map((entry) => entry.id))(
      "say their health and take their own presses on %s",
      async (table) => {
        await chooseTableLayout(table);
        for (const playerCount of [1, 2, 4])
          for (const group of GROUPS.filter((each) => each !== "ally")) {
            const options: LayoutOptions = { playerCount, openGroup: { group, sideways: group === "schemes" } };
            const layout = boardLayout({ x: 0, y: 0, width, height }, options);
            if (!layout.opened) continue;
            const { playArea, me, myPiles } = layout.zones;
            const rects = smallPlayRects(playArea!, me!, myPiles ?? null, layout.opened.rect);
            for (const own of [NO_DECKS, SECOND_DECK, FORM_CARDS]) {
              // The narrower phones have the width for three beside their own decks, as many as the rules let a player control.
              for (const count of rects.apart && own !== NO_DECKS && width < 412 ? [2, 3] : [2, 3, 4]) {
                const closed = KINDS.filter((kind) => kind !== group).map((kind) => ({
                  group: kind,
                  count,
                  words: 90,
                }));
                const column = layout.formFactor === "tabletPortrait";
                const heading = GROUP_HEADING;
                const input = {
                  ...rects,
                  ...own,
                  groups: closed,
                  ally: "ally" as const,
                  hosts: KINDS,
                  heading,
                  column,
                  opened: group === "support" || group === "upgrade" ? layout.opened.rect : null,
                  lowTable: layout.lowTable === true,
                };
                const { places } =
                  own === NO_DECKS
                    ? smallPlayLie(rects.allies, rects.rest, closed, "ally", GROUP_HEADING)
                    : ownTiles(input)!;
                const { rect } = places.find((each) => each.group === "ally")!;
                expect
                  .soft(
                    alliesRead(rect, count),
                    `${JSON.stringify(own)} ${playerCount} ${group} ${count} ${JSON.stringify(rect)}`,
                  )
                  .toBe(true);
              }
            }
            for (const allies of [2, 3, 4, 5, 6])
              for (const kinds of [["ally", "support"], ["ally", "support", "upgrade"], KINDS] as const) {
                const closed = kinds
                  .filter((kind) => kind !== group)
                  .map((kind) => ({ group: kind, count: kind === "ally" ? allies : 4 }));
                const { places, headings } = smallPlayLie(rects.allies, rects.rest, closed, "ally", GROUP_HEADING);
                const { rect } = places.find((each) => each.group === "ally")!;
                const at = `${playerCount} heroes, ${group} open, ${allies} allies, ${kinds.length} kinds: ${JSON.stringify(rect)}`;
                if (allies <= 4) expect(alliesRead(rect, allies), at).toBe(true);
                for (const heading of headings)
                  expect(rectsOverlap(headingPress(heading.rect), rect), `${at}, ${heading.group}`).toBe(false);
              }
          }
      },
    );
  },
);

describe.each(TABLE_LAYOUTS.filter((entry) => entry.minionLayouts))("the Minions setting: $id", ({ id }) => {
  it.each([...SCREENS, ["desktop", 1440, 900], ["tablet", 1024, 768], ["short table", 960, 540]] as const)(
    "reaches the table at %s",
    async (_name, width, height) => {
      await chooseTableLayout(id);
      for (const minionLayout of ["auto", "stack", "row", "grid"] as const) {
        const layout = boardLayout({ x: 0, y: 0, width, height }, { playerCount: 1, minionLayout });
        expect(layout.minions?.choice).toBe(minionLayout);
      }
    },
  );
});

// Upright phones of every size a window takes, with the rows a turn or a story adds under the bar.
it.each(TABLE_LAYOUTS.map((entry) => entry.id))("puts no heading on your allies' cards: %s", async (id) => {
  await chooseTableLayout(id);
  const on: string[] = [];
  for (let width = 320; width <= 480; width += 5)
    for (let height = 520; height <= 720; height += 5)
      for (const playerCount of [2, 4])
        for (const chromeExtra of [0, 40]) {
          const openGroup = { group: "upgrade", sideways: false } as const;
          const layout = boardLayout({ x: 0, y: 0, width, height }, { playerCount, chromeExtra, openGroup });
          if (!layout.cardGroups?.opens) continue;
          const { playArea, me, myPiles } = layout.zones;
          const rects = smallPlayRects(playArea!, me!, myPiles ?? null, layout.opened!.rect);
          const closed = KINDS.filter((kind) => kind !== "upgrade").map((group) => ({ group, count: 3 }));
          const lie = smallPlayLie(rects.allies, rects.rest, closed, "ally", GROUP_HEADING);
          const cards = lie.places.map((each) => each.rect);
          const under = lie.headings.some(({ rect }) =>
            cards.some(
              (card) =>
                rect.x < card.x + card.width &&
                card.x < rect.x + rect.width &&
                rect.y < card.y + card.height &&
                card.y < rect.y + rect.height,
            ),
          );
          const low = cards.some((card) => card.height < LOWEST_GROUP);
          if (under || low || !lie.places.some((each) => each.group === "ally"))
            on.push(`${width}x${height} ${playerCount}h +${chromeExtra}`);
        }
  expect(on).toEqual([]);
});
