import { describe, expect, test } from "vitest";
import type { GameState } from "@mc/engine";
import { LocalEngineHost } from "./local-host.js";
import type { SessionConfig } from "./host.js";
import { MemoryGameStorage, SAVE_SCHEMA, type SaveMeta } from "./game-storage.js";
import { backfillSummaries, filledSummary, needsBackfill } from "./summary-backfill.js";
import { SUMMARY_VERSION, type GameSummary, type SeatSummary } from "./game-summary.js";
import { playerStatsOf, type StatsNames } from "../view/player-stats-model.js";

const RHINO_SOLO: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "core-spider-man-justice" }],
  seed: 43523,
};

const WRITER = { appVersion: "1.0.0", contentVersion: "x", build: "abc" };

/** Plays a passive table to its loss through the host, so the game is stored as a live one would be. */
async function finishedGame(storage: MemoryGameStorage): Promise<SaveMeta> {
  const host = new LocalEngineHost(storage);
  let state: GameState | null = null;
  host.subscribe((update) => (state = update.state));
  await host.start(RHINO_SOLO);
  for (let step = 0; step < 1500 && !state!.outcome; step++) {
    const choice = state!.pendingChoice;
    if (choice) {
      await host.dispatch({
        type: "resolveChoice",
        playerId: choice.playerId,
        choiceId: choice.choiceId,
        selectedOptionIds: choice.options.slice(0, choice.minSelections).map((option) => option.optionId),
      });
      continue;
    }
    const legal = await host.legalActions(state!.players[0]!.playerId);
    if (legal.kind !== "turn") break;
    const end = legal.legal.find((entry) => entry.action.kind === "endTurn");
    if (!end) break;
    await host.dispatch(end.example);
  }
  await new Promise((resolve) => setTimeout(resolve, 0));
  const [meta] = await storage.list();
  return meta!;
}

describe("backfillSummaries (#529)", () => {
  test("a game finished before card numbers were kept gets the same summary a live game records", async () => {
    const storage = new MemoryGameStorage();
    const live = await finishedGame(storage);
    expect(live.status).toBe("lost");
    expect(live.summary?.seats).toBeDefined();
    // As an older build left it: the summary without the per-seat card numbers or anything version 2 added.
    const {
      seats: _seats,
      villains: _villains,
      sideSchemes: _side,
      version: _version,
      encounterRevealed: _revealed,
      hurtBy: _hurtBy,
      finalBlowCardId: _finalBlowCardId,
      ...older
    } = live.summary!;
    await storage.setSummary(live.id, older, live.updatedAt, live.updatedAt);

    const written = await new LocalEngineHost(storage).backfillSummaries();
    expect(written).toBe(1);
    const [filled] = await storage.list();
    expect(filled!.summary).toEqual(live.summary);
    // Stamped one millisecond later, so sync carries it; status and device stamp are untouched.
    expect(filled!.updatedAt).toBe(live.updatedAt + 1);
    expect(filled!.status).toBe("lost");
    expect(filled!.lastPlayedOn).toEqual(live.lastPlayedOn);

    // Nothing is left to fill in.
    expect(await new LocalEngineHost(storage).backfillSummaries()).toBe(0);
  }, 120_000);
});

describe("needsBackfill", () => {
  const meta = (overrides: Partial<SaveMeta> = {}): SaveMeta => ({
    id: "g",
    schema: SAVE_SCHEMA,
    config: RHINO_SOLO,
    createdAt: 1,
    updatedAt: 2,
    status: "won",
    round: 3,
    commandCount: 10,
    outcome: { result: "win", reason: "villainDefeated" },
    campaignId: null,
    campaignNodeId: null,
    ...overrides,
  });

  test("a finished game with no card numbers needs it, whichever older build wrote it", () => {
    expect(needsBackfill(meta(), WRITER)).toBe(true);
    expect(needsBackfill(meta({ lastPlayedOn: { appVersion: "0.9.0", build: "old" } }), WRITER)).toBe(true);
  });

  test("not a game in play, a guided game, one with card numbers, another save format or a newer app's", () => {
    expect(needsBackfill(meta({ status: "active" }), WRITER)).toBe(false);
    expect(needsBackfill(meta({ guided: { kind: "tutorial" } as never }), WRITER)).toBe(false);
    expect(
      needsBackfill(
        meta({
          summary: {
            lossReason: null,
            heroesDefeated: 0,
            winners: [],
            alliesPlayed: 0,
            seats: [],
            version: SUMMARY_VERSION,
          },
        }),
        WRITER,
      ),
    ).toBe(false);
    expect(needsBackfill(meta({ schema: SAVE_SCHEMA - 1 }), WRITER)).toBe(false);
    expect(needsBackfill(meta({ lastPlayedOn: { appVersion: "9.0.0" } }), WRITER)).toBe(false);
  });
});

describe("filledSummary: what dealt the defeating blow (version 5)", () => {
  test("a version 4 summary takes it from the replay and keeps its own numbers", () => {
    const live: GameSummary = {
      lossReason: "playersDefeated",
      heroesDefeated: 1,
      winners: [],
      alliesPlayed: 3,
      seats: [],
      version: 4,
    };
    const replayed: GameSummary = {
      ...live,
      alliesPlayed: 0,
      defeatedBy: "minionAttack",
      defeatedByCardId: "01100",
      version: SUMMARY_VERSION,
    };
    expect(filledSummary(live, replayed)).toMatchObject({
      alliesPlayed: 3,
      defeatedBy: "minionAttack",
      defeatedByCardId: "01100",
      version: SUMMARY_VERSION,
    });
  });
});

describe("summary version 2", () => {
  const meta = (summary: GameSummary): SaveMeta => ({
    id: "g",
    schema: SAVE_SCHEMA,
    config: RHINO_SOLO,
    createdAt: 1,
    updatedAt: 2,
    status: "won",
    round: 3,
    commandCount: 10,
    outcome: { result: "win", reason: "villainDefeated" },
    campaignId: null,
    campaignNodeId: null,
    summary,
  });
  const seat = (extra: Partial<SeatSummary> = {}): SeatSummary => ({
    identityCardId: "01001a",
    aspects: ["justice"],
    deck: ["01010"],
    plays: { "01010": 1 },
    activations: {},
    entered: {},
    damage: 4,
    thwart: 2,
    defeated: false,
    ...extra,
  });
  const v1: GameSummary = { lossReason: null, heroesDefeated: 0, winners: [], alliesPlayed: 1, seats: [seat()] };

  test("a summary with card numbers but before version 2 needs the backfill", () => {
    expect(needsBackfill(meta(v1), WRITER)).toBe(true);
    expect(needsBackfill(meta({ ...v1, version: SUMMARY_VERSION }), WRITER)).toBe(false);
  });

  test("filling a version 1 summary takes the replay's seats and new numbers, and keeps the live ones", () => {
    const replayed: GameSummary = {
      lossReason: null,
      heroesDefeated: 1,
      winners: [],
      alliesPlayed: 0,
      seats: [seat({ drawn: 12, bestTurn: { damage: 6, thwart: 3 } })],
      version: SUMMARY_VERSION,
      encounterRevealed: { "01107": 2 },
      hurtBy: { "01094": 5 },
      finalBlowCardId: "01001a",
    };
    const filled = filledSummary({ ...v1, finalBlowBy: undefined } as unknown as GameSummary, replayed);
    // The replay's seat read 5 damage where the live game recorded 4: the live number stands, the new ones are added.
    const replayedSeat = { ...replayed.seats![0]!, damage: 5 };
    expect(filledSummary(v1, { ...replayed, seats: [replayedSeat] }).seats).toEqual([{ ...replayedSeat, damage: 4 }]);
    expect(filled).toEqual({
      ...replayed,
      // What an achievement may already have read stays the live game's.
      heroesDefeated: 0,
      alliesPlayed: 1,
    });
  });

  test("a win from before version 8 takes its final blow from the replay: the event, not the hero (PR #1448 review)", () => {
    const won = (version: number, card: string | null, by = "01001a"): GameSummary => ({
      ...v1,
      version,
      finalBlowBy: by,
      finalBlowCardId: card,
    });
    expect(filledSummary(won(7, "01001a"), won(8, "01005")).finalBlowCardId).toBe("01005");
    // One that counted it this way already keeps its own, and a replay that does not say changes nothing.
    expect(filledSummary(won(8, "01001a"), won(9, "01005")).finalBlowCardId).toBe("01001a");
    expect(filledSummary(won(7, "01001a"), won(8, null)).finalBlowCardId).toBe("01001a");
    // Another blow than the one that was recorded, in a replay that drifted: an ally's, another seat's, or the live one an
    // ally's. What was recorded stays.
    const byAlly: GameSummary = { ...won(8, "01011"), seats: [seat({ allyDamage: { "01011": 2 } })] };
    expect(filledSummary(won(7, "01001a"), byAlly).finalBlowCardId).toBe("01001a");
    expect(filledSummary(won(7, "01001a"), won(8, "01005", "01010a")).finalBlowCardId).toBe("01001a");
    expect(filledSummary(won(7, "01011"), won(8, "01005")).finalBlowCardId).toBe("01011");
    // Or the same hero's, in a game that went another way: one more card played, or one more damage dealt.
    for (const drift of [{ plays: { "01010": 1, "01005": 1 } }, { damage: 5 }, { activations: { "01010": 1 } }]) {
      const other: GameSummary = { ...won(8, "01005"), seats: [seat(drift)] };
      expect(filledSummary(won(7, "01001a"), other).finalBlowCardId).toBe("01001a");
    }
  });

  test("a win from before version 9 learns from the replay which card won it, and keeps everything else (#1655)", () => {
    const v8: GameSummary = { ...v1, version: 8, finalBlowCardId: "01001a" };
    const wonBy = { cardId: "16082a", stageIndex: 2 };
    expect(needsBackfill(meta(v8), WRITER)).toBe(true);
    const filled = filledSummary(v8, { ...v8, version: SUMMARY_VERSION, alliesPlayed: 5, wonBy });
    expect(filled).toEqual({ ...v8, version: SUMMARY_VERSION, wonBy });
  });

  test("a version 2 or 3 summary is replayed again, and takes only its recounted payment numbers from the replay", () => {
    const stale = { physical: 0, mental: 0, energy: 0, wild: 1 };
    const v2: GameSummary = {
      ...v1,
      version: 2,
      seats: [seat({ resources: stale, paidWith: {}, discardedToPay: 0, drawn: 9 })],
      hurtBy: { "01094": 4 },
    };
    expect(SUMMARY_VERSION).toBe(9);
    expect(needsBackfill(meta(v2), WRITER)).toBe(true);
    expect(needsBackfill(meta({ ...v2, version: 3 }), WRITER)).toBe(true);
    const replayed: GameSummary = {
      ...v1,
      heroesDefeated: 1,
      seats: [
        seat({ resources: { ...stale, wild: 2 }, paidWith: { "01055": 1 }, discardedToPay: 1, drawn: 10, damage: 5 }),
      ],
      version: SUMMARY_VERSION,
      hurtBy: { "01094": 5 },
      encounterRevealed: { "01107": 2 },
    };
    for (const version of [2, 3]) {
      const filled = filledSummary({ ...v2, version }, replayed);
      expect(filled.version).toBe(SUMMARY_VERSION);
      // The Power of Aggression's doubling, and a card spent by a prompted payment, counted now.
      expect(filled.seats![0]!).toMatchObject({
        resources: { ...stale, wild: 2 },
        paidWith: { "01055": 1 },
        discardedToPay: 1,
      });
    }
    const filled = filledSummary(v2, replayed);
    // Every other number the live summary had stays the live game's (an achievement may have read it)...
    expect(filled.hurtBy).toEqual({ "01094": 4 });
    expect(filled.seats![0]!.drawn).toBe(9);
    expect(filled.seats![0]!.damage).toBe(4);
    expect(filled.heroesDefeated).toBe(0);
    // ...and a field it lacks comes from the replay.
    expect(filled.encounterRevealed).toEqual({ "01107": 2 });
  });

  test("a version 7 summary is replayed again for the version 8 numbers, and keeps its own (#1424)", () => {
    const v7: GameSummary = { ...v1, version: 7 };
    expect(needsBackfill(meta(v7), WRITER)).toBe(true);
    const replayed: GameSummary = {
      ...v1,
      version: SUMMARY_VERSION,
      seats: [
        seat({
          drawn: 9,
          damageBy: { "01001a": 1, "01007": 3 },
          thwartBy: { "01010": 2 },
          costSaved: { "01010": 1 },
          playedFree: {},
        }),
      ],
    };
    const filled = filledSummary({ ...v7, seats: [seat({ drawn: 7 })] }, replayed);
    expect(filled.version).toBe(SUMMARY_VERSION);
    expect(filled.seats![0]).toMatchObject({
      // The live game's own count stands...
      drawn: 7,
      // ...and the new numbers come from the replay.
      damageBy: { "01001a": 1, "01007": 3 },
      thwartBy: { "01010": 2 },
      costSaved: { "01010": 1 },
    });
  });
});

describe("filledSummary: a replay that drifted on its way to the same ending (PR #1448 review)", () => {
  const seat = (extra: Partial<SeatSummary> = {}): SeatSummary => ({
    identityCardId: "01001a",
    aspects: [],
    deck: [],
    plays: { "01010": 1 },
    activations: {},
    entered: {},
    damage: 4,
    thwart: 2,
    defeated: false,
    ...extra,
  });
  const game = (version: number, only: SeatSummary, extra: Partial<GameSummary> = {}): GameSummary => ({
    lossReason: null,
    heroesDefeated: 0,
    winners: [],
    alliesPlayed: 0,
    version,
    seats: [only],
    ...extra,
  });
  const splits = {
    damageBy: { "01001a": 4 },
    thwartBy: { "01010": 2 },
    costSaved: { "01010": 1 },
    playedFree: { "01010": 1 },
  };
  const filledSeat = (live: SeatSummary, replayed: Partial<SeatSummary>): SeatSummary =>
    filledSummary(game(7, live), game(8, seat({ ...splits, ...replayed }))).seats![0]!;

  test("a split is taken only beside the live total it adds up to", () => {
    expect(filledSeat(seat(), {})).toEqual(seat(splits));
    const { damageBy, thwartBy, ...savings } = splits;
    expect(filledSeat(seat(), { damage: 9, damageBy: { "01001a": 5, "01007": 4 } })).toEqual(
      seat({ thwartBy, ...savings }),
    );
    expect(filledSeat(seat(), { thwart: 3, thwartBy: { "01010": 3 } })).toEqual(seat({ damageBy, ...savings }));
    // What was saved goes with what was played.
    expect(filledSeat(seat(), { plays: { "01010": 2 } })).toEqual(seat({ damageBy, thwartBy }));
  });

  test("one the live game recorded itself stays, whatever the replay says", () => {
    const live = seat({ ...splits, damageBy: { "01007": 4 } });
    expect(filledSeat(live, { damage: 9, thwart: 9, plays: {} })).toEqual(live);
  });

  test("the final blow's dealer is taken with the card it belongs to, never beside the live game's", () => {
    const replayed = game(8, seat(), {
      finalBlowBy: "01001a",
      finalBlowCardId: "01005",
      finalBlowDealerCardId: "01001a",
    });
    const blowOf = (finalBlowCardId?: string) => {
      const live = game(7, seat(), { finalBlowBy: "01001a", ...(finalBlowCardId ? { finalBlowCardId } : {}) });
      const filled = filledSummary(live, replayed);
      return [filled.finalBlowCardId, filled.finalBlowDealerCardId];
    };
    // The ally that recorded it keeps its blow; the hero's is renamed to the event, dealt by the hero.
    expect(blowOf("01011")).toEqual(["01011", undefined]);
    expect(blowOf("01001a")).toEqual(["01005", "01001a"]);
    expect(blowOf()).toEqual(["01005", "01001a"]);
  });
});

describe("backfillSummaries: what it never writes", () => {
  const WIN = { result: "win", reason: "villainDefeated" } as const;
  const base = (overrides: Partial<SaveMeta> = {}): SaveMeta => ({
    id: "g",
    schema: SAVE_SCHEMA,
    config: RHINO_SOLO,
    createdAt: 1,
    updatedAt: 10,
    status: "won",
    round: 5,
    commandCount: 0,
    outcome: WIN,
    campaignId: null,
    campaignNodeId: null,
    summary: { lossReason: null, heroesDefeated: 0, winners: [], alliesPlayed: 2 },
    ...overrides,
  });
  const replayed = { lossReason: null, heroesDefeated: 1, winners: [], alliesPlayed: 0, seats: [] };
  const ending = (round: number, outcome: GameState["outcome"]) => ({ round, outcome }) as unknown as GameState;

  async function run(
    meta: SaveMeta,
    replay: Parameters<typeof backfillSummaries>[2],
  ): Promise<{ written: number; row: SaveMeta }> {
    const storage = new MemoryGameStorage();
    await storage.create(meta, {} as never);
    const written = await backfillSummaries(storage, WRITER, replay, async () => undefined);
    return { written, row: (await storage.list())[0]! };
  }

  test("a replay that fails, throws or ends another way is skipped and the row is untouched", async () => {
    for (const replay of [
      async () => null,
      async () => {
        throw new Error("no longer replays");
      },
      async () => ({ state: ending(5, { result: "loss", reason: "mainSchemeCompleted" }), summary: replayed }),
      async () => ({ state: ending(4, WIN), summary: replayed }),
      async () => ({ state: ending(5, { result: "win", reason: "otherReason" } as never), summary: replayed }),
    ] as Parameters<typeof backfillSummaries>[2][]) {
      const { written, row } = await run(base(), replay);
      expect(written).toBe(0);
      expect(row.updatedAt).toBe(10);
      expect(row.summary?.seats).toBeUndefined();
    }
  });

  test("a version 7 game whose replay fails keeps no card damage at all: not recorded, never a zero (#1424)", async () => {
    const seat: SeatSummary = {
      identityCardId: "01001a",
      aspects: [],
      deck: [],
      plays: { "01005": 2 },
      activations: {},
      entered: {},
      damage: 4,
      thwart: 0,
      defeated: false,
    };
    const older = base({
      summary: { lossReason: null, heroesDefeated: 0, winners: [], alliesPlayed: 0, version: 7, seats: [seat] },
    });
    const unknown = (): undefined => undefined;
    const names: StatsNames = {
      cardName: unknown,
      cardType: unknown,
      cardAspect: unknown,
      scenarioName: unknown,
      starterDeck: unknown,
    };
    // A save this build cannot replay (another schema) is never tried, and reads the same way.
    for (const meta of [older, { ...older, schema: SAVE_SCHEMA - 1 }]) {
      const { written, row } = await run(meta, async () => null);
      expect(written).toBe(0);
      const kept = row.summary!.seats![0]!;
      expect([kept.damageBy, kept.thwartBy, kept.costSaved, kept.playedFree]).toEqual(Array(4).fill(undefined));
      const { allCards, sections } = playerStatsOf([row], names);
      expect(allCards!.groups.find((g) => g.id === "all:event-damage")).toMatchObject({
        cards: [],
        empty: "This was not recorded for these games.",
      });
      const records = sections.find((s) => s.id === "records")!.rows;
      expect(records.find((r) => r.id === "fun:damage-source")).toMatchObject({
        detail: "This was not recorded for these games.",
      });
    }
  });

  test("a log shorter than the save says is skipped", async () => {
    const { written } = await run(base({ commandCount: 3 }), async () => ({
      state: ending(5, WIN),
      summary: replayed,
    }));
    expect(written).toBe(0);
  });

  test("a matching replay adds only what the live summary lacked", async () => {
    const { written, row } = await run(base(), async () => ({ state: ending(5, WIN), summary: replayed }));
    expect(written).toBe(1);
    // The live numbers stand (an achievement may have read them); the card numbers come from the replay.
    expect(row.summary).toEqual({ lossReason: null, heroesDefeated: 0, winners: [], alliesPlayed: 2, seats: [] });
    expect(filledSummary(undefined, replayed)).toBe(replayed);
  });

  test("a row that changed while it replayed (sync, or play) is not written, and is tried again next time", async () => {
    const storage = new MemoryGameStorage();
    await storage.create(base(), {} as never);
    const written = await backfillSummaries(
      storage,
      WRITER,
      async () => {
        // Sync lands a newer revision of the row meanwhile.
        await storage.setStatus("g", "won", 20);
        return { state: ending(5, WIN), summary: replayed };
      },
      async () => undefined,
    );
    expect(written).toBe(0);
    const [row] = await storage.list();
    expect(row!.updatedAt).toBe(20);
    expect(row!.summary?.seats).toBeUndefined();
  });
});
