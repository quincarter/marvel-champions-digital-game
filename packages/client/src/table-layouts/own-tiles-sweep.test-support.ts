/** Every small table with a hero's own cards on it, at rest and with each group open: nothing is lost or unreachable. */
import { expect, it } from "vitest";
import { alliesRead, GROUP_HEADING, smallPlayRects } from "../view/card-group.js";
import { isShortHeight, rectsOverlap, type Rect } from "../view/layout.js";
import { pressPlaces } from "../view/own-cards.js";
import { HEADING_WORDS, ownTiles } from "../view/own-tiles.js";
import { PLAY_GROUPS, type PlayGroup } from "../view/play-sheet.js";
import { holdTableDensity } from "../view/table-density.js";
import { boardLayout } from "./board-layout.js";
import { chooseTableLayout } from "./index.js";

const SCREENS = [
  [375, 667],
  [360, 640],
  [412, 924],
  [667, 375],
  [860, 360],
  // The smallest phone held sideways.
  [568, 320],
  [768, 1024],
  // Low windows, which take the arrangement of a phone held sideways with more room.
  [600, 440],
  [800, 500],
  [960, 540],
  [1024, 560],
  [1280, 540],
  // Wide tables, which take it too at the Tablet density.
  [1024, 768],
  [1180, 820],
  [1280, 720],
  [1440, 900],
  [1920, 1080],
] as const;
/** The rows a turn, a room or a story adds under the title bar, which only a low screen feels. */
const extraRows = (height: number): readonly number[] => (height < 700 ? [0, 96] : [0]);
type Counts = Readonly<Record<PlayGroup, number>>;
const OPEN = [null, ...PLAY_GROUPS, "schemes", "enemies"] as const;
const isMine = (group: (typeof OPEN)[number]): group is PlayGroup => PLAY_GROUPS.some((kind) => kind === group);

/** The tiles each hero brings, and how many with each set of form cards on one. */
const HEROES = {
  "one deck": { tiles: 1, folded: 1 },
  "two decks": { tiles: 2, folded: 2 },
  "two decks and a card out of one": { tiles: 3, folded: 3 },
  "two decks and a card out of each": { tiles: 4, folded: 4 },
  "three forms": { tiles: 3, folded: 1 },
};

const COUNTS: readonly Counts[] = [0, 1, 2, 3].flatMap((ally) =>
  [0, 1, 3].flatMap((support) =>
    [0, 2, 4].flatMap((upgrade) =>
      [
        { campaign: 0, other: 0 },
        { campaign: 1, other: 0 },
        { campaign: 1, other: 2 },
      ].map((more) => ({ ally, support, upgrade, ...more })),
    ),
  ),
);

/** What a screen too small for the usual has instead. */
interface Floor {
  /** The least that any of several tiles is pressed at. */
  readonly press: number;
  /** Up to how many allies are sure to be read. */
  readonly allies: number;
}
/** One tile alone always has a finger's 44; and the rules let a player control three allies. */
const USUAL: Floor = { press: 35, allies: 3 };
/** Four tiles, a card out of each of two decks, are rare and share a place made for three. */
const leastPress = (tiles: number, { press }: Floor): number =>
  tiles === 1 ? 44 : tiles > 3 ? Math.min(22, press) : press;

/** Lays them on every small screen `table` has. `floors`: the screens with no room for `USUAL`, and what they have. */
export function sweepOwnTiles(table: string, floors: Readonly<Record<string, Partial<Floor>>>): void {
  it.each(SCREENS)("%ix%i", async (width, height) => {
    holdTableDensity("tablet");
    await chooseTableLayout(table);
    const floor: Floor = { ...USUAL, ...floors[`${width}x${height}`] };
    const low = isShortHeight({ width, height });
    const wrong = new Set<string>();
    const done = new Set<string>();
    for (const playerCount of [1, 2, 3, 4])
      for (const chromeExtra of extraRows(height))
        for (const open of OPEN) {
          const openGroup = open && { openGroup: { group: open, sideways: open === "schemes" } };
          const layout = boardLayout({ x: 0, y: 0, width, height }, { playerCount, chromeExtra, ...openGroup });
          // Held sideways a table may lay small whole cards instead.
          if (!layout.pictureTiles) continue;
          const { playArea, me, myPiles } = layout.zones;
          const row = layout.opened?.rect ?? null;
          const rects = smallPlayRects(playArea!, me ?? null, myPiles ?? null, row);
          const opened = isMine(open) ? row : null;
          const column = layout.formFactor === "tabletPortrait";
          // Another number of heroes often leaves the same places.
          const places = JSON.stringify([rects, open]);
          if (done.has(places)) continue;
          done.add(places);
          for (const [hero, own] of Object.entries(HEROES))
            for (const counts of COUNTS) {
              if (isMine(open) && counts[open] === 0) continue;
              const at = `${playerCount} heroes, +${chromeExtra}, ${open ?? "nothing"} open, ${hero}, ${JSON.stringify(counts)}`;
              const groups = PLAY_GROUPS.filter((group) => group !== open && counts[group] > 0).map((group) => ({
                group,
                count: counts[group],
                words: HEADING_WORDS[group],
              }));
              const hosts = ["support", "upgrade", "other", "campaign", "ally"] as const;
              const laid = ownTiles<PlayGroup>({
                ...{ ...rects, ...own, groups, ally: "ally", hosts, heading: GROUP_HEADING, column, opened, low },
              })!;
              if (laid.tiles.length !== own.tiles && laid.tiles.length !== own.folded) wrong.add(`${at}: lost one`);
              const cards = [...laid.places.map(({ rect }) => rect), ...(laid.opened ? [laid.opened] : [])];
              const headings = laid.headings.map(({ rect }) => rect);
              const homes = [rects.allies, rects.rest, ...(opened ? [opened] : [])];
              const presses = pressPlaces(laid.tiles);
              laid.tiles.forEach((tile, index) => {
                const others = [...laid.tiles.slice(index + 1), ...cards, ...headings];
                if (others.some((other) => rectsOverlap(tile, other))) wrong.add(`${at}: overlap`);
                if (!homes.some((home) => inside(tile, home))) wrong.add(`${at}: outside`);
                const press = presses[index]!;
                const reach = Math.min(press.width, press.height);
                if (reach < leastPress(laid.tiles.length, floor)) wrong.add(`${at}: press ${reach}`);
                for (const other of presses.slice(index + 1))
                  if (rectsOverlap(press, other)) wrong.add(`${at}: presses overlap`);
              });
              // Every group is there to open, and no heading lies on cards.
              const seen = [...laid.places, ...laid.headings].map(({ group }) => group);
              if (new Set(seen).size !== groups.length || seen.length !== groups.length)
                wrong.add(`${at}: shows ${seen.join()}`);
              if (headings.some((heading) => cards.some((card) => rectsOverlap(heading, card))))
                wrong.add(`${at}: a heading on cards`);
              // Your allies keep their cards, and each one's health is read.
              const allies = laid.places.find(({ group }) => group === "ally");
              const sure = open !== "ally" && counts.ally > 0 && counts.ally <= floor.allies;
              if (sure && !(allies && alliesRead(allies.rect, counts.ally)))
                wrong.add(`${at}: allies ${JSON.stringify(allies?.rect)}`);
            }
        }
    expect([...wrong]).toEqual([]);
  });
}

const inside = (at: Rect, area: Rect): boolean =>
  at.x >= area.x - 1 &&
  at.y >= area.y - 1 &&
  at.x + at.width <= area.x + area.width + 1 &&
  at.y + at.height <= area.y + area.height + 1;
