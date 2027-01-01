/**
 * Progression: what a player has opened by playing, what they opened by hand, and the champion points that make
 * playing for it worth more than switching it on.
 *
 * **The unlock path.** Content is gated by release wave (`Cycle.id`), in release order. The Core Set is always
 * fully open — every villain, every hero, no switch. Every later wave opens once the player has done what the wave
 * before it asks:
 *
 * - **Wave 1** (Green Goblin, The Wrecking Crew and their heroes) and **The Rise of Red Skull**: beat Rhino, the
 *   Core Set's first villain. One win is all it takes to leave the Core Set; Wave 1 ships no campaign box to finish.
 * - **The Galaxy's Most Wanted**: complete The Rise of Red Skull campaign.
 * - **The Mad Titan's Shadow**: complete The Galaxy's Most Wanted campaign.
 * - **Sinister Motives**: complete The Mad Titan's Shadow campaign.
 * - **Mutant Genesis**: complete the Sinister Motives campaign.
 *
 * **Heroes come one villain at a time.** An open wave seats its box's own cast straight away (Hawkeye and
 * Spider-Woman; Groot and Rocket; Spectrum and Adam Warlock; Ghost-Spider and Spider-Man (Miles Morales)). Every
 * other hero of the wave is a villain's reward (`HeroReward`): beat that villain anywhere (in the campaign or
 * standalone, any difficulty) and the hero joins the roster. Wave 1's heroes are rewards for the Core and Wave 1
 * villains, in release order. Sinister Motives ships five scenarios for four hero-pack heroes (Nova, Ironheart,
 * Spider-Ham, SP//dr); its finale, Venom Goblin, is the campaign's climax rather than a "beat this one along the
 * way" villain, so it isn't spent as a reward — the box's other four scenarios are, in campaign order, matching the
 * hero packs' own release/card-number order (Nova and Ironheart released together, then Spider-Ham and SP//dr).
 *
 * Adding a wave to the app's pool means adding its row here: `unlocks.test.ts` fails until every pool wave and
 * every pool hero has a place on the path.
 *
 * **Progress is derived, never stored twice.** A win is a `won` save in `mc-saves` and a completed campaign is a
 * `won` record in `mc-campaigns`, the same rows the results history and the Saga shelf already read. Earned is
 * earned: a reward whose villain was beaten stays open whatever else is switched on or off.
 *
 * **Your own decks are always yours.** The locks are on the preconstructed decks only: a deck the player imported from
 * MarvelCDB or built in the deck builder seats whatever hero it's for (`Unlocks.deckLock`). Locked heroes can still
 * be built, so it's the precon, not the character, that play unlocks.
 *
 * **Opening things by hand.** One hero, one scenario or one campaign (which seats its cast too) costs champion
 * points (`POINTS`) the player has earned: charged once per thing, never refunded, and never more than the player
 * has, so the total can't go below zero. What was charged is kept in `UnlockPrefs.charges`.
 *
 * **Free picks** (issue #1302) sits between the two: the player chooses which campaigns, heroes and scenarios to open,
 * one switch at a time, and none of them costs points (`UnlockPrefs.freePicks`). Points are still earned and shown,
 * but nothing is charged while it is on, and what it opened stays open after it is turned off (nothing was charged to
 * refund, and Unlock everything is free anyway). While it is on, play opens and closes nothing (issue #1833): only the
 * switches do, the ones for content already earned included. Turning it on puts everything open at that moment on its
 * own switch (`withEarnedSwitches`), so it never closes anything by itself, and turning it off brings back what was earned.
 *
 * **Unlock everything is free.** It's the way out of points altogether, for a player who doesn't want the
 * progression: everything opens, nothing is charged, and points read as off while it's on. A dev/QA session can do
 * the same for one page load with `?unlock=all` (`progression.ts`), which is never saved.
 *
 * Pure: no storage, no Phaser. `progression.ts` owns the cache and the saved preferences.
 */
import { isCustomCardCode, type Scenario } from "@mc/content";
import type { CardLanguage } from "../art/card-language.js";
import { t, type MessageKey } from "../i18n/translate.js";
import { artLanguageNow } from "../art/art-source.js";
import { CARDS_BY_ID, POOL_HERO_SHELF_PACKS, POOL_SCENARIOS, POOL_STARTER_DECKS } from "../content/pool.js";
import { SAGA_VOLUMES } from "../campaign/story.js";
import { cardDisplayName } from "../view/hero-names.js";
import { isAdjustedCampaign } from "../engine/campaign-storage.js";
import { countsForRun } from "../engine/room-play.js";
import { isAdjustedSave, isCompetitiveSave, isCustomSave, isLessonSave } from "../engine/game-storage.js";
import { mergeRoomGames } from "./room-seats.js";
import { customEarned, customHeroMode, customLockText, customScenarioMode } from "./custom-unlock.js";

/** What a win is worth, and what opening something by hand costs. */
export const POINTS = {
  /** The first win against a scenario, at any difficulty. */
  firstWin: 100,
  /** The first Expert (or Extreme) win against a scenario, on top of `firstWin`. */
  firstExpertWin: 50,
  campaign: 500,
  /** An Expert Campaign win, on top of `campaign`. */
  expertCampaign: 250,
  unlockHero: 150,
  unlockCampaign: 300,
  /** One scenario, on its own: the same as the first win it stands in for. */
  unlockScenario: 100,
  /**
   * First win with friends (#909, the owner's provisional choice A): once per table size, for the first room win at
   * that many seats, won while holding a seat. Keyed by the number of seats in the game.
   */
  friendsWin: { 2: 50, 3: 100, 4: 150 },
} as const;

/** Every point the friends bonus can ever pay: one first win at each table size. For `MAX_LIFETIME_POINTS`. */
export const MAX_FRIENDS_WIN_POINTS: number = Object.values(POINTS.friendsWin).reduce((a, b) => a + b, 0);

const friendsWinPoints = (tableSize: number): number =>
  (POINTS.friendsWin as Readonly<Record<number, number>>)[tableSize] ?? 0;

export type UnlockGate =
  /** Beat any of `scenarioIds`; the gate reads "Beat" plus the first one's villain. */
  | { readonly kind: "scenarioWin"; readonly scenarioIds: readonly string[] }
  /** Complete the campaign; `campaign` is its title as the hint prints it ("The Rise of Red Skull"). */
  | { readonly kind: "campaignWin"; readonly campaignId: string; readonly campaign: string };

/** Beat `scenarioId` and `identityCardId` joins the roster. */
export interface HeroReward {
  readonly scenarioId: string;
  readonly identityCardId: string;
}

export interface UnlockWave {
  /** `Cycle.id`: what a scenario's pack and a hero's identity card carry. */
  readonly cycleId: string;
  readonly name: string;
  /** Null for the wave that is always open (the Core Set). */
  readonly gate: UnlockGate | null;
  /** The wave's campaign box, if it has one. */
  readonly campaignId?: string;
  /** Further campaign boxes of the same wave (MojoMania ships in Mutant Genesis' cycle); they open with it. */
  readonly alsoCampaignIds?: readonly string[];
  /** Heroes seated as soon as the wave opens: every Core hero, or a campaign box's own cast. */
  readonly starterHeroIds: "all" | readonly string[];
  readonly heroRewards: readonly HeroReward[];
}

/** The unlock path, in release order. See the module comment for why each gate and reward is what it is. */
export const UNLOCK_WAVES: readonly UnlockWave[] = [
  { cycleId: "core", name: "Core Set", gate: null, starterHeroIds: "all", heroRewards: [] },
  {
    cycleId: "wave1",
    name: "Wave 1",
    gate: { kind: "scenarioWin", scenarioIds: ["rhino"] },
    starterHeroIds: [],
    heroRewards: [
      { scenarioId: "rhino", identityCardId: "03001a" }, // Captain America
      { scenarioId: "klaw", identityCardId: "05001a" }, // Ms. Marvel
      { scenarioId: "ultron", identityCardId: "06001a" }, // Thor
      { scenarioId: "risky-business", identityCardId: "08001a" }, // Black Widow
      { scenarioId: "mutagen-formula", identityCardId: "09001a" }, // Doctor Strange
      { scenarioId: "breakout", identityCardId: "10001a" }, // Hulk
    ],
  },
  {
    cycleId: "cycle1",
    name: "The Rise of Red Skull",
    gate: { kind: "scenarioWin", scenarioIds: ["rhino"] },
    campaignId: "trors",
    starterHeroIds: ["04001a", "04031a"], // Hawkeye, Spider-Woman: MC10's own cast
    heroRewards: [
      { scenarioId: "crossbones", identityCardId: "12001a" }, // Ant-Man
      { scenarioId: "absorbing-man", identityCardId: "13001a" }, // Wasp
      { scenarioId: "taskmaster", identityCardId: "14001a" }, // Quicksilver
      { scenarioId: "zola", identityCardId: "15001a" }, // Scarlet Witch
    ],
  },
  {
    cycleId: "cycle3",
    name: "The Galaxy's Most Wanted",
    gate: { kind: "campaignWin", campaignId: "trors", campaign: "The Rise of Red Skull" },
    campaignId: "gmw",
    starterHeroIds: ["16001a", "16029a"], // Groot, Rocket Raccoon: MC16's own cast
    heroRewards: [
      { scenarioId: "brotherhood-of-badoon", identityCardId: "17001a" }, // Star-Lord
      { scenarioId: "infiltrate-the-museum", identityCardId: "18001a" }, // Gamora
      { scenarioId: "escape-the-museum", identityCardId: "19001a" }, // Drax
      { scenarioId: "nebula", identityCardId: "20001a" }, // Venom
    ],
  },
  {
    cycleId: "cycle4",
    name: "The Mad Titan's Shadow",
    gate: { kind: "campaignWin", campaignId: "gmw", campaign: "The Galaxy's Most Wanted" },
    campaignId: "mts",
    starterHeroIds: ["21001a", "21031a"], // Spectrum, Adam Warlock: MC21's own cast
    heroRewards: [
      { scenarioId: "ebony-maw", identityCardId: "22001a" }, // Nebula
      { scenarioId: "tower-defense", identityCardId: "23001a" }, // War Machine
      { scenarioId: "thanos", identityCardId: "26001a" }, // Vision
      { scenarioId: "hela", identityCardId: "25001a" }, // Valkyrie
    ],
  },
  {
    cycleId: "cycle5",
    name: "Sinister Motives",
    gate: { kind: "campaignWin", campaignId: "mts", campaign: "The Mad Titan's Shadow" },
    campaignId: "sm",
    starterHeroIds: ["27001a", "27030a"], // Ghost-Spider, Spider-Man (Miles Morales): MC27's own cast
    heroRewards: [
      { scenarioId: "sandman", identityCardId: "28001a" }, // Nova
      { scenarioId: "venom", identityCardId: "29001a" }, // Ironheart
      { scenarioId: "mysterio", identityCardId: "30001a" }, // Spider-Ham
      { scenarioId: "sinister-six", identityCardId: "31001a" }, // SP//dr
    ],
  },
  {
    // MojoMania's scenarios aren't offered yet, so no reward is keyed to them. Magneto, the campaign's finale, pays out
    // both Gambit and Rogue (the box has five scenarios for six hero-pack heroes).
    cycleId: "cycle6",
    name: "Mutant Genesis",
    gate: { kind: "campaignWin", campaignId: "sm", campaign: "Sinister Motives" },
    campaignId: "mut_gen",
    alsoCampaignIds: ["mojo"],
    starterHeroIds: ["32001a", "32030a"], // Colossus, Shadowcat: MC32's own cast
    heroRewards: [
      { scenarioId: "sabretooth", identityCardId: "34001a" }, // Cyclops
      { scenarioId: "project-wideawake", identityCardId: "33001a" }, // Phoenix
      { scenarioId: "master-mold", identityCardId: "35001a" }, // Wolverine
      { scenarioId: "mansion-attack", identityCardId: "36001a" }, // Storm
      { scenarioId: "magneto", identityCardId: "38001a" }, // Gambit
      { scenarioId: "magneto", identityCardId: "37001a" }, // Rogue
    ],
  },
  {
    // The NeXt Evolution campaign is not registered yet, so its win cannot be earned until it ships; the gate is Mutant
    // Genesis'. Stryfe, the finale, pays no hero: the four hero packs take the four villains before him in release order.
    cycleId: "cycle7",
    name: "NeXt Evolution",
    gate: { kind: "campaignWin", campaignId: "mut_gen", campaign: "Mutant Genesis" },
    campaignId: "next_evol",
    starterHeroIds: ["40001a", "40037a"], // Cable, Domino: MC40's own cast
    heroRewards: [
      { scenarioId: "morlock-siege", identityCardId: "41001a" }, // Psylocke
      { scenarioId: "on-the-run", identityCardId: "42001a" }, // Angel
      { scenarioId: "juggernaut", identityCardId: "43001a" }, // X-23
      { scenarioId: "mister-sinister", identityCardId: "44001a" }, // Deadpool
    ],
  },
  {
    // The gate is NeXt Evolution's. En Sabah Nur, the finale, pays no hero: the four hero packs take the four villains
    // before him in release order (Iceman, Jubilee, Nightcrawler, Magneto). Owner to confirm this pairing.
    cycleId: "cycle8",
    name: "Age of Apocalypse",
    gate: { kind: "campaignWin", campaignId: "next_evol", campaign: "NeXt Evolution" },
    campaignId: "aoa",
    starterHeroIds: ["45001a", "45030a"], // Bishop, Magik: MC45's own cast
    heroRewards: [
      { scenarioId: "unus", identityCardId: "46001a" }, // Iceman
      { scenarioId: "four-horsemen", identityCardId: "47001a" }, // Jubilee
      { scenarioId: "apocalypse", identityCardId: "48001a" }, // Nightcrawler
      { scenarioId: "dark-beast", identityCardId: "49001a" }, // Magneto
    ],
  },
  {
    // The gate is Age of Apocalypse's. Baron Zemo, the finale, pays no hero: the four hero packs take the four villains
    // before him in release order (Black Panther, Silk, Falcon, Winter Soldier). Confirmed by the owner, 2026-10-10.
    cycleId: "cycle9",
    name: "Agents of S.H.I.E.L.D.",
    gate: { kind: "campaignWin", campaignId: "aoa", campaign: "Age of Apocalypse" },
    campaignId: "aos",
    starterHeroIds: ["50001a", "50034a"], // Maria Hill, Nick Fury: MC50's own cast
    heroRewards: [
      { scenarioId: "black-widow", identityCardId: "51001a" }, // Black Panther (Shuri)
      { scenarioId: "batroc", identityCardId: "52001a" }, // Silk
      { scenarioId: "modok", identityCardId: "53001a" }, // Falcon
      { scenarioId: "thunderbolts", identityCardId: "54001a" }, // Winter Soldier
    ],
  },
  {
    // The gate is Agents of S.H.I.E.L.D.'s (owner, question 25 = A). Civil War ships no campaign (MC56 p. 3), so the row
    // names none. Tigra and Hulkling are MC56's own cast. Wonder Man and Hercules unlock by beating the box's leaders
    // (owner, question 25A): Wonder Man for Registration Iron Man, Hercules for Resistance Captain America. Captain
    // Marvel and Spider-Woman pay no hero.
    cycleId: "cycle10",
    name: "Civil War",
    gate: { kind: "campaignWin", campaignId: "aos", campaign: "Agents of S.H.I.E.L.D." },
    starterHeroIds: ["56001a", "56029a"], // Tigra, Hulkling: MC56's own cast
    heroRewards: [
      { scenarioId: "registration-iron-man", identityCardId: "58001a" }, // Wonder Man
      { scenarioId: "resistance-captain-america", identityCardId: "59001a" }, // Hercules
    ],
  },
  {
    // Civil War ships no campaign, so the gate stays Agents of S.H.I.E.L.D.'s (the last campaign before it). Daredevil
    // and Echo are MC60's own cast. Jessica Jones (MC61) and Luke Cage (MC62) open with the same gate (owner, 2026-10-20:
    // the Fear No Evil heroes unlock when the Agents of S.H.I.E.L.D. campaign is won).
    // Gate confirmed by the owner: A, the Agents of S.H.I.E.L.D. win, like Civil War.
    cycleId: "cycle11",
    name: "Fear No Evil",
    gate: { kind: "campaignWin", campaignId: "aos", campaign: "Agents of S.H.I.E.L.D." },
    campaignId: "fne",
    // Shadowland (MC65) is cycle 11 too and opens with it: no new hero reward, its three scenarios and its campaign
    // open under Fear No Evil's gate (docs/phase7-shadowland.md section 5 Q3, owner default).
    alsoCampaignIds: ["shadowland"],
    // Elektra (MC63) and Iron Fist (MC64) open with the same gate as Jessica Jones and Luke Cage (released 2026-11-25).
    starterHeroIds: ["60001a", "60037a", "61001a", "62001a", "63001a", "64001a"], // + Elektra, Iron Fist
    heroRewards: [],
  },
];

/** What the player has done, read from storage by `progressOf`. */
export interface UnlockProgress {
  readonly wonScenarioIds: readonly string[];
  /** Scenarios won at least once on Expert or Extreme. */
  readonly wonExpertScenarioIds: readonly string[];
  readonly wonCampaignIds: readonly string[];
  readonly wonExpertCampaignIds: readonly string[];
  /**
   * Table sizes (seats in the game) at which this device has won a room game while holding a seat: each pays the
   * friends bonus once. Absent is none.
   */
  readonly friendsWinTables?: readonly number[];
}

/** Whether the unlock path has a row for this cycle. A box with none yet (its wave is still being built) has no page. */
export const hasUnlockWave = (cycleId: string): boolean => UNLOCK_WAVES.some((wave) => wave.cycleId === cycleId);

export const NO_PROGRESS: UnlockProgress = {
  wonScenarioIds: [],
  wonExpertScenarioIds: [],
  wonCampaignIds: [],
  wonExpertCampaignIds: [],
};

/** Points charged once for opening one thing by hand. `id` is an `UnlockTarget` key. */
export interface UnlockCharge {
  readonly id: string;
  readonly points: number;
}

/** One switch under Free picks. `at` is when the player pressed it, 0 for one that `withEarnedSwitches` turned on. */
export interface FreePicksSwitch {
  readonly on: boolean;
  readonly at: number;
}

/** What the player chose in Settings ▸ Unlocks. */
export interface UnlockPrefs {
  readonly unlockAll: boolean;
  /**
   * Opt-in to official print-and-play content (owner, 2026-10-04, matrix Q-M4): official sets that ship in no retail
   * pack, today the Kree Fanatic modular set. Independent of every pack's unlock and of "Unlock everything". Absent is
   * off, which is what a fresh profile has. Read by the modular picker (`progressionScope`); set in Settings ▸ Unlocks.
   */
  readonly officialPrintAndPlay?: boolean;
  /**
   * Free picks (issue #1302): each campaign, hero and scenario switch opens for free instead of for points, so the
   * player chooses what to open pack by pack. Absent is off.
   */
  readonly freePicks?: boolean;
  /**
   * When Free picks was last switched on or off (ms since the epoch). It is a choice the player takes back, so a sync
   * keeps the later one (`sync/sync-merge.ts`) rather than the more open one. Absent on a profile that never touched it.
   */
  readonly freePicksAt?: number;
  /**
   * Each switch under Free picks, by target key (`hero:03001a`): on or off, and when the player pressed it (issue
   * #1833). A switch listed here decides alone, whatever play has earned; one that isn't follows the lists below. Made by
   * `withEarnedSwitches` and dropped with Free picks. Absent with Free picks on means what was earned is not on switches
   * yet, and still counts.
   */
  readonly freePicksSwitches?: Readonly<Record<string, FreePicksSwitch>>;
  /** Identity card ids opened one at a time. */
  readonly heroIds: readonly string[];
  /** Campaign box ids (`Campaign.id`) opened one at a time. */
  readonly campaignIds: readonly string[];
  /** Scenario ids opened one at a time. */
  readonly scenarioIds: readonly string[];
  /** Everything ever charged. Never shrinks: switching something off refunds nothing. */
  readonly charges: readonly UnlockCharge[];
}

/**
 * Bumped when stored charges stop meaning what they meant. 2: "Unlock everything" became free, so the charges an
 * earlier build recorded for it (and the negative totals they caused) are dropped on load.
 */
export const UNLOCK_PREFS_VERSION = 2;

export const DEFAULT_UNLOCK_PREFS: UnlockPrefs = {
  unlockAll: false,
  heroIds: [],
  campaignIds: [],
  scenarioIds: [],
  charges: [],
};

/** Something the player can open by hand. */
export type UnlockTarget =
  | { readonly kind: "hero"; readonly identityCardId: string }
  | { readonly kind: "campaign"; readonly campaignId: string }
  | { readonly kind: "scenario"; readonly scenarioId: string }
  | { readonly kind: "everything" };

const heroKey = (identityCardId: string): string => `hero:${identityCardId}`;
const campaignKey = (campaignId: string): string => `campaign:${campaignId}`;
const scenarioKey = (scenarioId: string): string => `scenario:${scenarioId}`;

const isExpert = (difficulty: string | undefined): boolean => difficulty === "expert" || difficulty === "extreme";
const unique = (ids: readonly string[]): string[] => [...new Set(ids)].sort();

/** The part of `SaveMeta.roomPlay` progress reads. */
interface RoomPlayFacts {
  readonly role: string;
  readonly gameKey: string;
  readonly mode: string;
  readonly mySeats: readonly string[];
  readonly friends?: readonly string[];
  readonly cheats: boolean;
  /** The run a guest's finished copy belongs to (`RoomPlayRecord.campaign`). */
  readonly campaign?: { readonly runId: string };
}

/**
 * Progress from the two storage listings. Only a `won` row counts: a loss, a concession or an abandoned run is
 * not a clear.
 */
export function progressOf(
  saves: readonly {
    readonly status: string;
    readonly guided?: { readonly kind: string };
    readonly config: {
      readonly scenarioId: string;
      readonly difficulty?: string;
      readonly modes?: { readonly skirmish?: unknown };
      readonly packs?: readonly unknown[];
      readonly players?: readonly unknown[];
    };
    /** Set on a room game (#909). Absent: a game played alone, counted as before. */
    readonly roomPlay?: RoomPlayFacts;
  }[],
  campaigns: readonly {
    readonly id?: string;
    readonly status: string;
    readonly campaignId: string;
    /** Set for a run of a pack's campaign: custom content earns nothing here. */
    readonly pack?: unknown;
    /** Set once an adjusted game was folded in (issue #791): the run earns nothing. */
    readonly adjusted?: unknown;
    readonly modes?: { readonly campaign?: { readonly expertCampaign?: boolean } };
  }[],
): UnlockProgress {
  const wonSaves = mergeRoomGames(saves).filter((s) => {
    // A competitive win unlocks nothing: it is a game played, not a scenario won (issue #883).
    if (s.status !== "won" || isLessonSave(s) || isCustomSave(s) || isAdjustedSave(s) || isCompetitiveSave(s)) {
      return false;
    }
    const room = s.roomPlay;
    if (!room) return true;
    // A room game counts only for a device that held a seat, and never with Cheats on (#909). A game seen as both a
    // host row and a guest row on one synced account counts once, by its game key.
    if (room.cheats || room.mySeats.length === 0 || room.mode === "competitive") return false;
    return true;
  });
  const friendsWinTables = [
    ...new Set(
      wonSaves.flatMap((s) =>
        s.roomPlay &&
        (s.roomPlay.friends?.length ?? 0) > 0 &&
        s.config.players &&
        friendsWinPoints(s.config.players.length) > 0
          ? [s.config.players.length]
          : [],
      ),
    ),
  ].sort((a, b) => a - b);
  // An online copy of a won run counts only on a device that played in that run with a seat of its own.
  const wonCampaigns = campaigns.filter(
    (c) => c.status === "won" && c.pack === undefined && !isAdjustedCampaign(c) && countsForRun(c, saves),
  );
  return {
    wonScenarioIds: unique(wonSaves.map((s) => s.config.scenarioId)),
    // A Skirmish game is shorter: a win, but not an Expert win.
    wonExpertScenarioIds: unique(
      wonSaves
        .filter((s) => isExpert(s.config.difficulty) && !s.config.modes?.skirmish)
        .map((s) => s.config.scenarioId),
    ),
    wonCampaignIds: unique(wonCampaigns.map((c) => c.campaignId)),
    wonExpertCampaignIds: unique(
      wonCampaigns.filter((c) => c.modes?.campaign?.expertCampaign === true).map((c) => c.campaignId),
    ),
    ...(friendsWinTables.length > 0 ? { friendsWinTables } : {}),
  };
}

export function sameProgress(a: UnlockProgress, b: UnlockProgress): boolean {
  const key = (p: UnlockProgress): string =>
    [p.wonScenarioIds, p.wonExpertScenarioIds, p.wonCampaignIds, p.wonExpertCampaignIds, p.friendsWinTables ?? []]
      .map((l) => l.join(","))
      .join("|");
  return key(a) === key(b);
}

/** `progress` with one more win, for showing what a win just earned before storage has caught up. */
export function withWin(progress: UnlockProgress, scenarioId: string, difficulty: string): UnlockProgress {
  return {
    ...progress,
    wonScenarioIds: unique([...progress.wonScenarioIds, scenarioId]),
    wonExpertScenarioIds: isExpert(difficulty)
      ? unique([...progress.wonExpertScenarioIds, scenarioId])
      : progress.wonExpertScenarioIds,
  };
}

const PACK_CYCLES: ReadonlyMap<string, string> = new Map(POOL_HERO_SHELF_PACKS.map((p) => [p.code, p.cycleId]));

/** The wave a scenario belongs to, by its pack. */
export const scenarioCycleOf = (scenario: Pick<Scenario, "packCode">): string | undefined =>
  PACK_CYCLES.get(scenario.packCode as string);

/** Each pool scenario's wave, by scenario id. */
const POOL_SCENARIO_CYCLES = new Map(POOL_SCENARIOS.map((s) => [s.id as string, scenarioCycleOf(s)]));

/** The wave a hero belongs to, by its identity card. */
export const heroCycleOf = (identityCardId: string): string | undefined =>
  CARDS_BY_ID.get(identityCardId)?.cycleId as string | undefined;

/**
 * "Rhino", or "Norman Osborn (Risky Business)" when the scenario isn't named for its villain. A scenario name that
 * already contains the villain ("Registration: Iron Man") adds nothing, so the villain stands alone.
 */
export function villainLabelOf(scenarioId: string): string {
  const scenario = POOL_SCENARIOS.find((s) => (s.id as string) === scenarioId);
  if (!scenario) return scenarioId;
  const villain = CARDS_BY_ID.get(scenario.villainCardId as string)?.name ?? scenario.name;
  return scenario.name.toLowerCase().includes(villain.toLowerCase()) ? villain : `${villain} (${scenario.name})`;
}

const NAME_KEYS: Readonly<Record<string, MessageKey>> = {
  "Core Set": "unlock.name.core",
  "Wave 1": "unlock.name.wave1",
  "The Rise of Red Skull": "unlock.name.trors",
  "Galaxy's Most Wanted": "unlock.name.gmw",
  "The Galaxy's Most Wanted": "unlock.name.gmw2",
  "The Mad Titan's Shadow": "unlock.name.mts",
  "Sinister Motives": "unlock.name.sm",
  "Mutant Genesis": "unlock.name.mutgen",
  MojoMania: "unlock.name.mojo",
  "NeXt Evolution": "unlock.name.next",
  "Age of Apocalypse": "unlock.name.aoa",
  "Agents of S.H.I.E.L.D.": "unlock.name.aos",
  "Civil War": "unlock.name.cw",
  "Fear No Evil": "unlock.name.fne",
  Shadowland: "unlock.name.shadowland",
};

/** A wave or campaign box's name as the player's language prints it (the English one where there is none). */
export function localName(name: string, lang: CardLanguage = artLanguageNow()): string {
  const key = NAME_KEYS[name];
  return key === undefined ? name : t(key, undefined, lang);
}

/** A gate in words: "Beat Rhino", "Complete the Sinister Motives campaign". */
export function gateHintOf(gate: UnlockGate, lang: CardLanguage = artLanguageNow()): string {
  if (gate.kind === "scenarioWin") {
    return t("unlock.beat", { villain: villainLabelOf(gate.scenarioIds[0]!) }, lang);
  }
  // English prints "Complete The Rise of Red Skull campaign", not "the The Rise".
  return t(
    gate.campaign.startsWith("The ") ? "unlock.completeCampaignThe" : "unlock.completeCampaign",
    { campaign: localName(gate.campaign, lang) },
    lang,
  );
}

/** A gate in few words, for a locked tile: "Beat Rhino", "Finish Age of Apocalypse" (no leading "The"). */
export function gateShortOf(gate: UnlockGate): string {
  if (gate.kind === "scenarioWin") return gateHintOf(gate);
  const lang = artLanguageNow();
  return t("unlock.finish", {
    campaign: lang === "en" ? gate.campaign.replace(/^The /, "") : localName(gate.campaign, lang),
  });
}

export interface UnlockHero {
  readonly identityCardId: string;
  readonly name: string;
  readonly cycleId: string;
}

/** Every hero in the pool, once each (Captain Marvel has two precons), in pool order. */
export const UNLOCK_HEROES: readonly UnlockHero[] = (() => {
  const heroes: UnlockHero[] = [];
  const seen = new Set<string>();
  for (const deck of POOL_STARTER_DECKS) {
    const id = deck.identityCardId as string;
    if (seen.has(id)) continue;
    seen.add(id);
    const card = CARDS_BY_ID.get(id);
    heroes.push({
      identityCardId: id,
      name: card ? cardDisplayName(card) : id,
      cycleId: (card?.cycleId as string) ?? "",
    });
  }
  return heroes;
})();

const heroNameOf = (identityCardId: string): string =>
  UNLOCK_HEROES.find((h) => h.identityCardId === identityCardId)?.name ?? identityCardId;

export interface UnlockCampaign {
  readonly campaignId: string;
  readonly volume: number;
  readonly name: string;
  readonly cycleId: string;
}

/** Every campaign box on the unlock path, in Saga order. */
export const UNLOCK_CAMPAIGNS: readonly UnlockCampaign[] = UNLOCK_WAVES.flatMap((wave) =>
  [wave.campaignId, ...(wave.alsoCampaignIds ?? [])].flatMap((id) => {
    const volume = SAGA_VOLUMES.find((v) => v.campaignId === id);
    return volume
      ? [{ campaignId: volume.campaignId, volume: volume.number, name: volume.name, cycleId: wave.cycleId }]
      : [];
  }),
);

/**
 * The campaign box a scenario ships in, or undefined for a scenario pack (Green Goblin, The Wrecking Crew). A box's
 * scenarios carry its campaign id as their pack code (`unlocks.test.ts` keeps that true).
 */
export const boxOfScenario = (scenarioId: string): UnlockCampaign | undefined => {
  const scenario = POOL_SCENARIOS.find((s) => (s.id as string) === scenarioId);
  return scenario ? UNLOCK_CAMPAIGNS.find((c) => c.campaignId === (scenario.packCode as string)) : undefined;
};

/** Every scenario in a campaign box, in pool order. */
export const boxScenarioIds = (campaignId: string): readonly string[] =>
  POOL_SCENARIOS.filter((s) => (s.packCode as string) === campaignId).map((s) => s.id as string);

const waveOfCampaign = (campaignId: string): UnlockWave | undefined =>
  UNLOCK_WAVES.find((w) => w.campaignId === campaignId || w.alsoCampaignIds?.includes(campaignId));

const campaignNameOf = (campaignId: string): string =>
  SAGA_VOLUMES.find((v) => v.campaignId === campaignId)?.name ?? campaignId;

/** A scenario's display name for a lock or a confirm: its villain, with the scenario when they differ. */
export const scenarioNameOf = (scenarioId: string): string => villainLabelOf(scenarioId);

export interface WaveStatus {
  readonly wave: UnlockWave;
  /** The gate is met (or there is none): opened by play, not by a setting. */
  readonly earned: boolean;
  readonly unlocked: boolean;
  /** "Beat Rhino to unlock Wave 1" while locked; null once open. Worded in the language current when it is read. */
  readonly lockReason: string | null;
  /** `lockReason` in a given language, for a screen that wraps it in English text of its own. */
  lockReasonIn(lang: CardLanguage): string | null;
}

export interface PointsTally {
  readonly earned: number;
  readonly spent: number;
  readonly total: number;
}

export interface UnlocksInput {
  readonly progress: UnlockProgress;
  readonly prefs: UnlockPrefs;
  /** `?unlock=all`: everything open for this page load, never saved and never charged. */
  readonly devUnlockAll?: boolean;
  /**
   * Points the earned achievements add to what was earned by play (owner, 2026-10-20: A). Read from the save history by
   * `progression/progression.ts`; absent in the pure tests, where only firsts and campaigns count.
   */
  readonly achievementPoints?: number;
}

/** One answer to "may the player pick this?", for every screen that asks. */
export class Unlocks {
  readonly progress: UnlockProgress;
  readonly prefs: UnlockPrefs;
  readonly devUnlockAll: boolean;
  /** Champion points the earned achievements give, on top of the firsts and campaigns `progress` holds. */
  readonly achievementPoints: number;
  readonly #waves: ReadonlyMap<string, WaveStatus>;
  readonly #won: ReadonlySet<string>;

  /** The waves with something switched on under Free picks (`#switchedOnWaves`); null while play opens waves. */
  readonly #switchedOn: ReadonlySet<string | undefined> | null;

  constructor(input: UnlocksInput) {
    this.progress = input.progress;
    this.prefs = input.prefs;
    this.devUnlockAll = input.devUnlockAll ?? false;
    this.achievementPoints = input.achievementPoints ?? 0;
    const won = new Set(input.progress.wonScenarioIds);
    this.#won = won;
    const completed = new Set(input.progress.wonCampaignIds);
    this.#switchedOn = this.switchesDecide ? this.#switchedOnWaves() : null;
    const byHand = this.#switchedOn;
    this.#waves = new Map(
      UNLOCK_WAVES.map((wave): [string, WaveStatus] => {
        const gate = wave.gate;
        const earned =
          gate === null ||
          (gate.kind === "scenarioWin" ? gate.scenarioIds.some((id) => won.has(id)) : completed.has(gate.campaignId));
        // Under Free picks a win opens no wave: whatever has no switch (modular sets, box guides, a community deck's
        // cards) is open while anything in its wave is switched on, so what was earned stays open (#1833).
        const unlocked = this.everything || (byHand && gate ? byHand.has(wave.cycleId) : earned);
        return [
          wave.cycleId,
          {
            wave,
            earned,
            unlocked,
            // Read on demand, so a language switch rewords it.
            get lockReason() {
              return this.lockReasonIn(artLanguageNow());
            },
            lockReasonIn(lang: CardLanguage) {
              if (unlocked || !gate) return null;
              return byHand
                ? t("unlock.waveSwitchedOff", { name: localName(wave.name, lang) }, lang)
                : t("unlock.toUnlock", { hint: gateHintOf(gate, lang), name: localName(wave.name, lang) }, lang);
            },
          },
        ];
      }),
    );
  }

  /** The player opted in to official print-and-play content (`UnlockPrefs.officialPrintAndPlay`). Off by default. */
  get officialPrintAndPlay(): boolean {
    return this.prefs.officialPrintAndPlay === true;
  }

  /** The player chose Free picks (`UnlockPrefs.freePicks`): opening one thing by hand costs nothing. */
  get freePicks(): boolean {
    return this.prefs.freePicks === true;
  }

  /** Free picks is on, with what was earned on switches (`UnlockPrefs.freePicksSwitches`): only they open anything. */
  get switchesDecide(): boolean {
    return this.freePicks && this.prefs.freePicksSwitches !== undefined;
  }

  /** Whether Free picks has `key`'s switch on or off; undefined when it has none of its own (or Free picks is off). */
  #switchOf(key: string): boolean | undefined {
    return this.freePicks ? this.prefs.freePicksSwitches?.[key]?.on : undefined;
  }

  /** The waves of everything that is switched on. */
  #switchedOnWaves(): ReadonlySet<string | undefined> {
    const { heroIds, campaignIds, scenarioIds, freePicksSwitches = {} } = this.prefs;
    const listed = [...heroIds.map(heroKey), ...campaignIds.map(campaignKey), ...scenarioIds.map(scenarioKey)];
    const pressed = Object.keys(freePicksSwitches).filter((key) => freePicksSwitches[key]!.on);
    const waves = new Set<string | undefined>();
    for (const key of [...listed.filter((one) => freePicksSwitches[one]?.on !== false), ...pressed]) {
      const id = key.slice(key.indexOf(":") + 1);
      if (key === heroKey(id)) waves.add(heroCycleOf(id));
      else if (key === campaignKey(id)) waves.add(waveOfCampaign(id)?.cycleId);
      else waves.add(POOL_SCENARIO_CYCLES.get(id));
    }
    return waves;
  }

  /** Everything is open, by the setting or the dev param. */
  get everything(): boolean {
    return this.prefs.unlockAll || this.devUnlockAll;
  }

  waves(): readonly WaveStatus[] {
    return [...this.#waves.values()];
  }

  /**
   * Null when the wave is open. A cycle missing from `UNLOCK_WAVES` is treated as open rather than silently hiding
   * content; `unlocks.test.ts` keeps every pool wave listed.
   */
  waveLock(cycleId: string | undefined, lang: CardLanguage = artLanguageNow()): string | null {
    if (cycleId === undefined) return null;
    return this.#waves.get(cycleId)?.lockReasonIn(lang) ?? null;
  }

  /**
   * Why a campaign box is closed, naming the box itself: a wave's second box (MojoMania, in Mutant Genesis' wave)
   * opens with its wave, and says so in its own name rather than the wave's.
   */
  campaignHint(campaignId: string, lang: CardLanguage = artLanguageNow()): string | null {
    const wave = waveOfCampaign(campaignId);
    if (!wave) return null;
    const lock = this.waveLock(wave.cycleId, lang);
    if (!lock || !wave.gate) return lock;
    const name = localName(wave.campaignId === campaignId ? wave.name : campaignNameOf(campaignId), lang);
    return t("unlock.toUnlock", { hint: gateHintOf(wave.gate, lang), name }, lang);
  }

  /** Null when the scenario may be played: its wave is open, or it was opened on its own. */
  scenarioLock(scenario: Pick<Scenario, "id" | "packCode">, lang: CardLanguage = artLanguageNow()): string | null {
    if (this.scenarioManual(scenario.id as string)) return null;
    // A custom pack's scenario follows its pack's unlock (issue #734): open unless the player chose otherwise.
    const custom = customScenarioMode(scenario.id as string);
    if (custom !== null) {
      if (this.everything || customEarned(custom, this.progress.wonScenarioIds.length)) return null;
      return customLockText(custom, this.progress.wonScenarioIds.length, lang);
    }
    if (this.scenarioOpenByPlay(scenario.id as string)) return null;
    return this.#switchLock(lang) ?? this.waveLock(scenarioCycleOf(scenario), lang);
  }

  /** What opens something still closed while only its switch can (Free picks); null when play can, or all is open. */
  #switchLock(lang: CardLanguage): string | null {
    return this.switchesDecide && !this.everything ? t("unlock.switchedOff", undefined, lang) : null;
  }

  /** `scenarioLock` in few words, for a locked tile ("Beat Rhino", "Finish Age of Apocalypse"); null when playable. */
  scenarioLockShort(scenario: Pick<Scenario, "id" | "packCode">): string | null {
    if (this.scenarioLock(scenario) === null) return null;
    if (this.switchesDecide && customScenarioMode(scenario.id as string) === null) return t("unlock.switchedOffShort");
    const gate = this.#waves.get(scenarioCycleOf(scenario) ?? "")?.wave.gate;
    return gate ? gateShortOf(gate) : null;
  }

  /** The scenario's wave was opened by play. */
  scenarioEarned(scenarioId: string): boolean {
    const custom = customScenarioMode(scenarioId);
    if (custom !== null) return customEarned(custom, this.progress.wonScenarioIds.length);
    const scenario = POOL_SCENARIOS.find((s) => (s.id as string) === scenarioId);
    const cycleId = scenario ? scenarioCycleOf(scenario) : undefined;
    return cycleId === undefined || (this.#waves.get(cycleId)?.earned ?? true);
  }

  /**
   * Play keeps the scenario open, whatever its switch says: its wave was earned. Under Free picks play opens nothing, so
   * only what has no switch is (the Core Set, a custom pack's own unlock).
   */
  scenarioOpenByPlay(scenarioId: string): boolean {
    if (!this.scenarioEarned(scenarioId)) return false;
    if (!this.switchesDecide || customScenarioMode(scenarioId) !== null) return true;
    const scenario = POOL_SCENARIOS.find((s) => (s.id as string) === scenarioId);
    return !this.#gated(scenario ? scenarioCycleOf(scenario) : undefined);
  }

  /** `scenarioOpenByPlay` for a hero. */
  heroOpenByPlay(identityCardId: string): boolean {
    if (!this.heroEarned(identityCardId)) return false;
    if (!this.switchesDecide || customHeroMode(identityCardId) !== null) return true;
    return !this.#gated(heroCycleOf(identityCardId));
  }

  /** `scenarioOpenByPlay` for a campaign. */
  campaignOpenByPlay(campaignId: string): boolean {
    return (
      this.campaignEarned(campaignId) && !(this.switchesDecide && this.#gated(waveOfCampaign(campaignId)?.cycleId))
    );
  }

  /** Whether the wave is on the unlock path and not always open, so its content has switches. */
  #gated(cycleId: string | undefined): boolean {
    const wave = UNLOCK_WAVES.find((w) => w.cycleId === cycleId);
    return wave !== undefined && wave.gate !== null;
  }

  /** Opened by play: the hero's wave cast it from the start, or its villain has been beaten. */
  heroEarned(identityCardId: string): boolean {
    const custom = customHeroMode(identityCardId);
    if (custom !== null) return customEarned(custom, this.progress.wonScenarioIds.length);
    const wave = this.#waveOfHero(identityCardId);
    if (!wave) return true;
    const reward = wave.heroRewards.find((r) => r.identityCardId === identityCardId);
    if (reward) return this.#won.has(reward.scenarioId);
    return this.#waves.get(wave.cycleId)?.earned ?? true;
  }

  /** How a hero is opened by play: "Beat Ultron", "Beat Rhino", or null for an always-open Core hero. */
  heroHint(identityCardId: string, lang: CardLanguage = "en"): string | null {
    const wave = this.#waveOfHero(identityCardId);
    if (!wave || wave.gate === null) return null;
    const reward = wave.heroRewards.find((r) => r.identityCardId === identityCardId);
    return reward
      ? t("unlock.beat", { villain: villainLabelOf(reward.scenarioId) }, lang)
      : gateHintOf(wave.gate, lang);
  }

  /** Opened by hand: the scenario's own switch. */
  scenarioManual(scenarioId: string): boolean {
    return this.#switchOf(scenarioKey(scenarioId)) ?? this.prefs.scenarioIds.includes(scenarioId);
  }

  /** Opened by hand: one hero's switch, its campaign's switch, or everything. */
  heroManual(identityCardId: string): boolean {
    if (this.everything) return true;
    const own = this.#switchOf(heroKey(identityCardId));
    if (own !== undefined) return own;
    if (this.prefs.heroIds.includes(identityCardId)) return true;
    const wave = this.#waveOfHero(identityCardId);
    const cast = wave && wave.starterHeroIds !== "all" ? wave.starterHeroIds : [];
    return wave?.campaignId !== undefined && this.#campaignSwitchedOn(wave.campaignId) && cast.includes(identityCardId);
  }

  /** Null when the hero may sit at a table; otherwise what opens it. */
  heroLock(identityCardId: string, lang: CardLanguage = artLanguageNow()): string | null {
    // An installed custom pack's hero is not on the waves' unlock path. It seats whenever the pack is installed, unless
    // the player turned off "Custom content starts unlocked" and its creator asked for points or wins (issue #734).
    if (isCustomCardCode(identityCardId)) {
      if (this.heroEarned(identityCardId) || this.heroManual(identityCardId)) return null;
      return customLockText(customHeroMode(identityCardId) ?? "points", this.progress.wonScenarioIds.length, lang);
    }
    if (this.heroOpenByPlay(identityCardId) || this.heroManual(identityCardId)) return null;
    const waveLock = this.#switchLock(lang) ?? this.waveLock(heroCycleOf(identityCardId), lang);
    if (waveLock) return waveLock;
    return t(
      "unlock.toUnlock",
      {
        hint: this.heroHint(identityCardId, lang) ?? t("unlock.playOn", undefined, lang),
        name: heroNameOf(identityCardId),
      },
      lang,
    );
  }

  /** `heroLock` in few words, for a one-line tile, where only the hero's own switch opens it; null otherwise. */
  heroLockShort(identityCardId: string): string | null {
    if (!this.switchesDecide || isCustomCardCode(identityCardId) || this.heroLock(identityCardId) === null) return null;
    return t("unlock.switchedOffShort");
  }

  /** `heroLock` for a deck: only a preconstructed deck is ever locked; an imported or built deck always seats. */
  deckLock(
    deck: { readonly identityCardId: string; readonly source: { readonly kind: string } },
    lang: CardLanguage = artLanguageNow(),
  ): string | null {
    return deck.source.kind === "precon" ? this.heroLock(deck.identityCardId, lang) : null;
  }

  /** The campaign's wave was opened by play. */
  campaignEarned(campaignId: string): boolean {
    const wave = waveOfCampaign(campaignId);
    return wave === undefined || (this.#waves.get(wave.cycleId)?.earned ?? true);
  }

  /** Opened by hand, which also skips the Saga's win-the-volume-before order. */
  campaignManual(campaignId: string): boolean {
    return this.everything || this.#campaignSwitchedOn(campaignId);
  }

  #campaignSwitchedOn(campaignId: string): boolean {
    return this.#switchOf(campaignKey(campaignId)) ?? this.prefs.campaignIds.includes(campaignId);
  }

  /** Null when the campaign box's wave is open. The Saga's own volume order still applies unless opened by hand. */
  campaignLock(campaignId: string, lang: CardLanguage = artLanguageNow()): string | null {
    if (this.campaignManual(campaignId)) return null;
    const wave = waveOfCampaign(campaignId);
    if (wave && !this.campaignOpenByPlay(campaignId) && this.switchesDecide) return this.#switchLock(lang);
    return wave ? this.waveLock(wave.cycleId, lang) : null;
  }

  /** The campaign's Free picks switch is off: no run of it may be started, one already finished included (#1833). */
  campaignClosed(campaignId: string): boolean {
    return this.switchesDecide && this.campaignLock(campaignId) !== null;
  }

  /** Whether the player has the points `target` costs. Spending never takes the total below zero. */
  canAfford(target: UnlockTarget): boolean {
    const cost = this.chargesFor(target).reduce((sum, charge) => sum + charge.points, 0);
    return cost === 0 || cost <= this.points().total;
  }

  /** Champion points: earned by wins, less what opening things by hand has cost. */
  points(): PointsTally {
    const p = this.progress;
    const earned =
      p.wonScenarioIds.length * POINTS.firstWin +
      p.wonExpertScenarioIds.length * POINTS.firstExpertWin +
      p.wonCampaignIds.length * POINTS.campaign +
      p.wonExpertCampaignIds.length * POINTS.expertCampaign +
      (p.friendsWinTables ?? []).reduce((sum, size) => sum + friendsWinPoints(size), 0) +
      this.achievementPoints;
    const spent = this.prefs.charges.reduce((sum, charge) => sum + charge.points, 0);
    return { earned, spent, total: earned - spent };
  }

  /** Where the earned points came from, one line per source, for the Unlocks header. */
  pointsSources(): readonly { readonly label: string; readonly points: number }[] {
    const p = this.progress;
    return [
      ...p.wonScenarioIds.map((id) => ({
        label: t("unlock.src.firstWin", { name: villainLabelOf(id) }),
        points: POINTS.firstWin,
      })),
      ...p.wonExpertScenarioIds.map((id) => ({
        label: t("unlock.src.firstExpert", { name: villainLabelOf(id) }),
        points: POINTS.firstExpertWin,
      })),
      ...p.wonCampaignIds.map((id) => ({
        label: t("unlock.src.campaign", { name: localName(campaignNameOf(id)) }),
        points: POINTS.campaign,
      })),
      ...p.wonExpertCampaignIds.map((id) => ({
        label: t("unlock.src.expertCampaign", { name: localName(campaignNameOf(id)) }),
        points: POINTS.expertCampaign,
      })),
      ...(p.friendsWinTables ?? []).map((size) => ({
        label: t("unlock.src.friends", { size }),
        points: friendsWinPoints(size),
      })),
      ...(this.achievementPoints > 0 ? [{ label: t("unlock.src.achievements"), points: this.achievementPoints }] : []),
    ];
  }

  /**
   * The charges opening `target` by hand would add: nothing already earned by play, already open by hand, or
   * already paid for once. "Everything" charges each locked hero and campaign separately, so a later single switch
   * of something it covered is free.
   */
  chargesFor(target: UnlockTarget): readonly UnlockCharge[] {
    // Free picks: the player chooses what to open, and nothing is charged for it (issue #1302).
    if (this.freePicks) return [];
    const paid = new Set(this.prefs.charges.map((c) => c.id));
    const hero = (id: string): UnlockCharge[] =>
      this.heroEarned(id) || paid.has(heroKey(id)) ? [] : [{ id: heroKey(id), points: POINTS.unlockHero }];
    const campaign = (id: string): UnlockCharge[] =>
      this.campaignEarned(id) || paid.has(campaignKey(id))
        ? []
        : [{ id: campaignKey(id), points: POINTS.unlockCampaign }];
    const scenario = (id: string): UnlockCharge[] =>
      this.scenarioEarned(id) || paid.has(scenarioKey(id))
        ? []
        : [{ id: scenarioKey(id), points: POINTS.unlockScenario }];
    switch (target.kind) {
      case "hero":
        return hero(target.identityCardId);
      case "campaign":
        return campaign(target.campaignId);
      case "scenario":
        return scenario(target.scenarioId);
      case "everything":
        // Free: Unlock everything is the way out of points altogether, not a purchase.
        return [];
    }
  }

  /**
   * The charges opening a whole campaign box by hand would add (issue #1336): the campaign and each of its scenarios,
   * less what is already open or paid for. A scenario stays on its own switch; this is the prompt's "whole campaign".
   */
  chargesForBox(campaignId: string): readonly UnlockCharge[] {
    const targets: UnlockTarget[] = [
      // Already open by hand (by a free pick, say): nothing to charge for it again.
      ...(this.prefs.campaignIds.includes(campaignId) ? [] : [{ kind: "campaign", campaignId } as const]),
      ...boxScenarioIds(campaignId)
        .filter((id) => !this.prefs.scenarioIds.includes(id))
        .map((scenarioId): UnlockTarget => ({ kind: "scenario", scenarioId })),
    ];
    const charges = new Map<string, UnlockCharge>();
    for (const target of targets) for (const charge of this.chargesFor(target)) charges.set(charge.id, charge);
    return [...charges.values()];
  }

  /** Whether the player has the points the whole box costs; nothing left to pay is always affordable. */
  canAffordBox(campaignId: string): boolean {
    const cost = this.chargesForBox(campaignId).reduce((sum, charge) => sum + charge.points, 0);
    return cost === 0 || cost <= this.points().total;
  }

  /** Whether opening the whole box would open anything a scenario's own switch doesn't: the campaign or another scenario. */
  boxAddsMore(campaignId: string, scenarioId: string): boolean {
    if (this.everything) return false;
    const campaignShut = !this.campaignOpenByPlay(campaignId) && !this.campaignManual(campaignId);
    return (
      campaignShut ||
      boxScenarioIds(campaignId).some(
        (id) => id !== scenarioId && !this.scenarioOpenByPlay(id) && !this.scenarioManual(id),
      )
    );
  }

  #waveOfHero(identityCardId: string): UnlockWave | undefined {
    const cycleId = heroCycleOf(identityCardId);
    return UNLOCK_WAVES.find((w) => w.cycleId === cycleId);
  }
}

/** The heroes a campaign's own switch seats: its box's cast. */
const campaignCastIds = (campaignId: string): readonly string[] => {
  const wave = UNLOCK_WAVES.find((w) => w.campaignId === campaignId);
  return wave && wave.starterHeroIds !== "all" ? wave.starterHeroIds : [];
};

/**
 * The prefs with everything play has opened put on a switch of its own, on, for Free picks
 * (`UnlockPrefs.freePicksSwitches`): from then on a switch can close any of it, and a win opens nothing. What was opened
 * by hand already has its switch. Returns the same prefs when there is nothing to do; call it only once progress has
 * been read, since before that nothing looks earned.
 */
export function withEarnedSwitches(unlocks: Unlocks): UnlockPrefs {
  const prefs = unlocks.prefs;
  if (!unlocks.freePicks || unlocks.switchesDecide) return prefs;
  const gated = new Set(UNLOCK_WAVES.filter((wave) => wave.gate !== null).map((wave) => wave.cycleId));
  const keys = [
    ...UNLOCK_CAMPAIGNS.filter((c) => unlocks.campaignEarned(c.campaignId)).map((c) => campaignKey(c.campaignId)),
    ...UNLOCK_HEROES.filter((h) => gated.has(h.cycleId) && unlocks.heroEarned(h.identityCardId)).map((h) =>
      heroKey(h.identityCardId),
    ),
    ...POOL_SCENARIOS.map((s) => ({ id: s.id as string, cycleId: scenarioCycleOf(s) ?? "" }))
      .filter((s) => gated.has(s.cycleId) && unlocks.scenarioEarned(s.id))
      .map((s) => scenarioKey(s.id)),
  ];
  return { ...prefs, freePicksSwitches: Object.fromEntries(keys.map((key) => [key, { on: true, at: 0 }])) };
}

/** `prefs` with these switches pressed under Free picks; unchanged while it is off. */
function withSwitches(prefs: UnlockPrefs, keys: readonly string[], on: boolean): UnlockPrefs {
  if (!prefs.freePicks || !prefs.freePicksSwitches) return prefs;
  const switches = prefs.freePicksSwitches;
  // Always later than the press it replaces, which may be from a device whose clock runs ahead: a sync keeps the latest.
  const after = (key: string) => Math.max(Date.now(), (switches[key]?.at ?? 0) + 1);
  const pressed = Object.fromEntries(keys.map((key) => [key, { on, at: after(key) }]));
  return { ...prefs, freePicksSwitches: { ...switches, ...pressed } };
}

/** The switches a target's own switch turns with it: a campaign brings its cast. */
function switchKeysOf(target: UnlockTarget): readonly string[] {
  switch (target.kind) {
    case "hero":
      return [heroKey(target.identityCardId)];
    case "campaign":
      return [campaignKey(target.campaignId), ...campaignCastIds(target.campaignId).map(heroKey)];
    case "scenario":
      return [scenarioKey(target.scenarioId)];
    case "everything":
      return [];
  }
}

/** `prefs` with `target` switched on and what it costs added to its charges; unchanged if it can't be afforded. */
export function unlockByHand(unlocks: Unlocks, target: UnlockTarget): UnlockPrefs {
  // Points are spent, never borrowed: something the player can't afford stays locked.
  if (!unlocks.canAfford(target)) return unlocks.prefs;
  const prefs = withSwitches(unlocks.prefs, switchKeysOf(target), true);
  const charges = [...prefs.charges, ...unlocks.chargesFor(target)];
  switch (target.kind) {
    case "hero":
      return { ...prefs, charges, heroIds: unique([...prefs.heroIds, target.identityCardId]) };
    case "campaign":
      return { ...prefs, charges, campaignIds: unique([...prefs.campaignIds, target.campaignId]) };
    case "scenario":
      return { ...prefs, charges, scenarioIds: unique([...prefs.scenarioIds, target.scenarioId]) };
    case "everything":
      return { ...prefs, charges, unlockAll: true };
  }
}

/**
 * `prefs` with a whole campaign box opened by hand (issue #1336): the campaign, with its cast, and every one of its
 * scenarios on its own switch, charged once for each; unchanged if it can't be afforded.
 */
export function unlockBoxByHand(unlocks: Unlocks, campaignId: string): UnlockPrefs {
  if (!unlocks.canAffordBox(campaignId)) return unlocks.prefs;
  const scenarioIds = boxScenarioIds(campaignId);
  const keys = [...switchKeysOf({ kind: "campaign", campaignId }), ...scenarioIds.map(scenarioKey)];
  const prefs = withSwitches(unlocks.prefs, keys, true);
  return {
    ...prefs,
    charges: [...prefs.charges, ...unlocks.chargesForBox(campaignId)],
    campaignIds: unique([...prefs.campaignIds, campaignId]),
    scenarioIds: unique([...prefs.scenarioIds, ...scenarioIds]),
  };
}

/** `prefs` with `target` switched off. Nothing is refunded. */
export function relock(before: UnlockPrefs, target: UnlockTarget): UnlockPrefs {
  const prefs = withSwitches(before, switchKeysOf(target), false);
  switch (target.kind) {
    case "hero":
      return { ...prefs, heroIds: prefs.heroIds.filter((id) => id !== target.identityCardId) };
    case "campaign": {
      // Under Free picks it closes its cast too, one opened alone included, which must not come back with Free picks off.
      const closed = prefs.freePicksSwitches ? campaignCastIds(target.campaignId) : [];
      return {
        ...prefs,
        campaignIds: prefs.campaignIds.filter((id) => id !== target.campaignId),
        heroIds: prefs.heroIds.filter((id) => !closed.includes(id)),
      };
    }
    case "scenario":
      return { ...prefs, scenarioIds: prefs.scenarioIds.filter((id) => id !== target.scenarioId) };
    case "everything":
      return { ...prefs, unlockAll: false };
  }
}

/** What a step of progress opened, for the Game over screen's "Unlocked" line. */
export interface UnlockNews {
  readonly points: number;
  /** Wave names, then hero names, then campaign names — only what play opened, not what a switch already had. */
  readonly unlocked: readonly string[];
}

export function newsBetween(before: Unlocks, after: Unlocks): UnlockNews {
  // With everything open (the setting, or `?unlock=all`) points read as off and nothing is "unlocked" by a win:
  // the screen must not announce points or unlocks the player was never going to be charged or gated by.
  if (after.everything) return { points: 0, unlocked: [] };
  const points = after.points().earned - before.points().earned;
  // Under Free picks a win still pays, but opens nothing (issue #1833).
  if (after.switchesDecide) return { points, unlocked: [] };
  const waves = after
    .waves()
    .filter((w) => w.earned && !before.waves().find((b) => b.wave.cycleId === w.wave.cycleId)?.earned)
    .map((w) => w.wave.name);
  const heroes = UNLOCK_HEROES.filter(
    (h) => after.heroEarned(h.identityCardId) && !before.heroEarned(h.identityCardId),
  ).map((h) => h.name);
  return { points, unlocked: [...waves, ...heroes] };
}

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const switchesFrom = (stored: Record<string, unknown>): Record<string, FreePicksSwitch> =>
  Object.fromEntries(
    Object.entries(stored).flatMap(([key, one]) =>
      isRecord(one) && typeof one.on === "boolean"
        ? [[key, { on: one.on, at: typeof one.at === "number" && Number.isFinite(one.at) ? one.at : 0 }]]
        : [],
    ),
  );

/** Reads a stored preferences value defensively: anything malformed falls back to the defaults. */
export function parseUnlockPrefs(raw: string | null): UnlockPrefs {
  if (!raw) return DEFAULT_UNLOCK_PREFS;
  try {
    const value = JSON.parse(raw) as Record<string, unknown>;
    const charges = Array.isArray(value.charges)
      ? value.charges.filter(
          (c): c is UnlockCharge =>
            typeof c === "object" &&
            c !== null &&
            typeof (c as UnlockCharge).id === "string" &&
            typeof (c as UnlockCharge).points === "number",
        )
      : [];
    return {
      unlockAll: value.unlockAll === true,
      ...(value.officialPrintAndPlay === true ? { officialPrintAndPlay: true as const } : {}),
      ...(value.freePicks === true ? { freePicks: true as const } : {}),
      ...(typeof value.freePicksAt === "number" && Number.isFinite(value.freePicksAt)
        ? { freePicksAt: value.freePicksAt }
        : {}),
      ...(value.freePicks === true && isRecord(value.freePicksSwitches)
        ? { freePicksSwitches: switchesFrom(value.freePicksSwitches) }
        : {}),
      heroIds: strings(value.heroIds),
      campaignIds: strings(value.campaignIds),
      scenarioIds: strings(value.scenarioIds),
      charges: value.version === UNLOCK_PREFS_VERSION ? charges.map((c) => ({ id: c.id, points: c.points })) : [],
    };
  } catch {
    return DEFAULT_UNLOCK_PREFS;
  }
}

/** `?unlock=all` in a page's query string. */
export function devUnlockAllFrom(search: string): boolean {
  return new URLSearchParams(search).get("unlock") === "all";
}
