/**
 * Where each scenario of a campaign box is in its rulebook (`content/books.ts`): the pages the Mission guide reads
 * (`view/mission-guide.ts`, issue #1678). `pages` are the scenario's own, first and last included; `campaign` are the
 * pages with the campaign's own rules, none for a scenario pack without a campaign (`pack`). A box whose rulebook the repo
 * does not have (MojoMania, the Core Set) has no entry, and its guide is built from the campaign and the cards alone.
 */
export interface MissionPages {
  readonly bookId: string;
  /** The box's own campaign, where it has one: only a game of it reads the book's campaign lists and rules. */
  readonly campaignId?: string;
  readonly pages: readonly [first: number, last: number];
  /** The heading the scenario's own words stand under, up to the next one, where its page has others' too (MC56 p. 7). */
  readonly under?: string;
  /**
   * More of its rules elsewhere in the book, after its own: its questions (MC55 pp. 22-23), or what a pack's cards mean
   * in cooperative play (MC56 p. 6, MC57 p. 4). `under` as above, the heading shown with it.
   */
  readonly also?: MorePages;
  /** What a game played another way reads in place of `also`: the book has other rules for it (MC55 p. 9, MC56 p. 16). */
  readonly ways?: Readonly<Partial<Record<MissionWay, MorePages>>>;
  readonly campaign: readonly number[];
  /** The page whose EXPERT CAMPAIGN RULES heading starts the box's expert rules, where they follow its last scenario. */
  readonly expert?: number;
}

/** Team against team (Civil War), or one group of an Epic Multiplayer event (MC55). */
export type MissionWay = "competitive" | "epic";

export interface MorePages {
  readonly pages: readonly Span[];
  readonly under?: string;
}

type Span = readonly [first: number, last: number];

const box = (
  bookId: string,
  campaignId: string,
  campaign: readonly number[],
  missions: Readonly<Record<string, Span>>,
  expert?: number,
): readonly (readonly [string, MissionPages])[] =>
  Object.entries(missions).map(([scenarioId, pages]) => [
    scenarioId,
    { bookId, campaignId, pages, campaign, ...(expert === undefined ? {} : { expert }) },
  ]);

/** A scenario pack's scenarios: no campaign, so no campaign rules. */
const pack = (
  bookId: string,
  missions: Readonly<Record<string, Omit<MissionPages, "bookId" | "campaign" | "campaignId">>>,
): readonly (readonly [string, MissionPages])[] =>
  Object.entries(missions).map(([scenarioId, mission]) => [scenarioId, { bookId, campaign: [], ...mission }]);

type Modes = Pick<MissionPages, "also" | "ways">;
const CIVIL_WAR: Modes = {
  also: { pages: [[6, 6]], under: "PLAYING A CUSTOM SCENARIO COOPERATIVELY (OR SOLO)" },
  ways: {
    competitive: {
      pages: [
        [16, 17],
        [20, 20],
      ],
    },
  },
};
const SYNTHEZOID: Modes = {
  also: { pages: [[4, 4]], under: "PLAYING COOPERATIVELY" },
  ways: { competitive: { pages: [[12, 18]] } },
};

/** By scenario id. */
export const MISSION_PAGES: ReadonlyMap<string, MissionPages> = new Map([
  ...box("book:mc10", "trors", [3, 4, 17], {
    crossbones: [5, 6],
    "absorbing-man": [7, 9],
    taskmaster: [10, 11],
    zola: [12, 14],
    "red-skull": [15, 16],
  }),
  ...box("book:mc16", "gmw", [4, 5], {
    "brotherhood-of-badoon": [8, 9],
    "infiltrate-the-museum": [10, 11],
    "escape-the-museum": [12, 13],
    nebula: [14, 17],
    "ronan-the-accuser": [18, 19],
  }),
  ...box(
    "book:mc21",
    "mts",
    [4, 5],
    {
      "ebony-maw": [6, 9],
      "tower-defense": [10, 15],
      thanos: [16, 19],
      hela: [20, 23],
      loki: [24, 25],
    },
    25,
  ),
  ...box("book:mc27", "sm", [4, 5, 6], {
    sandman: [9, 10],
    venom: [11, 12],
    mysterio: [13, 14],
    "sinister-six": [15, 16],
    "venom-goblin": [17, 19],
  }),
  ...box("book:mc32", "mut_gen", [4, 5], {
    sabretooth: [7, 8],
    "project-wideawake": [9, 11],
    "master-mold": [12, 14],
    "mansion-attack": [15, 17],
    magneto: [18, 21],
  }),
  ...box("book:mc40", "next_evol", [6, 7], {
    "morlock-siege": [9, 10],
    "on-the-run": [11, 13],
    juggernaut: [14, 15],
    "mister-sinister": [16, 17],
    stryfe: [18, 20],
  }),
  ...box(
    "book:mc45",
    "aoa",
    [4, 5, 6],
    {
      unus: [8, 10],
      "four-horsemen": [11, 13],
      apocalypse: [14, 15],
      "dark-beast": [16, 18],
      "en-sabah-nur": [19, 20],
    },
    20,
  ),
  ...box("book:mc50", "aos", [4, 5, 6], {
    "black-widow": [9, 10],
    batroc: [11, 12],
    modok: [13, 14],
    thunderbolts: [15, 17],
    "baron-zemo": [18, 21],
  }),
  ...pack("book:mc55", {
    enchantress: { pages: [6, 7], also: { pages: [[22, 22]] } },
    "god-of-lies": {
      pages: [8, 9],
      also: {
        pages: [
          [10, 10],
          [18, 21],
          [23, 23],
        ],
      },
      ways: {
        epic: {
          pages: [
            [11, 21],
            [23, 23],
          ],
        },
      },
    },
  }),
  ...pack("book:mc56", {
    "registration-iron-man": { pages: [7, 7], under: "IRON MAN", ...CIVIL_WAR },
    "registration-captain-marvel": { pages: [7, 7], under: "CAPTAIN MARVEL", ...CIVIL_WAR },
    "resistance-captain-america": { pages: [8, 8], under: "CAPTAIN AMERICA", ...CIVIL_WAR },
    "resistance-spider-woman": { pages: [8, 8], under: "SPIDER-WOMAN", ...CIVIL_WAR },
  }),
  ...pack("book:mc57", {
    "registration-she-hulk": { pages: [6, 6], under: "SHE-HULK", ...SYNTHEZOID },
    "resistance-vision": { pages: [7, 7], under: "VISION", ...SYNTHEZOID },
  }),
  ...box("book:mc60", "fne", [8, 9], {
    "protection-racket": [13, 14],
    "the-raft-breakout": [15, 16],
    "art-museum-heist": [17, 18],
    "the-getaway": [19, 20],
    "stop-the-presses": [21, 22],
    kingpin: [23, 24],
  }),
  ...box("book:mc65", "shadowland", [4, 5, 6], {
    "shadows-in-the-night": [7, 10],
    "shadow-labyrinth": [11, 15],
    "heart-of-shadow": [16, 17],
  }),
]);
