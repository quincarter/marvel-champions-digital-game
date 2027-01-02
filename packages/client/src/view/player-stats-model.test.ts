import { describe, expect, test } from "vitest";
import { loadCardNames, resetCardNamesForTest } from "./card-names.js";
import type { SessionConfig } from "../engine/host.js";
import { SAVE_SCHEMA, type SaveMeta } from "../engine/game-storage.js";
import type { GameSummary, SeatSummary } from "../engine/game-summary.js";
import {
  STATS_POOL,
  topOfSection,
  withinPool,
  playerStatsOf,
  type StatRow,
  type StatsNames,
  type StatsSection,
} from "./player-stats-model.js";

const CARDS: Record<string, { name: string; type: string; aspect?: string }> = {
  spidey: { name: "Spider-Man", type: "hero_identity" },
  cap: { name: "Captain America", type: "hero_identity" },
  webs: { name: "Web-Shooter", type: "upgrade", aspect: "hero:spidey" },
  aunt: { name: "Aunt May", type: "ally", aspect: "hero:spidey" },
  tac: { name: "Tackle", type: "event", aspect: "aggression" },
  bot: { name: "Interrogation Room", type: "support", aspect: "justice" },
  pss: { name: "Hall of Heroes", type: "player_side_scheme", aspect: "basic" },
  put: { name: "Helicarrier", type: "support", aspect: "basic" },
  energy: { name: "Energy", type: "resource", aspect: "basic" },
  sideA: { name: "Breakin' & Takin'", type: "side_scheme" },
  sideB: { name: "Crowd Control", type: "side_scheme" },
};

const NAMES: StatsNames = {
  cardName: (id) => CARDS[id]?.name,
  cardType: (id) => CARDS[id]?.type,
  cardAspect: (id) => CARDS[id]?.aspect,
  scenarioName: (id) => ({ rhino: "Rhino", klaw: "Klaw" })[id],
  starterDeck: (id) => (id === "spidey-justice" ? { identityCardId: "spidey", aspects: ["justice"] } : undefined),
};

const CONFIG: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "spidey-justice" }],
  seed: 1,
};

let nextId = 0;
const meta = (overrides: Partial<SaveMeta> = {}): SaveMeta => ({
  id: `g${nextId++}`,
  schema: SAVE_SCHEMA,
  config: CONFIG,
  createdAt: 1,
  updatedAt: nextId,
  status: "won",
  round: 5,
  commandCount: 10,
  outcome: { result: "win", reason: "villainDefeated" },
  campaignId: null,
  campaignNodeId: null,
  ...overrides,
});

const seat = (overrides: Partial<SeatSummary> = {}): SeatSummary => ({
  identityCardId: "spidey",
  aspects: ["justice"],
  deck: ["webs", "aunt", "bot", "energy", "tac"],
  plays: { webs: 1, aunt: 2 },
  activations: { webs: 3, bot: 1 },
  entered: {},
  damage: 10,
  thwart: 6,
  defeated: false,
  ...overrides,
});

const summary = (overrides: Partial<GameSummary> = {}): GameSummary => ({
  lossReason: null,
  heroesDefeated: 0,
  winners: [],
  alliesPlayed: 0,
  seats: [seat()],
  villains: ["Rhino"],
  sideSchemes: { seen: { sideA: 1 }, defeated: { sideA: 1 } },
  ...overrides,
});

const loss = (reason: "schemeCompleted" | "playersDefeated", extra: Partial<SaveMeta> = {}): SaveMeta =>
  meta({
    status: "lost",
    outcome: { result: "loss", reason: reason === "schemeCompleted" ? "mainSchemeCompleted" : "allPlayersDefeated" },
    summary: summary({ lossReason: reason, heroesDefeated: reason === "playersDefeated" ? 1 : 0 }),
    ...extra,
  });

const section = (sections: readonly StatsSection[], id: string): StatsSection => sections.find((s) => s.id === id)!;
const row = (s: StatsSection, id: string): Extract<StatRow, { kind: "stat" }> =>
  s.rows.find((r) => r.id === id) as Extract<StatRow, { kind: "stat" }>;

test("Matchups: every finished game on the pool's axes, none before the first game", () => {
  expect(playerStatsOf([], NAMES).matchups).toBeNull();
  const names: StatsNames = {
    ...NAMES,
    matchupAxes: () => ({
      scenarios: [
        { id: "rhino", name: "Rhino" },
        { id: "klaw", name: "Klaw" },
      ],
      heroes: [
        { id: "spidey", name: "Spider-Man" },
        { id: "cap", name: "Captain America" },
      ],
      modulars: [{ id: "bomb", name: "Bomb Scare" }],
    }),
  };
  const expert = { ...CONFIG, difficulty: "expert" as const, modularSetIds: ["bomb"] };
  const stats = playerStatsOf(
    [
      meta({ config: expert }),
      meta({ config: { ...CONFIG, modularSetIds: ["bomb"] }, status: "lost" }),
      meta({ config: { ...CONFIG, scenarioId: "klaw" }, status: "abandoned" }),
    ],
    names,
  );
  expect(stats.matchups?.heroes.columns.map((c) => c.id)).toEqual(["spidey", "cap"]);
  expect(stats.matchups?.heroes.cells).toEqual([{ row: 0, column: 0, wins: { expert: 1 }, losses: 1 }]);
  expect(stats.matchups?.modulars.cells).toEqual([{ row: 0, column: 0, wins: { expert: 1 }, losses: 1 }]);
});

test("the Modular sets section counts a nemesis set taken as a modular set (#1559), kept apart in the config", () => {
  const names: StatsNames = {
    ...NAMES,
    scenarioModulars: () => ["bomb"],
    setName: (id) => ({ bomb: "Bomb Scare", iron_man_nemesis: "Iron Man" })[id],
  };
  // The nemesis set rides beside one counted pick, and alone in place of the count.
  const stats = playerStatsOf(
    [
      meta({ config: { ...CONFIG, modularSetIds: ["bomb"], nemesisModularSetIds: ["iron_man_nemesis"] } }),
      meta({ config: { ...CONFIG, modularSetIds: [], nemesisModularSetIds: ["iron_man_nemesis"] }, status: "lost" }),
    ],
    names,
  );
  const encounter = section(stats.sections, "encounter");
  expect(encounter.count).toBe("2 modular sets");
  expect(row(encounter, "enc:modular").value).toBe("Iron Man");
  expect(row(encounter, "enc:set:iron_man_nemesis")).toMatchObject({ value: "1–1", detail: "2 games · 50% won" });
  expect(row(encounter, "enc:set:bomb")).toMatchObject({ value: "1–0" });
});

test("Matchups follow the filter chips", () => {
  const stats = playerStatsOf(
    [meta({ config: { ...CONFIG, difficulty: "expert" } }), meta({ status: "lost" })],
    NAMES,
    { difficulty: "expert" },
  );
  expect(stats.matchups?.heroes.cells).toEqual([{ row: 0, column: 0, wins: { expert: 1 }, losses: 0 }]);
});

describe("playerStatsOf: which games count", () => {
  test("no games: an overview with nothing in it, and no other sections", () => {
    const stats = playerStatsOf([], NAMES);
    expect(stats.header.rate).toBe("No games yet");
    expect(stats.sections.map((s) => s.id)).toEqual(["overview"]);
  });

  test("wins and losses count; a game in play, a guided game and a concession do not", () => {
    const stats = playerStatsOf(
      [
        meta({ summary: summary() }),
        loss("schemeCompleted"),
        meta({ status: "active", outcome: null }),
        meta({ guided: { kind: "tutorial" } as never }),
        meta({ status: "abandoned", outcome: { result: "conceded", reason: "conceded" } as never }),
      ],
      NAMES,
    );
    expect(stats.header.record).toBe("1–1");
    expect(stats.header.rate).toBe("50% win rate");
    const spanish = playerStatsOf([meta()], NAMES, {}, "es").header.played;
    expect(spanish).toBe("1 partida jugada");
    expect(row(section(stats.sections, "overview"), "ov:conceded").value).toBe("1");
  });

  test("an older save without card numbers counts toward the record and says it is left out of the card lists", () => {
    const stats = playerStatsOf([meta(), meta({ summary: summary() })], NAMES);
    const overview = section(stats.sections, "overview");
    expect(overview.rows.find((r) => r.id === "ov:older")).toBeDefined();
    // The older save's hero still comes from its starter deck.
    expect(row(section(stats.sections, "heroes"), "hero:spidey").value).toBe("2–0");
  });
});

describe("playerStatsOf: streaks and losses", () => {
  test("the best streak and the current one follow the order games finished in", () => {
    const stats = playerStatsOf([meta(), meta(), meta(), loss("schemeCompleted"), meta()], NAMES);
    expect(stats.header.streak).toBe("Best streak 3 · Current: 1 win");
  });

  test("how you lose splits scheme losses from wiped tables", () => {
    const stats = playerStatsOf([loss("schemeCompleted"), loss("schemeCompleted"), loss("playersDefeated")], NAMES);
    const losses = row(section(stats.sections, "overview"), "ov:losses");
    expect(losses.value).toBe("67% scheme");
    expect(losses.detail).toContain("1 to every hero falling");
  });
});

describe("playerStatsOf: why games were lost", () => {
  const wiped = (defeatedBy?: NonNullable<GameSummary["defeatedBy"]>): SaveMeta =>
    loss("playersDefeated", {
      summary: summary({ lossReason: "playersDefeated", ...(defeatedBy ? { defeatedBy } : {}) }),
    });
  const games = [
    meta({ summary: summary() }),
    loss("schemeCompleted", { summary: summary({ lossReason: "schemeCompleted" }) }),
    wiped("villainAttack"),
    wiped("villainAttack"),
    wiped("minionAttack"),
    wiped("encounterCard"),
    wiped(),
  ];

  test("each villain, hero and modular set breaks its losses down, in one order", () => {
    const stats = playerStatsOf(
      games.map((game) => ({ ...game, config: { ...game.config, modularSetIds: ["bomb"] } })),
      NAMES,
    );
    const expected = [
      { cause: "scheme", label: "Scheme", count: 1 },
      { cause: "villain", label: "Villain", count: 2 },
      { cause: "minions", label: "Minions", count: 1 },
      { cause: "encounter", label: "Encounter cards", count: 1 },
      { cause: "unknown", label: "Unknown", count: 1 },
    ];
    expect(row(section(stats.sections, "villains"), "villain:Rhino").losses).toEqual(expected);
    expect(row(section(stats.sections, "heroes"), "hero:spidey").losses).toEqual(expected);
    const encounter = row(section(stats.sections, "encounter"), "enc:set:bomb");
    expect(encounter.losses).toEqual(expected);
  });

  test("the win rate is on the row, and a row without losses has no bar", () => {
    const stats = playerStatsOf([meta({ summary: summary() })], NAMES);
    const rhino = row(section(stats.sections, "villains"), "villain:Rhino");
    expect(rhino.detail).toContain("100% won");
    expect(rhino.losses).toBeUndefined();
  });

  test("Why you lose names the biggest cause among the games shown", () => {
    const stats = playerStatsOf(games, NAMES);
    const why = row(section(stats.sections, "villains"), "villain:why");
    expect(why.value).toBe("Villain attacks");
    expect(why.detail).toBe("33% of 6 losses");
  });

  test("a scenario's own loss is Other; a game with no summary that lost to the wipe is Unknown", () => {
    const own = meta({
      status: "lost",
      outcome: { result: "loss", reason: "cardAbility", sourceInstanceId: "x" as never },
      summary: summary({ lossReason: "other" }),
    });
    const old = meta({ status: "lost", outcome: { result: "loss", reason: "allPlayersDefeated" } });
    const losses = row(section(playerStatsOf([own, old], NAMES).sections, "villains"), "villain:why").losses;
    expect(losses?.map((part) => [part.cause, part.count])).toEqual([
      ["other", 1],
      ["unknown", 1],
    ]);
  });
});

describe("playerStatsOf: villains", () => {
  test("most faced, beaten by most, and won by scheme or by a wiped table", () => {
    const klaw = { ...CONFIG, scenarioId: "klaw" };
    const klawLoss = (reason: "schemeCompleted" | "playersDefeated") =>
      loss(reason, { config: klaw, summary: summary({ lossReason: reason, villains: ["Klaw"] }) });
    const stats = playerStatsOf(
      [
        meta({ summary: summary() }),
        meta({ summary: summary() }),
        meta(),
        klawLoss("playersDefeated"),
        klawLoss("playersDefeated"),
      ],
      NAMES,
    );
    const villains = section(stats.sections, "villains");
    expect(row(villains, "villain:favorite").value).toBe("Rhino");
    expect(row(villains, "villain:nemesis").value).toBe("Klaw");
    expect(row(villains, "villain:wiped").value).toBe("Klaw");
    expect(villains.rows.find((r) => r.id === "villain:scheme")).toBeUndefined();
    // An old save keyed by its scenario's name lands with the new ones keyed by the villain's.
    expect(row(villains, "villain:Rhino").value).toBe("3–0");
  });
});

describe("playerStatsOf: villains named two ways", () => {
  test("an older save named by its scenario and a newer one named by its villains share one row", () => {
    const crew = { ...CONFIG, scenarioId: "crew" };
    const stats = playerStatsOf(
      [
        meta({ config: crew, updatedAt: 1 }),
        meta({ config: crew, updatedAt: 9, summary: summary({ villains: ["Wrecker", "Thunderball"] }) }),
      ],
      NAMES,
    );
    const villains = section(stats.sections, "villains");
    expect(row(villains, "villain:Wrecker & Thunderball").value).toBe("2–0");
    expect(villains.rows.filter((r) => r.id.startsWith("villain:") && r.id !== "villain:favorite")).toHaveLength(1);
  });
});

describe("playerStatsOf: side schemes", () => {
  test("seen most, hardest to clear, and a row per scheme", () => {
    const stats = playerStatsOf(
      [
        meta({ summary: summary({ sideSchemes: { seen: { sideA: 2, sideB: 1 }, defeated: { sideA: 2 } } }) }),
        meta({ summary: summary({ sideSchemes: { seen: { sideB: 2 }, defeated: { sideB: 1 } } }) }),
      ],
      NAMES,
    );
    const side = section(stats.sections, "side-schemes");
    expect(row(side, "side:common").value).toBe("Crowd Control");
    expect(row(side, "side:hardest").value).toBe("Crowd Control");
    expect(row(side, "side:sideA").detail).toBe("Cleared 2 (100%)");
  });
});

describe("playerStatsOf: cards by hero", () => {
  const stats = playerStatsOf(
    [
      meta({ summary: summary() }),
      meta({ summary: summary({ seats: [seat({ plays: { webs: 2, tac: 1 }, activations: { bot: 2 } })] }) }),
      meta({ summary: summary({ seats: [seat({ identityCardId: "cap", aspects: ["leadership"] })] }) }),
    ],
    NAMES,
  );
  const cards = section(stats.sections, "cards:spidey");

  test("a section per hero, most played first", () => {
    expect(stats.sections.filter((s) => s.id.startsWith("cards:")).map((s) => s.id)).toEqual([
      "cards:spidey",
      "cards:cap",
    ]);
    expect(cards.title).toBe("Spider-Man · cards");
  });

  test("most played supports and upgrades sum plays across games", () => {
    expect(row(cards, "spidey:su:webs").value).toBe("3×");
    expect(row(cards, "spidey:su:webs").detail).toBe("Played in 2 of 2 games");
    expect(cards.rows.find((r) => r.id === "spidey:su:aunt")).toBeUndefined();
    expect(row(cards, "spidey:ally:aunt").value).toBe("2×");
  });

  test("most activated cards, and the aspect cards among them", () => {
    expect(row(cards, "spidey:act:webs").value).toBe("3×");
    expect(row(cards, "spidey:aact:bot").value).toBe("3×");
    expect(cards.rows.find((r) => r.id === "spidey:aact:webs")).toBeUndefined();
  });

  test("rarely played lists cards played in under half their games, never resources", () => {
    const unplayed = cards.rows.filter((r) => r.id.startsWith("spidey:unplayed:") && r.kind === "stat");
    // Energy was never played but is a resource; Tackle was played in one game of two, which is not rare.
    expect(unplayed.map((r) => r.id)).toEqual(["spidey:unplayed:bot"]);
    expect(row(cards, "spidey:unplayed:bot").value).toBe("never");
  });

  test("a card put into play without being played is not rare; a player side scheme is never listed", () => {
    const put = playerStatsOf(
      [meta({ summary: summary({ seats: [seat({ deck: ["put", "pss", "bot"], plays: {}, entered: { put: 1 } })] }) })],
      NAMES,
    );
    const ids = section(put.sections, "cards:spidey").rows.map((r) => r.id);
    expect(ids).toContain("spidey:unplayed:bot");
    expect(ids).not.toContain("spidey:unplayed:put");
    expect(ids).not.toContain("spidey:unplayed:pss");
  });

  test("the favorite aspect is the one played in most games", () => {
    expect(row(cards, "spidey:aspect:justice").label).toBe("Favorite aspect");
    expect(row(cards, "spidey:aspect:justice").value).toBe("Justice");
  });

  test("the hero list names the favorite and gives each hero its numbers", () => {
    const heroes = section(stats.sections, "heroes");
    expect(row(heroes, "hero:favorite").value).toBe("Spider-Man");
    expect(row(heroes, "hero:spidey").detail).toContain("10.0 damage, 6.0 thwart a game");
  });
});

describe("playerStatsOf: the dashboard's Overview tiles", () => {
  test("the record, how you lose, per-game figures, the favorite hero and the villains with their art", () => {
    const klaw = { ...CONFIG, scenarioId: "klaw" };
    const stats = playerStatsOf(
      [
        meta({ summary: summary() }),
        meta({ summary: summary() }),
        loss("schemeCompleted"),
        loss("playersDefeated", {
          config: klaw,
          summary: summary({ lossReason: "playersDefeated", villains: ["Klaw"] }),
        }),
      ],
      NAMES,
    );
    const tiles = new Map(stats.overview.tiles.map((t) => [t.id, t]));
    expect(tiles.get("record")).toMatchObject({ kind: "record", record: "2–2" });
    expect(tiles.get("lose")).toMatchObject({
      kind: "split",
      parts: [
        { label: "Scheme", count: 1 },
        { label: "Wiped", count: 1 },
      ],
    });
    expect(tiles.get("per-game")).toMatchObject({ kind: "figures" });
    expect(tiles.get("hero")).toMatchObject({ kind: "portrait", name: "Spider-Man", art: { hero: "spidey" } });
    // Klaw is also the one that wiped the table: a villain gets one tile.
    expect(tiles.get("villain:nemesis")).toMatchObject({ kind: "portrait", name: "Klaw", art: { scenario: "klaw" } });
    expect(tiles.get("villain:wiped")).toBeUndefined();
    expect(tiles.get("aspect")).toMatchObject({ kind: "small", value: "Justice" });
  });
});

describe("playerStatsOf: the Cards by hero tab", () => {
  test("each hero's aspects and card groups, most played hero first", () => {
    const stats = playerStatsOf(
      [
        meta({ summary: summary() }),
        meta({ summary: summary({ seats: [seat({ identityCardId: "cap", aspects: ["leadership"] })] }) }),
        meta({ summary: summary() }),
      ],
      NAMES,
    );
    expect(stats.heroCards.map((h) => h.identityCardId)).toEqual(["spidey", "cap"]);
    const spidey = stats.heroCards[0]!;
    expect(spidey.aspects[0]).toMatchObject({ aspect: "justice", label: "Justice" });
    const su = spidey.groups.find((g) => g.id === "spidey:su")!;
    expect(su.title).toBe("Most played supports and upgrades");
    expect(su.cards[0]).toMatchObject({ cardId: "webs", value: "2×" });
    expect(spidey.groups.find((g) => g.id === "spidey:unplayed")?.cards.map((c) => c.cardId)).toEqual(["bot", "tac"]);
  });

  test("a group keeps more cards than it shows, so hiding hero cards can fill the strip (#1135)", () => {
    const many = Array.from({ length: 12 }, (_, i) => `ally${i}`);
    const names: StatsNames = { ...NAMES, cardType: (id) => (id.startsWith("ally") ? "ally" : NAMES.cardType(id)) };
    const plays = Object.fromEntries(many.map((id, i) => [id, 12 - i]));
    const stats = playerStatsOf([meta({ summary: summary({ seats: [seat({ plays })] }) })], names);
    const allies = stats.heroCards[0]!.groups.find((g) => g.id === "spidey:ally")!;
    expect(allies.limit).toBe(5);
    expect(allies.cards).toHaveLength(12);
    expect(allies.cards[0]!.cardId).toBe("ally0");
  });

  test("a hero with only older games has a note and no groups", () => {
    const stats = playerStatsOf([meta()], NAMES);
    expect(stats.heroCards[0]!.groups).toEqual([]);
    expect(stats.heroCards[0]!.note).toContain("next game");
  });
});

describe("playerStatsOf: devices", () => {
  test("games by the device they were last played on, when any save says", () => {
    const on = (platform: "windows" | "android", status: "won" | "lost" = "won") =>
      meta({
        status,
        lastPlayedOn: { platform },
        ...(status === "lost" ? { outcome: { result: "loss", reason: "mainSchemeCompleted" } } : {}),
      });
    const stats = playerStatsOf([on("windows"), on("windows", "lost"), on("android"), meta()], NAMES);
    const devices = section(stats.sections, "devices");
    expect(row(devices, "device:most").value).toBe("Windows");
    expect(row(devices, "device:windows").value).toBe("1–1");
    expect(row(devices, "device:android").value).toBe("1–0");
    expect(devices.rows.find((r) => r.id === "device:unstamped")).toBeDefined();
  });

  test("no Devices section when no save says where it was played", () => {
    expect(playerStatsOf([meta()], NAMES).sections.find((s) => s.id === "devices")).toBeUndefined();
  });
});

describe("playerStatsOf: How you lose with other losses", () => {
  test("losses that are neither the scheme nor a wiped table get their own part and sentence", () => {
    const other = (): SaveMeta =>
      meta({
        status: "lost",
        outcome: { result: "loss", reason: "scenarioLoss" } as never,
        summary: summary({ lossReason: "other" }),
      });
    const stats = playerStatsOf([other(), other(), loss("schemeCompleted")], NAMES);
    const lose = stats.overview.tiles.find((t) => t.id === "lose");
    expect(lose).toMatchObject({
      kind: "split",
      parts: [
        { label: "Scheme", count: 1 },
        { label: "Other", count: 2 },
      ],
      detail: "67% of losses are another way the scenario ends.",
    });
  });
});

describe("playerStatsOf: the Cards tab, every hero together", () => {
  test("most played, most activated, best win rate when it comes out, and rarely played", () => {
    const stats = playerStatsOf(
      [
        meta({ summary: summary() }),
        meta({ summary: summary({ seats: [seat({ identityCardId: "cap", plays: { webs: 1 } })] }) }),
        loss("schemeCompleted", { summary: summary({ lossReason: "schemeCompleted" }) }),
      ],
      NAMES,
    );
    const groups = new Map(stats.allCards!.groups.map((g) => [g.id, g]));
    expect(groups.get("all:played")!.cards[0]).toMatchObject({ cardId: "aunt", value: "4×" });
    expect(groups.get("all:played")!.cards.find((c) => c.cardId === "webs")!.detail).toBe("In 3 games · 2 heroes");
    expect(groups.get("all:activated")!.cards[0]).toMatchObject({ cardId: "webs", value: "9×" });

    // An identity's own abilities count the games they were used in, though it never comes out of a deck.
    const withIdentity = playerStatsOf(
      [meta({ summary: summary({ seats: [seat({ activations: { spidey: 2 } })] }) })],
      NAMES,
    );
    const identity = withIdentity.allCards!.groups.find((g) => g.id === "all:activated")!.cards;
    expect(identity.find((c) => c.cardId === "spidey")).toMatchObject({ value: "2×", detail: "Used in 1 game" });
    expect(groups.get("all:wins")!.cards.find((c) => c.cardId === "webs")).toMatchObject({ value: "67%" });
    expect(groups.get("all:unplayed")!.cards.map((c) => c.cardId)).toEqual(["bot", "tac"]);
    // A hero's own card is flagged for the "Hide hero cards" toggle; an aspect card is not.
    expect(groups.get("all:played")!.cards.find((c) => c.cardId === "webs")!.signature).toBe(true);
    expect(groups.get("all:unplayed")!.cards.find((c) => c.cardId === "tac")!.signature).toBeUndefined();
  });

  test("no game with card numbers: no Cards tab", () => {
    expect(playerStatsOf([meta()], NAMES).allCards).toBeNull();
  });
});

describe("playerStatsOf: Bluefiref5ran's categories from what the saves hold", () => {
  const DAY = 24 * 60 * 60 * 1000;
  // A Monday in October 2026, then days after it.
  const MONDAY = Date.UTC(2026, 9, 5, 12);
  const at = (days: number): number => MONDAY + days * DAY;
  const two = (extra: Partial<SessionConfig> = {}): SessionConfig => ({
    ...CONFIG,
    players: [{ starterDeckId: "spidey-justice" }, { identityCardId: "cap", aspects: ["aggression"] } as never],
    ...extra,
  });

  test("the best hero pair, by win rate over 2 games or more", () => {
    const stats = playerStatsOf(
      [meta({ config: two() }), meta({ config: two() }), loss("schemeCompleted", { config: two(), summary: null })],
      NAMES,
    );
    expect(row(section(stats.sections, "heroes"), "hero:pair")).toMatchObject({
      value: "Captain America & Spider-Man",
      detail: "67% won · 2–1",
    });
  });

  test("the personal nemesis on each difficulty, among villains with 3 games or more there", () => {
    const expert = (scenarioId: string): Partial<SaveMeta> => ({
      config: { ...CONFIG, scenarioId, difficulty: "expert" },
    });
    const stats = playerStatsOf(
      [
        ...[0, 1, 2].map(() => meta(expert("rhino"))),
        ...[0, 1, 2].map(() => loss("schemeCompleted", { ...expert("klaw"), summary: null })),
      ],
      NAMES,
    );
    const villains = section(stats.sections, "villains");
    expect(row(villains, "villain:nemesis:expert")).toMatchObject({ label: "Nemesis on Expert", value: "Klaw" });
    expect(villains.rows.some((r) => r.id === "villain:nemesis:standard")).toBe(false);
  });

  test("aspects: each one's games and win rate, for the donut and the rows", () => {
    const stats = playerStatsOf([meta({ config: two() }), loss("schemeCompleted")], NAMES);
    expect(stats.aspects).toEqual([
      { aspect: "justice", label: "Justice", games: 2, wins: 1 },
      { aspect: "aggression", label: "Aggression", games: 1, wins: 1 },
    ]);
    expect(row(section(stats.sections, "aspects"), "aspect:justice").value).toBe("1–1");
  });

  test("records: fastest and longest games, the closest win, when you play, and totals", () => {
    const stats = playerStatsOf(
      [
        meta({
          round: 4,
          updatedAt: at(0),
          summary: summary({ winners: [{ identityCardId: "spidey", hitPoints: 2, inHeroForm: true }] }),
        }),
        meta({ round: 9, updatedAt: at(7), summary: summary() }),
        loss("playersDefeated", { round: 12, updatedAt: at(14) }),
      ],
      NAMES,
    );
    const records = section(stats.sections, "records");
    expect(row(records, "rec:fastest").value).toBe("Round 4");
    expect(row(records, "rec:longest")).toMatchObject({ value: "12 rounds", detail: "Rhino · lost" });
    expect(row(records, "rec:closest")).toMatchObject({ value: "2 hit points", cardId: "spidey" });
    expect(row(records, "when:day").value).toBe("Monday");
    expect(row(records, "when:week").value).toBe("1.5");
    expect(row(records, "fun:rounds").value).toBe("25");
  });

  test("modular sets: from the game, else the scenario's own, and the one you win least against", () => {
    const names: StatsNames = {
      ...NAMES,
      scenarioModulars: () => ["bomb"],
      setName: (id) => ({ bomb: "Bomb Scare", hydra: "Hydra Patrol" })[id],
    };
    const stats = playerStatsOf(
      [
        meta(),
        meta(),
        meta(),
        ...[0, 1, 2].map(() => loss("schemeCompleted", { config: { ...CONFIG, modularSetIds: ["hydra"] } })),
      ],
      names,
    );
    const encounter = section(stats.sections, "encounter");
    expect(row(encounter, "enc:worst").value).toBe("Hydra Patrol");
    expect(row(encounter, "enc:set:bomb")).toMatchObject({ value: "3–0", detail: "3 games · 100% won" });
  });
});

describe("playerStatsOf: the filter chips", () => {
  test("a hero, a villain or a difficulty narrows every tab; the options come from every game", () => {
    const klaw = (extra: Partial<SaveMeta> = {}): SaveMeta =>
      meta({ config: { ...CONFIG, scenarioId: "klaw", difficulty: "expert" }, summary: null, ...extra });
    const saves = [meta({ summary: summary() }), klaw(), klaw({ status: "lost" })];
    const all = playerStatsOf(saves, NAMES);
    expect(all.filterOptions).toEqual({
      heroes: [{ id: "spidey", name: "Spider-Man" }],
      villains: ["Klaw", "Rhino"],
      difficulties: ["standard", "expert"],
    });
    expect(playerStatsOf(saves, NAMES, { villain: "Klaw" }).header.record).toBe("1–1");
    expect(playerStatsOf(saves, NAMES, { difficulty: "standard" }).header.record).toBe("1–0");
    const none = playerStatsOf(saves, NAMES, { hero: "cap" });
    expect(none.header.rate).toBe("No games yet");
    expect(none.filterOptions.villains).toEqual(["Klaw", "Rhino"]);
  });
});

describe("playerStatsOf: the numbers a version 2 summary carries", () => {
  const CARDS2: Record<string, { name: string; type: string }> = {
    ...CARDS,
    hydra: { name: "Hydra Soldier", type: "minion" },
    charge: { name: "Charge", type: "treachery" },
  };
  const names: StatsNames = { ...NAMES, cardName: (id) => CARDS2[id]?.name, cardType: (id) => CARDS2[id]?.type };
  const v2 = (extra: Partial<SeatSummary> = {}, game: Partial<GameSummary> = {}): SaveMeta =>
    meta({
      playedMs: 30 * 60 * 1000,
      summary: summary({
        seats: [
          seat({
            drawn: 20,
            resources: { physical: 3, mental: 2, energy: 1, wild: 0 },
            paidWith: { tac: 2, energy: 4 },
            discardedToPay: 2,
            bestTurn: { damage: 7, thwart: 3 },
            allyDamage: { aunt: 4 },
            allyBlocks: { aunt: 2 },
            allyDiedBlocking: { aunt: 1 },
            ...extra,
          }),
        ],
        finalBlowBy: "spidey",
        finalBlowCardId: "aunt",
        hurtBy: { hydra: 5, charge: 2 },
        encounterRevealed: { charge: 2 },
        ...game,
      }),
    });

  test("records: best turns, most drawn, hours played (older games not counted), resources and the final blow", () => {
    const stats = playerStatsOf([v2(), v2({ bestTurn: { damage: 9, thwart: 1 } }), meta()], names);
    const records = section(stats.sections, "records");
    expect(row(records, "rec:turn:damage")).toMatchObject({ value: "9", cardId: "spidey" });
    expect(row(records, "rec:turn:thwart").value).toBe("3");
    expect(row(records, "rec:drawn").value).toBe("20");
    expect(row(records, "fun:hours")).toMatchObject({ value: "1.0", detail: "2 games · 1 older game not counted" });
    expect(row(records, "fun:resources")).toMatchObject({
      value: "12",
      detail: "Physical 6 · Mental 4 · Energy 2 · Wild 0",
    });
    expect(row(records, "fun:discarded").value).toBe("4");
    expect(row(records, "blow:hero").value).toBe("Spider-Man");
    expect(row(records, "blow:kind")).toMatchObject({ value: "An ally", detail: "An ally 100%" });
    expect(row(records, "blow:card")).toMatchObject({ value: "Aunt May", detail: "2 times" });
  });

  test("a win a card's own text brought about has no final blow: the villain's last damage did not win it (#1655)", () => {
    const byCard = v2({}, { wonBy: { cardId: "museum", stageIndex: 2 }, finalBlowBy: "cap", finalBlowCardId: "tac" });
    const records = section(playerStatsOf([v2(), byCard, byCard], names).sections, "records");
    expect(row(records, "blow:hero")).toMatchObject({ value: "Spider-Man", detail: "1 final blow" });
    expect(row(records, "blow:card")).toMatchObject({ value: "Aunt May", detail: "1 time" });
  });

  test("encounter: the cards that hit hardest and showed up most, with their pictures", () => {
    const stats = playerStatsOf([v2(), v2()], names);
    const encounter = section(stats.sections, "encounter");
    expect(row(encounter, "enc:hurt:hydra")).toMatchObject({
      label: "Hit you hardest",
      value: "Hydra Soldier",
      cardId: "hydra",
    });
    expect(row(encounter, "enc:hurt:charge")).toMatchObject({ value: "4" });
    expect(row(encounter, "enc:revealed:charge").detail).toBe("Shown up 4 times in 2 games");
  });

  test("Cards: allies' damage, defenses and falls, and the cards paid with most (not resource cards)", () => {
    const groups = new Map(playerStatsOf([v2(), v2()], names).allCards!.groups.map((g) => [g.id, g]));
    expect(groups.get("all:ally-damage")!.cards[0]).toMatchObject({ cardId: "aunt", value: "8" });
    expect(groups.get("all:ally-blocks")!.cards[0]).toMatchObject({ value: "4×" });
    expect(groups.get("all:ally-martyr")!.cards[0]).toMatchObject({ value: "2×" });
    expect(groups.get("all:paid")!.cards.map((c) => c.cardId)).toEqual(["tac"]);
  });
});

describe("Decks tab: the deck of every seat at the table (#756)", () => {
  const names: StatsNames = {
    ...NAMES,
    starterDeckName: (id) => (id === "spidey-justice" ? "Spider-Man (Justice)" : undefined),
    starterDeck: (id) =>
      id === "spidey-justice"
        ? { identityCardId: "spidey", aspects: ["justice"] }
        : id === "cap-lead"
          ? { identityCardId: "cap", aspects: ["leadership"] }
          : undefined,
  };
  const twoSeats: SessionConfig = {
    ...CONFIG,
    players: [
      { starterDeckId: "spidey-justice" },
      { identityCardId: "cap", deck: [], aspects: ["leadership"], deckId: "d-cap", deckName: "Cap Tempo" },
    ],
  };
  const table = (result: "won" | "lost", capPlays: Record<string, number>): SaveMeta =>
    meta({
      config: twoSeats,
      status: result,
      outcome:
        result === "won"
          ? { result: "win", reason: "villainDefeated" }
          : { result: "loss", reason: "mainSchemeCompleted" },
      summary: summary({
        lossReason: result === "won" ? null : "schemeCompleted",
        seats: [
          seat({ starterDeckId: "spidey-justice", plays: { aunt: 2 }, drawnCards: { aunt: 3 } }),
          seat({
            identityCardId: "cap",
            aspects: ["leadership"],
            deckId: "d-cap",
            deckName: "Cap Tempo",
            plays: capPlays,
          }),
        ],
      }),
    });

  test("both seats' decks are listed, with the game's result and each deck's own most played cards", () => {
    const stats = playerStatsOf([table("won", { tac: 4, put: 1 }), table("lost", { tac: 1 })], names);
    expect(stats.decks.map((d) => d.id)).toEqual(["custom:d-cap", "starter:spidey-justice"]);
    const spidey = stats.decks.find((d) => d.id === "starter:spidey-justice")!;
    const cap = stats.decks.find((d) => d.id === "custom:d-cap")!;
    expect(spidey).toMatchObject({ name: "Spider-Man (Justice)", games: 2, wins: 1, losses: 1 });
    expect(spidey.cards).toEqual([
      { cardId: "aunt", value: "4×", detail: "In 2 of 2 games · drawn 6×", signature: true },
    ]);
    expect(cap).toMatchObject({ name: "Cap Tempo", identityCardId: "cap", aspects: ["leadership"], games: 2, wins: 1 });
    expect(cap.cards.map((c) => [c.cardId, c.value])).toEqual([
      ["tac", "5×"],
      ["put", "1×"],
    ]);
    expect(cap.detail).toBe("Captain America · Leadership · 2 games · 50% won");
  });

  test("a precon dealt as a list (a campaign or room seat) counts with the precon's other games (issue #1655)", () => {
    const listed = (withSummary: boolean): SaveMeta =>
      meta({
        config: {
          ...CONFIG,
          players: [{ identityCardId: "spidey", deck: [], aspects: ["justice"], deckId: "spidey-justice" }],
        },
        summary: withSummary ? summary({ seats: [seat({ deckId: "spidey-justice" })] }) : null,
      });
    const stats = playerStatsOf([table("won", {}), listed(true), listed(false)], names);
    expect(stats.decks.map((d) => [d.id, d.games])).toEqual([
      ["starter:spidey-justice", 3],
      ["custom:d-cap", 1],
    ]);
  });

  test("a renamed deck shows the newest game's name, falling back to an older game when the newest has none", () => {
    const game = (updatedAt: number, deckName: string | null): SaveMeta =>
      meta({
        config: {
          ...twoSeats,
          players: [
            twoSeats.players[0]!,
            { identityCardId: "cap", deck: [], aspects: ["leadership"], deckId: "d-cap" },
          ],
        },
        updatedAt,
        summary: summary({
          seats: [
            seat({ starterDeckId: "spidey-justice" }),
            seat({
              identityCardId: "cap",
              aspects: ["leadership"],
              deckId: "d-cap",
              ...(deckName === null ? {} : { deckName }),
            }),
          ],
        }),
      });
    const nameAfter = (games: SaveMeta[]) =>
      playerStatsOf(games, names).decks.find((d) => d.id === "custom:d-cap")!.name;
    expect(nameAfter([game(100, "Old Name"), game(300, "New Name"), game(200, "Mid Name")])).toBe("New Name");
    expect(nameAfter([game(300, null), game(100, "Old Name")])).toBe("Old Name");
  });

  test("a game from before card numbers still counts its decks, from the config seats", () => {
    const old = meta({ config: twoSeats, summary: null });
    const stats = playerStatsOf([old], names);
    expect(stats.decks.map((d) => d.id).sort()).toEqual(["custom:d-cap", "starter:spidey-justice"]);
    expect(stats.decks.every((d) => d.tracked === 0 && d.cards.length === 0)).toBe(true);
    expect(stats.decks.find((d) => d.id === "custom:d-cap")!.name).toBe("Cap Tempo");
  });

  test("a saved deck with no id is told apart by hero and aspects, and named after them", () => {
    const loose = meta({
      config: { ...CONFIG, players: [{ identityCardId: "cap", deck: [], aspects: ["leadership"] }] },
      summary: null,
    });
    const [deck] = playerStatsOf([loose], names).decks;
    expect(deck!.id).toBe("loose:cap:leadership");
    expect(deck!.name).toBe("Captain America · Leadership");
  });

  test("the Decks tab appears once a deck has games, with a card strip per deck", async () => {
    const { statsTabsOf } = await import("./player-stats-tabs.js");
    const { dashboardBlocksOf } = await import("./player-stats-blocks.js");
    const stats = playerStatsOf([table("won", { tac: 4 })], names);
    expect(statsTabsOf(stats).some((tab) => tab.id === "decks")).toBe(true);
    expect(statsTabsOf(playerStatsOf([], names)).some((tab) => tab.id === "decks")).toBe(false);
    const rows = dashboardBlocksOf(stats, "decks", 0);
    expect(rows.filter((r) => r.kind === "stat").map((r) => r.id)).toHaveLength(2);
    expect(rows.some((r) => r.kind === "cards")).toBe(true);
  });
});

describe("playerStatsOf: records link to the game that set them (#911)", () => {
  const gameLinked = (turn: { damage: number; thwart: number }, extra: Partial<SaveMeta> = {}): SaveMeta =>
    meta({
      summary: summary({
        seats: [seat({ drawn: 12, bestTurn: turn })],
        winners: [{ identityCardId: "spidey", hitPoints: 2, inHeroForm: true }],
      }),
      ...extra,
    });

  test("a record from one game carries that game's id; a total over several games carries none", () => {
    const quick = gameLinked({ damage: 5, thwart: 9 }, { id: "quick", round: 3 });
    const long = gameLinked({ damage: 11, thwart: 2 }, { id: "long", round: 9 });
    const records = section(playerStatsOf([quick, long], NAMES).sections, "records");
    expect(row(records, "rec:fastest").gameId).toBe("quick");
    expect(row(records, "rec:longest").gameId).toBe("long");
    expect(row(records, "rec:turn:damage").gameId).toBe("long");
    expect(row(records, "rec:turn:thwart").gameId).toBe("quick");
    expect(row(records, "rec:closest").gameId).toBeDefined();
    expect(row(records, "rec:drawn").gameId).toBeDefined();
    for (const id of ["fun:rounds", "fun:damage", "fun:thwart", "fun:drawn", "blow:hero"]) {
      const found = records.rows.find((r) => r.id === id) as { gameId?: string } | undefined;
      expect(found?.gameId, id).toBeUndefined();
    }
  });

  test("a game Past games leaves out (a save written by a newer app, or one with no moves) is never linked", () => {
    const hidden = gameLinked({ damage: 3, thwart: 3 }, { id: "hidden", round: 2, commandCount: 0 });
    const shown = gameLinked({ damage: 1, thwart: 1 }, { id: "shown", round: 6 });
    const records = section(playerStatsOf([hidden, shown], NAMES).sections, "records");
    // The hidden game still counts for the number, but has no link to land on.
    expect(row(records, "rec:fastest")).toMatchObject({ value: "Round 2" });
    expect(row(records, "rec:fastest").gameId).toBeUndefined();
    expect(row(records, "rec:longest").gameId).toBe("shown");
  });

  test("an adjusted game is excluded from the stats and so from any link", () => {
    const adjusted = gameLinked({ damage: 99, thwart: 0 }, {
      id: "adj",
      round: 1,
      adjusted: true,
    } as Partial<SaveMeta>);
    const kept = gameLinked({ damage: 4, thwart: 0 }, { id: "kept", round: 5 });
    const records = section(playerStatsOf([adjusted, kept], NAMES).sections, "records");
    expect(row(records, "rec:turn:damage")).toMatchObject({ value: "4", gameId: "kept" });
  });
});

describe("playerStatsOf: room games (#909)", () => {
  const room = (over: Record<string, unknown> = {}) =>
    ({
      role: "guest",
      roomId: "r",
      gameKey: "r:1",
      mode: "standard",
      mySeats: ["p2"],
      friends: [],
      tookOver: [],
      chatSent: 0,
      strict: false,
      cheats: false,
      ...over,
    }) as never;
  const twoSeats: SessionConfig = {
    ...CONFIG,
    players: [{ starterDeckId: "spidey-justice" }, { starterDeckId: "cap" }],
  };
  const NAMES2: StatsNames = {
    ...NAMES,
    starterDeck: (id) => (id === "cap" ? { identityCardId: "cap", aspects: ["protection"] } : NAMES.starterDeck(id)),
  };
  const heroIds = (stats: ReturnType<typeof playerStatsOf>) => stats.filterOptions.heroes.map((h) => h.id);

  test("a room row counts only the seats this device held; a row without roomPlay counts every seat", () => {
    const guest = meta({ config: twoSeats, roomPlay: room() });
    expect(heroIds(playerStatsOf([guest], NAMES2))).toEqual(["cap"]);
    expect(heroIds(playerStatsOf([meta({ config: twoSeats })], NAMES2)).sort()).toEqual(["cap", "spidey"]);
    const host = meta({ config: twoSeats, roomPlay: room({ role: "host", mySeats: ["p1"] }) });
    expect(heroIds(playerStatsOf([host], NAMES2))).toEqual(["spidey"]);
  });

  test("a host with no seat contributes no hero stats", () => {
    const host = meta({ config: twoSeats, roomPlay: room({ role: "host", mySeats: [] }) });
    const stats = playerStatsOf([host], NAMES2);
    expect(heroIds(stats)).toEqual([]);
    expect(stats.header.rate).toBe("No games yet");
  });

  test("Cheats on counts for nothing, a concession included", () => {
    const stats = playerStatsOf([meta({ roomPlay: room({ cheats: true, mySeats: ["p1"] }) })], NAMES);
    expect(stats.header.rate).toBe("No games yet");
    const conceded = meta({
      status: "abandoned",
      outcome: { result: "conceded", reason: "conceded" } as never,
      roomPlay: room({ cheats: true, mySeats: ["p1"] }),
    });
    const sections = playerStatsOf([meta(), conceded], NAMES).sections;
    expect(row(section(sections, "overview"), "ov:conceded")).toBeUndefined();
  });

  test("a game held as a host row and a guest row on one account counts once, by gameKey", () => {
    const a = meta({ roomPlay: room({ role: "host", mySeats: ["p1"] }) });
    const b = meta({ roomPlay: room({ role: "guest", mySeats: ["p1"] }) });
    expect(playerStatsOf([a, b], NAMES).header.record).toBe("1–0");
    const other = meta({ roomPlay: room({ role: "guest", gameKey: "r:2", mySeats: ["p1"] }) });
    expect(playerStatsOf([a, b, other], NAMES).header.record).toBe("2–0");
  });
});

describe("the card pool (#1135)", () => {
  const POOL_NAMES: StatsNames = {
    ...NAMES,
    cardAspect: (id) => (id.startsWith("own") ? "hero:spidey" : "justice"),
  };

  test("withinPool keeps hero cards from using up the pool and stops after one card past it", () => {
    // Ten of the hero's own cards ranked first, then 40 others.
    const ids = [...Array.from({ length: 10 }, (_, i) => `own${i}`), ...Array.from({ length: 40 }, (_, i) => `x${i}`)];
    const kept = ids.filter(withinPool(POOL_NAMES, (id: string) => id));
    const others = kept.filter((id) => !id.startsWith("own"));
    // All ten own cards stay, and 30 + 1 others: the one extra is how the page knows the list was cut.
    expect(kept.filter((id) => id.startsWith("own"))).toHaveLength(10);
    expect(others).toHaveLength(STATS_POOL + 1);
    expect(kept.at(-1)).toBe(`x${STATS_POOL}`);
  });

  test("withinPool never keeps more than a hard maximum, even of hero cards", () => {
    const ids = Array.from({ length: 1000 }, (_, i) => `own${i}`);
    expect(ids.filter(withinPool(POOL_NAMES, (id: string) => id)).length).toBe(STATS_POOL * 4);
  });

  test("the posted cards:<hero> section keeps 5 card rows a group while heroCards keeps the pool", () => {
    const many = Array.from({ length: 12 }, (_, i) => `ally${i}`);
    const names: StatsNames = { ...NAMES, cardType: (id) => (id.startsWith("ally") ? "ally" : NAMES.cardType(id)) };
    const plays = Object.fromEntries(many.map((id, i) => [id, 12 - i]));
    const stats = playerStatsOf([meta({ summary: summary({ seats: [seat({ plays })] }) })], names);
    const posted = stats.sections.find((s) => s.id === "cards:spidey")!;
    const cardRows = posted.rows.filter((r) => r.kind === "stat" && r.id.startsWith("spidey:ally:"));
    expect(cardRows).toHaveLength(5);
    expect(stats.heroCards[0]!.groups.find((g) => g.id === "spidey:ally")!.cards).toHaveLength(12);
    // topOfSection on its own: a longer group is cut, a note and a row with no card are kept.
    const rows = [
      { kind: "note" as const, id: "g:head", text: "G" },
      ...Array.from({ length: 8 }, (_, i) => ({
        kind: "stat" as const,
        id: `g:${i}`,
        label: "",
        value: "",
        detail: "",
        cardId: `c${i}`,
      })),
    ];
    expect(topOfSection({ id: "cards:x", title: "", count: "", rows }).rows).toHaveLength(6);
  });
});

describe("the Cards tab's version 8 lists (#1424)", () => {
  const v8 = (overrides: Partial<SeatSummary> = {}, extra: Partial<SaveMeta> = {}): SaveMeta =>
    meta({
      summary: summary({
        version: 8,
        seats: [
          seat({
            plays: { tac: 2, aunt: 1 },
            drawnCards: { tac: 3, aunt: 1, webs: 2 },
            damageBy: { tac: 7, spidey: 5, aunt: 3, webs: 1 },
            thwartBy: { tac: 2, spidey: 4 },
            costSaved: { aunt: 3, tac: 1 },
            playedFree: { aunt: 1 },
            ...overrides,
          }),
        ],
      }),
      ...extra,
    });
  const groupsOf = (saves: readonly SaveMeta[], lang: "en" | "es" = "en") =>
    new Map(playerStatsOf(saves, NAMES, {}, lang).allCards!.groups.map((g) => [g.id, g]));

  test("events by damage and by threat removed; every other card by its damage, with what kind of source it is", () => {
    const groups = groupsOf([v8(), v8()]);
    expect(groups.get("all:event-damage")!.cards).toEqual([{ cardId: "tac", value: "14", detail: "Played 4×" }]);
    expect(groups.get("all:event-thwart")!.cards).toEqual([{ cardId: "tac", value: "4", detail: "Played 4×" }]);
    expect(groups.get("all:other-damage")!.cards.map((c) => [c.cardId, c.value, c.detail])).toEqual([
      ["spidey", "10", "Hero: attacks and abilities"],
      ["aunt", "6", "Ally: attacks and abilities"],
      ["webs", "2", "Upgrade"],
    ]);
  });

  test("a hero and its alter ego that both dealt damage are two cards, and one part of Records' split", () => {
    const save = v8({ damageBy: { spidey: 5, "spidey#alterEgo": 5, "cap#hero1": 2 } });
    expect(groupsOf([save]).get("all:other-damage")!.cards).toEqual([
      { cardId: "spidey", value: "5", detail: "Hero: attacks and abilities" },
      { cardId: "spidey", face: { kind: "alterEgo" }, value: "5", detail: "Alter-ego abilities" },
      { cardId: "cap", face: { kind: "heroForm", index: 1 }, value: "2", detail: "Hero: attacks and abilities" },
    ]);
    expect(groupsOf([save]).get("all:event-damage")!.cards).toEqual([]);
    const records = section(playerStatsOf([save], NAMES).sections, "records");
    expect(row(records, "fun:damage-source")).toMatchObject({
      detail: "Hero 12 · Allies 0 · Events 0 · Supports and upgrades 0 · Other 0",
    });
  });

  test("the cards drawn most, and the resources saved on printed costs with the free plays", () => {
    const groups = groupsOf([v8(), v8()]);
    expect(groups.get("all:drawn")!.cards.map((c) => [c.cardId, c.value, c.detail])).toEqual([
      ["tac", "6×", "Played 4×"],
      ["webs", "4×", "Played 0×"],
      ["aunt", "2×", "Played 2×"],
    ]);
    // Aunt May is Spider-Man's own card: marked, so "Hide hero cards" can leave her out.
    expect(groups.get("all:saved")!.cards).toEqual([
      { cardId: "aunt", value: "6", detail: "Played 2× · 2× for free", signature: true },
      { cardId: "tac", value: "2", detail: "Played 4×" },
    ]);
  });

  // As a build before version 8 left a game: no damage, threat or savings by card (the draws came with version 6).
  const v7 = (overrides: Partial<SeatSummary> = {}, extra: Partial<SaveMeta> = {}): SaveMeta =>
    meta({
      summary: summary({ version: 7, seats: [seat({ plays: { tac: 5 }, drawnCards: { tac: 4 }, ...overrides })] }),
      ...extra,
    });
  const V8_LISTS = ["all:event-damage", "all:event-thwart", "all:other-damage", "all:saved"];
  const NOT_RECORDED = "This was not recorded for these games.";
  const ONE_OF_TWO = "From 1 of 2 games. The others are older and don't have these numbers.";
  const recordsRow = (saves: readonly SaveMeta[], id: string, lang: "en" | "es" = "en") =>
    row(section(playerStatsOf(saves, NAMES, {}, lang).sections, "records"), id);

  test("older games that never recorded the numbers: each list says so, and none claims a zero", () => {
    const groups = groupsOf([v7(), v7()]);
    for (const id of V8_LISTS) {
      expect(groups.get(id), id).toMatchObject({ cards: [], empty: NOT_RECORDED });
      expect(groups.get(id)!.coverage, id).toBeUndefined();
    }
    // The draws are older than version 8: both games have them, so that list is whole.
    expect(groups.get("all:drawn")!.cards).toEqual([{ cardId: "tac", value: "8×", detail: "Played 10×" }]);
    expect(groups.get("all:drawn")!.coverage).toBeUndefined();
    expect(recordsRow([v7()], "fun:damage-source")).toMatchObject({ value: "–", detail: NOT_RECORDED });
  });

  test("a mix of both: each list, its play counts and its note come from the games that recorded it", () => {
    const groups = groupsOf([v8(), v7()]);
    // The older game's five plays of Tac are in neither list: it has no damage to go with them.
    expect(groups.get("all:event-damage")).toMatchObject({
      coverage: ONE_OF_TWO,
      cards: [{ cardId: "tac", value: "7", detail: "Played 2×" }],
    });
    expect(groups.get("all:event-thwart")!.cards[0]!.detail).toBe("Played 2×");
    expect(groups.get("all:saved")!.cards.map((c) => c.detail)).toEqual(["Played 1× · 1× for free", "Played 2×"]);
    for (const id of V8_LISTS) expect(groups.get(id)!.coverage, id).toBe(ONE_OF_TWO);
    expect(groups.get("all:drawn")!.coverage).toBeUndefined();
    expect(groups.get("all:drawn")!.cards[0]).toMatchObject({ cardId: "tac", value: "7×", detail: "Played 7×" });
    // Beside every game's "Damage dealt", the split gives the total of the games it covers.
    expect(recordsRow([v8(), v7()], "fun:damage-source")!.detail).toBe(
      "16 damage in 1 of 2 games · Hero 5 · Allies 3 · Events 7 · Supports and upgrades 1 · Other 0",
    );
    expect(recordsRow([v8(), v7()], "fun:damage-source", "es")!.detail).toMatch(/^16 de daño en 1 de 2 partidas · /);
  });

  test("a game with no card numbers at all counts as one that never recorded them", () => {
    const groups = groupsOf([v8(), meta()]);
    expect(groups.get("all:event-damage")!.coverage).toBe(ONE_OF_TWO);
    expect(groups.get("all:drawn")!.coverage).toBe(ONE_OF_TWO);
  });

  test("a recorded zero keeps its own words, with the games it is from when some are older", () => {
    const zero = v8({ drawnCards: {}, damageBy: {}, thwartBy: {}, costSaved: {}, playedFree: {} });
    for (const [id, empty] of [
      ["all:event-damage", "No event has dealt damage to an enemy yet."],
      ["all:event-thwart", "No event has removed threat yet."],
      ["all:other-damage", "No damage from heroes, allies, supports or upgrades yet."],
      ["all:drawn", "No cards drawn yet."],
      ["all:saved", "No card has been played for less than its printed cost yet."],
    ] as const) {
      expect(groupsOf([zero]).get(id), id).toMatchObject({ cards: [], empty });
      expect(groupsOf([zero]).get(id)!.coverage, id).toBeUndefined();
    }
    expect(groupsOf([zero, v7()]).get("all:event-damage")).toMatchObject({
      empty: "No event has dealt damage to an enemy yet.",
      coverage: ONE_OF_TWO,
    });
    expect(recordsRow([zero], "fun:damage-source")!.detail).toBe("No damage to enemies counted yet.");
    expect(recordsRow([zero, v7()], "fun:damage-source")!.detail).toBe(
      `No damage to enemies counted yet. ${ONE_OF_TWO}`,
    );
  });

  test("the filter applies to the games counted: one that leaves only older games says they have no numbers", () => {
    const saves = [v8(), v7({ identityCardId: "cap" }), v7({ identityCardId: "cap" })];
    const lists = (hero?: string) =>
      new Map(playerStatsOf(saves, NAMES, hero ? { hero } : {}).allCards!.groups.map((g) => [g.id, g]));
    expect(lists().get("all:event-damage")!.coverage).toMatch(/^From 1 of 3 games\./);
    expect(lists("spidey").get("all:event-damage")!.coverage).toBeUndefined();
    expect(lists("spidey").get("all:event-damage")!.cards).toHaveLength(1);
    expect(lists("cap").get("all:event-damage")).toMatchObject({ cards: [], empty: NOT_RECORDED });
    expect(lists("cap").get("all:event-damage")!.coverage).toBeUndefined();
  });

  test("an adjusted game counts in none of them", () => {
    const groups = groupsOf([v8(), v8({}, { adjusted: true })]);
    expect(groups.get("all:event-damage")!.cards[0]!.value).toBe("7");
  });

  test("in Spanish", () => {
    const groups = groupsOf([v8()], "es");
    expect(groups.get("all:event-damage")!.title).toBe("Eventos: más daño");
    expect(groups.get("all:saved")!.cards[0]!.detail).toBe("Jugada 1× · 1× gratis");
    expect(groups.get("all:other-damage")!.cards[0]!.detail).toBe("Héroe: ataques y habilidades");
  });

  test("Records' damage by source splits every hero's damage by the kind of card that dealt it", () => {
    const records = section(playerStatsOf([v8(), v8({ damageBy: { bot: 20 } })], NAMES).sections, "records");
    expect(row(records, "fun:damage-source")).toMatchObject({
      label: "Damage by source",
      value: "Supports and upgrades",
      detail: "Hero 5 · Allies 3 · Events 7 · Supports and upgrades 21 · Other 0",
    });
  });

  test("the damage and threat totals beside it are worded in the language asked for", () => {
    const english = section(playerStatsOf([v8()], NAMES).sections, "records");
    expect(row(english, "fun:damage")).toMatchObject({ label: "Damage dealt", detail: "Every hero, every game" });
    expect(row(english, "fun:thwart")).toMatchObject({ label: "Threat removed" });
    const spanish = section(playerStatsOf([v8()], NAMES, {}, "es").sections, "records");
    expect(row(spanish, "fun:damage")).toMatchObject({
      label: "Daño infligido",
      detail: "Todos los héroes, todas las partidas",
    });
    expect(row(spanish, "fun:thwart")).toMatchObject({ label: "Amenaza retirada" });
    expect(row(spanish, "fun:damage-source")).toMatchObject({ label: "Daño por fuente" });
  });
});

describe("games moved to a deck (#1827)", () => {
  const LOOSE = "loose:spidey:justice";
  const campaign = (overrides: Partial<SaveMeta> = {}): SaveMeta =>
    meta({
      config: {
        ...CONFIG,
        players: [{ identityCardId: "spidey", deck: ["aunt", "aunt", "bot"], aspects: ["justice"] }],
      },
      summary: summary(),
      ...overrides,
    });
  const own = (): SaveMeta =>
    meta({
      status: "lost",
      config: {
        ...CONFIG,
        players: [{ identityCardId: "spidey", deck: ["bot"], aspects: ["justice"], deckId: "d1", deckName: "Mine" }],
      },
      summary: summary({ seats: [seat({ deckId: "d1", deckName: "Mine" })] }),
    });

  test("count in the deck's row, which says where they came from; the loose row is gone", () => {
    const saves = [own(), campaign(), campaign()];
    expect(playerStatsOf(saves, NAMES).decks.map((d) => [d.id, d.wins, d.losses])).toEqual([
      [LOOSE, 2, 0],
      ["custom:d1", 0, 1],
    ]);
    const [deck, ...rest] = playerStatsOf(saves, NAMES, {}, "en", {
      assigned: { [LOOSE]: "custom:d1" },
      carries: {},
    }).decks;
    expect(rest).toEqual([]);
    expect([deck!.id, deck!.wins, deck!.losses, deck!.allGames, deck!.name]).toEqual(["custom:d1", 2, 1, 3, "Mine"]);
    expect(deck!.assigned).toEqual([{ from: LOOSE, name: "Spider-Man · Justice", games: 2 }]);
  });

  test("the row's line and its cards' captions are in the language asked for", () => {
    const [row] = playerStatsOf([campaign(), campaign()], NAMES, {}, "es").decks;
    expect(row!.detail).toContain("2 partidas · 100\u00a0% de victorias");
    expect(row!.cards[0]!.detail).toMatch(/^En \d de 2 partidas/);
    const [english] = playerStatsOf([campaign(), campaign()], NAMES).decks;
    expect(english!.detail).toContain("2 games · 100% won");
    expect(english!.cards[0]!.detail).toMatch(/^In \d of 2 games/);
  });

  test("the row keeps its own games' aspect, not a newer moved game's", () => {
    const moved = campaign({ updatedAt: 9_000_000_000_000 });
    const mine = own();
    const aggression = {
      ...mine,
      config: { ...mine.config, players: [{ ...mine.config.players[0]!, aspects: ["aggression"] }] as never },
      summary: summary({ seats: [seat({ deckId: "d1", deckName: "Mine", aspects: ["aggression"] })] }),
    };
    const [deck] = playerStatsOf([aggression, moved], NAMES, {}, "en", {
      assigned: { [LOOSE]: "custom:d1" },
      carries: {},
    }).decks;
    expect([deck!.aspects, deck!.movedOnly]).toEqual([["aggression"], false]);
    expect(deck!.detail).toContain("Aggression");
    expect(deck!.detail).not.toContain("Justice");
    const [all] = playerStatsOf([moved], NAMES, {}, "en", { assigned: { [LOOSE]: "custom:d1" }, carries: {} }).decks;
    expect(all!.movedOnly).toBe(true);
  });

  test("a deck row names its aspect and hero in the language asked for", async () => {
    await loadCardNames("es", async () => ({ spidey: "Hombre Araña" }));
    const named = { ...NAMES, cardName: (id: string) => (id === "spidey" ? "Spider-Man (Peter Parker)" : id) };
    const [row] = playerStatsOf([campaign()], named, {}, "es").decks;
    expect(row!.detail).toContain("Hombre Araña (Peter Parker) · Justicia");
    expect(row!.name).toBe("Hombre Araña (Peter Parker) · Justicia");
    resetCardNamesForTest();
  });

  test("each Undo names the deck its games were recorded under", () => {
    const from = (deckId: string, deckName: string): SaveMeta => ({
      ...own(),
      summary: summary({ seats: [seat({ deckId, deckName })] }),
    });
    const saves = [from("gone-a", "Tempo"), from("gone-b", "Brawl"), own()];
    const [deck] = playerStatsOf(saves, NAMES, {}, "en", {
      assigned: { "custom:gone-a": "custom:d1", "custom:gone-b": "custom:d1" },
      carries: {},
    }).decks;
    expect(deck!.assigned.map((moved) => moved.name)).toEqual(["Tempo", "Brawl"]);
    expect(deck!.name).toBe("Mine");
  });

  test("the number moved is every game, whatever the filter shows", () => {
    const saves = [campaign({ config: { ...campaign().config, difficulty: "expert" } }), campaign()];
    const stats = playerStatsOf(saves, NAMES, { difficulty: "expert" });
    const [row] = stats.decks;
    expect([row!.games, row!.allGames, stats.recordGames[LOOSE]]).toEqual([1, 2, 2]);
  });

  test("a loose row carries its newest game's card list; a precon's carries none", () => {
    const newest = campaign({
      updatedAt: 999,
      config: { ...CONFIG, players: [{ identityCardId: "spidey", deck: ["tac"], aspects: ["justice"] }] },
    });
    const views = playerStatsOf([campaign(), newest, meta({ summary: summary() })], NAMES).decks;
    expect(views.find((d) => d.id === LOOSE)!.played).toMatchObject({ at: 999, cards: ["tac"] });
    expect(playerStatsOf([meta()], NAMES).decks[0]!.played).toBeNull();
  });
});

describe("a copy that keeps its record (#1827)", () => {
  const played = (deckId: string, startedAt: number, status: "won" | "lost" = "won"): SaveMeta =>
    meta({
      createdAt: startedAt,
      status,
      config: {
        ...CONFIG,
        players: [{ identityCardId: "spidey", deck: ["bot"], aspects: ["justice"], deckId, deckName: deckId }],
      },
      summary: summary({ seats: [seat({ deckId, deckName: deckId })] }),
    });
  const saves = [played("old", 10), played("old", 20, "lost"), played("old", 80), played("copy", 90)];
  const links = {
    assigned: {},
    carries: { "custom:copy": { "custom:old": 50 }, "custom:fresh": { "custom:old": 50 } },
  };
  const stats = playerStatsOf(saves, NAMES, {}, "en", links);
  const row = (id: string) => stats.decks.find((deck) => deck.id === id)!;

  test("shows the parent's games from before it, kept apart from its own", () => {
    expect([row("custom:copy").games, row("custom:copy").wins]).toEqual([1, 1]);
    expect(row("custom:copy").carried).toEqual({ games: 2, wins: 1 });
    expect(row("custom:copy").detail).toContain("3 games · 67% won");
    expect(row("custom:old").carried).toBeNull();
    expect(row("custom:old").games).toBe(3);
  });
  test("has a row before its first game", () => {
    expect([row("custom:fresh").games, row("custom:fresh").carried?.games]).toEqual([0, 2]);
  });
  test("adds nothing to any total: every one is the same as with no copies", () => {
    const { decks: _decks, ...totals } = stats;
    const { decks: _plain, ...plain } = playerStatsOf(saves, NAMES);
    expect(totals).toEqual(plain);
    expect(stats.decks.reduce((sum, deck) => sum + deck.games, 0)).toBe(saves.length);
  });
  test("a game both decks sat at is the copy's own once, never carried into it too", () => {
    const both = played("old", 10);
    const config = { ...both.config, players: [...both.config.players, ...played("copy", 10).config.players] };
    const table = { ...both, config, summary: summary({ seats: [seat({ deckId: "old" }), seat({ deckId: "copy" })] }) };
    const copy = playerStatsOf([table], NAMES, {}, "en", links).decks.find((deck) => deck.id === "custom:copy")!;
    expect([copy.games, copy.carried]).toEqual([1, null]);
  });
});

describe("playerStatsOf: the Decks tab's aspects (#1827)", () => {
  test("are the ones the seat chose, not every aspect in its cards", () => {
    const cards = ["webs", "aunt"];
    const [view] = playerStatsOf(
      [
        meta({
          config: {
            ...CONFIG,
            players: [{ identityCardId: "spidey", aspects: ["justice"], deck: cards, deckId: "mine" }] as never,
          },
          summary: summary({ seats: [seat({ aspects: ["justice", "aggression"], deck: cards })] }),
        }),
      ],
      NAMES,
    ).decks;
    expect(view!.id).toBe("custom:mine");
    expect(view!.aspects).toEqual(["justice"]);
    expect(view!.played!.aspects).toEqual(["justice"]);
    expect(view!.detail).not.toContain("Aggression");
  });

  test("a pack's precon stays one with its pack removed, and keeps the list it was dealt", () => {
    const [view] = playerStatsOf(
      [
        meta({
          config: {
            ...CONFIG,
            players: [{ identityCardId: "spidey", deck: ["webs"], deckId: "mod-precon" }] as never,
            packs: [{ decks: [{ id: "mod-precon" }], cards: [], abilities: {} }] as never,
          },
          summary: summary({ seats: [seat({ deck: ["webs"] })] }),
        }),
      ],
      NAMES,
    ).decks;
    expect(view!.id).toBe("starter:mod-precon");
    expect(view!.played!.cards).toEqual(["webs"]);
  });
});

describe("playerStatsOf: the key of games with no deck (#1827)", () => {
  const players = (more: object) =>
    ({ ...CONFIG, players: [{ identityCardId: "spidey", deck: ["webs"], ...more }] }) as never;
  const keyOf = (config: SessionConfig, filled: boolean): string =>
    playerStatsOf(
      [
        meta({
          config,
          ...(filled ? { summary: summary({ seats: [seat({ aspects: ["aggression", "justice"] })] }) } : {}),
        }),
      ],
      NAMES,
    ).decks[0]!.id;

  test("is made of the chosen aspects, the same before and after the summary is filled in", () => {
    const config = players({ aspects: ["justice"] });
    expect(keyOf(config, false)).toBe("loose:spidey:justice");
    expect(keyOf(config, true)).toBe("loose:spidey:justice");
  });

  test("and of the cards' where none were recorded, still the same both ways", () => {
    // 01005 is a Justice-less hero card in the base pool; 01060 is Justice.
    const config = { ...CONFIG, players: [{ identityCardId: "spidey", deck: ["01005", "01060"] }] } as never;
    expect(keyOf(config, true)).toBe(keyOf(config, false));
    expect(keyOf(config, false)).toBe("loose:spidey:justice");
  });

  test("a removed precon's undo goes by the precon's name", () => {
    const save = meta({
      config: players({ aspects: ["justice"], deckId: "spidey-justice" }),
      summary: summary({ seats: [seat({ deck: ["webs"] })] }),
    });
    const names: StatsNames = { ...NAMES, starterDeckName: () => "Spider-Man starter" };
    const [view] = playerStatsOf([save], names, {}, "en", {
      assigned: { "starter:spidey-justice": "custom:d2" },
      carries: {},
    }).decks;
    expect(view!.assigned[0]!.name).toBe("Spider-Man starter");
  });
});

test("a game with no summary takes its deck's aspects from its cards where none were recorded (#1827)", () => {
  const config = { ...CONFIG, players: [{ identityCardId: "spidey", deck: ["01060"], deckId: "d9" }] } as never;
  const [view] = playerStatsOf([meta({ config })], NAMES).decks;
  expect(view!.aspects).toEqual(["justice"]);
});
