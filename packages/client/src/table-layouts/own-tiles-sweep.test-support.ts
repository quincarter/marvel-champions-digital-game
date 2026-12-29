/** Every small table with a hero's own cards on it, at rest and with each group open: nothing is lost or unreachable. */
import { expect, it } from "vitest";
import {
  alliesRead,
  closedPlayLie,
  GROUP_HEADING,
  LOWEST_GROUP,
  smallPlayLie,
  smallPlayRects,
  type SmallPlayLie,
} from "../view/card-group.js";
import { rectsOverlap, type Rect } from "../view/layout.js";
import { pressPlaces } from "../view/own-cards.js";
import { ownTiles } from "../view/own-tiles.js";
import { holdTableDensity } from "../view/table-density.js";
import { boardLayout } from "./board-layout.js";
import { chooseTableLayout } from "./index.js";

const SCREENS = [
  [375, 667],
  [412, 924],
  [667, 375],
  [860, 360],
  [768, 1024],
  // Low windows, which take the arrangement of a phone held sideways with more room.
  [1024, 560],
  [1280, 540],
  // Wide tables, which take it too at the Tablet density.
  [1024, 768],
  [1180, 820],
  [1280, 720],
  [1440, 900],
  [1920, 1080],
] as const;
const KINDS = ["ally", "support", "upgrade", "campaign"] as const;
type Kind = (typeof KINDS)[number];
type Counts = Readonly<Record<Kind, number>>;
const WORDS: Counts = { ally: 74, support: 74, upgrade: 80, campaign: 102 };
const OPEN = [null, ...KINDS, "schemes", "enemies"] as const;
const isMine = (group: (typeof OPEN)[number]): group is Kind => KINDS.some((kind) => kind === group);

/** What each hero brings, and how the old tables counted it. */
const HEROES = {
  "one deck": { tiles: 1, folded: 1, parts: 1, discards: false },
  "a deck and its used pile": { tiles: 2, folded: 2, parts: 1, discards: true },
  "two decks": { tiles: 2, folded: 2, parts: 1, discards: false },
  "three forms": { tiles: 3, folded: 1, parts: 1, discards: false },
};
type Hero = (typeof HEROES)[keyof typeof HEROES];

/** What the groups had left before the tiles (#659), when the decks were one block of \`parts\` at the left end. */
function oldRest(whole: Rect, apart: boolean, { discards }: Hero, allies: number): Rect {
  const over = apart && whole.height > 130 && whole.height > whole.width * 0.7;
  const height = over ? Math.min(130, Math.round(whole.height * 0.48)) : whole.height;
  if (over) return { ...whole, y: whole.y + height + 6, height: whole.height - height - 6 };
  const card = (height - 28) / 1.4;
  const share = apart && whole.width * 0.45 < 113 ? 1 : 0.55;
  const beside = (width: number): Rect => ({
    ...whole,
    x: whole.x + width + 6,
    width: Math.max(0, whole.width - width - 6),
  });
  let width = Math.min(whole.width * share, Math.max(56, discards ? card * 2 + 6 : card * 1.4));
  if (!apart || allies === 0) return beside(width);
  const reads = (rest: Rect): boolean => alliesRead({ ...rest, height: LOWEST_GROUP }, Math.min(allies, 4));
  for (width = Math.floor(width); width > (discards ? 50 : 36) && !reads(beside(width));) width -= 1;
  return beside(width);
}

const seen = ({ places }: SmallPlayLie<Kind>, group: Kind, count: number): number => {
  const place = places.find((each) => each.group === group);
  if (!place) return 0;
  return { small: 1, stack: 2, whole: 3, tiles: 3, fan: 3 }[closedPlayLie(place, count, group === "ally").mode];
};

/**
 * Lays them on every small screen `table` has. `lessThanBefore`: where a hero of two piles (a deck and its used
 * pile, two decks) sees less of the groups than before, and by how many steps at the most (a group that stacked, or whose stack became
 * specks): the two had some 50 px between them, and now have the 44 each that a finger needs. No hero of one tile, and
 * no set of forms, may be among them.
 */
export function sweepOwnTiles(table: string, lessThanBefore: Readonly<Record<string, number>>): void {
  it.each(SCREENS)("%ix%i", async (width, height) => {
    holdTableDensity("tablet");
    await chooseTableLayout(table);
    const wrong = new Set<string>();
    const less = new Map<string, number>();
    const done = new Set<string>();
    for (const playerCount of [1, 2, 3, 4])
      for (const open of OPEN) {
        const openGroup = open && { openGroup: { group: open, sideways: open === "schemes" } };
        const layout = boardLayout({ x: 0, y: 0, width, height }, { playerCount, ...openGroup });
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
          for (const ally of [0, 1, 2, 3, 4])
            for (const support of [0, 1, 3])
              for (const upgrade of [0, 1, 2, 4])
                for (const campaign of [0, 1]) {
                  const counts: Counts = { ally, support, upgrade, campaign };
                  if (isMine(open) && counts[open] === 0) continue;
                  const at = `${playerCount} heroes, ${open ?? "nothing"} open, ${hero}, ${JSON.stringify(counts)}`;
                  const groups = KINDS.filter((group) => group !== open && counts[group] > 0).map((group) => ({
                    group,
                    count: counts[group],
                    words: WORDS[group],
                  }));
                  const hosts = ["support", "upgrade", "campaign", "ally"] as const;
                  const laid = ownTiles({
                    ...{ ...rects, ...own, groups, ally: "ally", hosts, heading: GROUP_HEADING, column, opened },
                  });
                  if (!laid) {
                    wrong.add(`${at}: no place`);
                    continue;
                  }
                  if (laid.tiles.length !== own.tiles && laid.tiles.length !== own.folded) wrong.add(`${at}: lost one`);
                  const cards = [...laid.places, ...laid.headings].map(({ rect }) => rect);
                  if (laid.opened) cards.push(laid.opened);
                  const homes = [rects.allies, rects.rest, ...(opened ? [opened] : [])];
                  const presses = pressPlaces(laid.tiles);
                  laid.tiles.forEach((tile, index) => {
                    const others = [...laid.tiles.slice(index + 1), ...cards];
                    if (others.some((other) => rectsOverlap(tile, other))) wrong.add(`${at}: overlap`);
                    if (!homes.some((home) => inside(tile, home))) wrong.add(`${at}: outside`);
                    if (Math.min(tile.width, tile.height) < 22) wrong.add(`${at}: a speck`);
                    const press = presses[index]!;
                    if (press.width < 44 && laid.tiles.length === 1) wrong.add(`${at}: press ${press.width}`);
                    for (const other of presses.slice(index + 1))
                      if (rectsOverlap(press, other)) wrong.add(`${at}: presses overlap`);
                  });
                  // On a mat with a group open the old block had no height, and was not there at all.
                  const rest = oldRest(rects.rest, rects.apart, own, ally);
                  if (rest.height < 28) continue;
                  const old = smallPlayLie(rects.apart ? rest : rects.allies, rest, groups, "ally", GROUP_HEADING);
                  const sum = (lie: SmallPlayLie<Kind>): number =>
                    groups.reduce((total, { group, count }) => total + seen(lie, group, count), 0);
                  const lost = sum(old) - sum(laid);
                  if (lost > 0 && own.folded === 1) wrong.add(`${at}: sees ${lost} less`);
                  if (lost > 0) {
                    const key = `${width}x${height}, ${open ? "a group open" : "at rest"}`;
                    less.set(key, Math.max(less.get(key) ?? 0, lost));
                  }
                }
      }
    expect([...wrong]).toEqual([]);
    expect(Object.fromEntries(less)).toEqual(
      Object.fromEntries(Object.entries(lessThanBefore).filter(([key]) => key.startsWith(`${width}x${height},`))),
    );
  });
}

const inside = (at: Rect, area: Rect): boolean =>
  at.x >= area.x - 1 &&
  at.y >= area.y - 1 &&
  at.x + at.width <= area.x + area.width + 1 &&
  at.y + at.height <= area.y + area.height + 1;
