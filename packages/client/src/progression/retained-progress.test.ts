import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EngineHost, SessionConfig } from "../engine/host.js";
import { SAVE_SCHEMA, type SaveMeta } from "../engine/game-storage.js";
import type { GameSummary, SeatSummary } from "../engine/game-summary.js";
import { TOGETHER_COUNTERS } from "../engine/record-together.js";
import { SessionStore } from "../store/session-store.js";
import { DEFAULT_MERGERS, mergeRetainedProgress } from "../sync/sync-merge.js";
import { SYNC_EXCLUDED_KEYS } from "../sync/sync-local.js";
import { playerStatsOf, type StatsNames } from "../view/player-stats-model.js";
import { NO_DECK_FEATS } from "./deck-feats.js";
import { computeProgress, type ProgressInputs, type ProgressSaves } from "./progress-compute.js";
import {
  RETAINED_PROGRESS_KEY,
  RETAINED_PROGRESS_MAX_BYTES,
  parseRetainedGames,
  readRetainedGames,
  retainedGameOf,
  retainProgressOf,
  withRetainedGames,
} from "./retained-progress.js";
import { DEFAULT_UNLOCK_PREFS, UNLOCK_HEROES, Unlocks, type UnlockPrefs } from "./unlocks.js";

const SPIDER_MAN = UNLOCK_HEROES.find((h) => h.name === "Spider-Man (Peter Parker)")!.identityCardId;
// Beating Rhino opens Wave 1, Captain America with it (`unlocks.test.ts`).
const CAP = UNLOCK_HEROES.find((h) => h.name === "Captain America")!.identityCardId;

const CONFIG: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ identityCardId: SPIDER_MAN, deck: ["01001", "01002", "01003"], deckName: "Spidey" }],
  seed: 1,
};

const seat: SeatSummary = {
  identityCardId: SPIDER_MAN,
  aspects: ["justice"],
  deck: ["01001"],
  plays: { "01001": 2 },
  activations: { "01002": 1 },
  entered: { "01001": 1 },
  damage: 14,
  thwart: 6,
  defeated: false,
  drawnCards: { "01001": 3 },
  paidWith: { "01003": 2 },
  deckName: "Spidey",
};

const summary: GameSummary = {
  lossReason: null,
  heroesDefeated: 0,
  winners: [{ identityCardId: SPIDER_MAN } as GameSummary["winners"][number]],
  alliesPlayed: 1,
  seats: [seat],
  villains: ["Rhino"],
  encounterRevealed: { "01094": 2 },
  hurtBy: { "01094": 3 },
} as GameSummary;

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
  summary,
  ...overrides,
});

const inputs = {
  howToPlay: { done: 0, total: 6 },
  unlockedEverything: false,
  watched: 0,
  deckFeats: NO_DECK_FEATS,
  mods: { installed: {}, packs: [] },
} as unknown as ProgressInputs;

/** What `refreshUnlocks` works out from these saves and the kept record, as it reads them. */
const progressFrom = (saves: readonly SaveMeta[]) =>
  computeProgress(inputs, {
    saves: withRetainedGames(saves) as unknown as ProgressSaves,
    campaigns: [],
    decksBuilt: false,
  });

const unlocksFrom = (saves: readonly SaveMeta[], prefs: UnlockPrefs = DEFAULT_UNLOCK_PREFS): Unlocks => {
  const result = progressFrom(saves);
  return new Unlocks({ progress: result.progress, prefs, achievementPoints: result.achievementPoints });
};

const NAMES: StatsNames = {
  cardName: () => undefined,
  cardType: () => undefined,
  cardAspect: () => undefined,
  scenarioName: (id) => (id === "rhino" ? "Rhino" : undefined),
  starterDeck: () => undefined,
};

/** A fake engine host holding `saves`: only what `SessionStore.deleteSaves` uses. */
function hostOf(saves: SaveMeta[]): EngineHost {
  return {
    subscribe: () => () => undefined,
    listSaves: async () => [...saves],
    deleteSaves: async (ids: readonly string[]) => {
      const before = saves.length;
      saves.splice(0, saves.length, ...saves.filter((s) => !ids.includes(s.id)));
      return before - saves.length;
    },
  } as unknown as EngineHost;
}

describe("progress kept from games removed from history (#1159, the owner 2026-12-09)", () => {
  let data: Map<string, string>;
  beforeEach(() => {
    data = new Map();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("removing the only Rhino win keeps Rhino's unlock, the points it earned and its achievements; the stats drop it", async () => {
    const rhinoWin = meta();
    const loss = meta({ status: "lost", outcome: { result: "loss", reason: "allPlayersDefeated" } });
    const saves = [rhinoWin, loss];
    const before = progressFrom(saves);
    const unlocksBefore = unlocksFrom(saves);
    expect(unlocksFrom([loss]).heroLock(CAP)).not.toBeNull();
    expect(before.progress.wonScenarioIds).toEqual(["rhino"]);
    expect(unlocksBefore.heroLock(CAP)).toBeNull();
    expect(before.earnedIds.length).toBeGreaterThan(0);
    expect(playerStatsOf(saves, NAMES).header.record).toBe("1–1");

    const store = new SessionStore(hostOf(saves));
    await expect(store.deleteSaves([rhinoWin.id])).resolves.toBe(1);
    expect(saves.map((s) => s.id)).toEqual([loss.id]);

    const after = progressFrom(saves);
    const unlocksAfter = unlocksFrom(saves);
    expect(after.progress).toEqual(before.progress);
    expect(unlocksAfter.heroLock(CAP)).toBeNull();
    expect(unlocksAfter.scenarioEarned("rhino")).toBe(true);
    expect(after.earnedIds).toEqual(before.earnedIds);
    expect(after.achievementPoints).toBe(before.achievementPoints);
    expect(after.lifetimePoints).toBe(before.lifetimePoints);
    expect(unlocksAfter.points().earned).toBe(unlocksBefore.points().earned);
    // Your stats read the saves alone: the win is gone from them.
    expect(playerStatsOf(saves, NAMES).header.record).toBe("0–1");
  });

  it("points spent before a removal never leave the total below zero after it", async () => {
    const saves = [meta()];
    const earned = unlocksFrom(saves).points().earned;
    expect(earned).toBeGreaterThan(0);
    const prefs: UnlockPrefs = { ...DEFAULT_UNLOCK_PREFS, charges: [{ id: "hero:x", points: earned }] };
    expect(unlocksFrom(saves, prefs).points().total).toBe(0);
    await new SessionStore(hostOf(saves)).deleteSaves([saves[0]!.id]);
    expect(saves).toEqual([]);
    expect(unlocksFrom(saves, prefs).points()).toEqual({ earned, spent: earned, total: 0 });
  });

  it("deletes nothing when the record cannot be written", async () => {
    vi.stubGlobal("localStorage", {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      },
    });
    const saves = [meta()];
    await expect(new SessionStore(hostOf(saves)).deleteSaves([saves[0]!.id])).rejects.toThrow();
    expect(saves).toHaveLength(1);
  });

  it("keeps a small row: no deck lists, pack cards or stats-only counters, and nothing for games that earn nothing", () => {
    const pack = {
      id: "fan",
      name: "Fan pack",
      cards: [{ code: "x.fan.01" }],
      abilities: { big: "script" },
      scenarios: [{ id: "fan-villain", name: "Fan villain", cards: [] }],
      decks: [{ id: "fan-deck", identityCardId: "x.fan.01a", cards: ["x.fan.02"] }],
      achievements: [{ id: "a" }],
    };
    const row = retainedGameOf(meta({ config: { ...CONFIG, packs: [pack] as never } }))!;
    expect(row.config.players[0]).toEqual({ identityCardId: SPIDER_MAN });
    expect(row.config.packs).toEqual([
      {
        id: "fan",
        name: "Fan pack",
        scenarios: [{ id: "fan-villain" }],
        decks: [{ id: "fan-deck", identityCardId: "x.fan.01a" }],
        achievements: [{ id: "a" }],
      },
    ]);
    expect(row.summary?.seats?.[0]).toEqual({
      identityCardId: SPIDER_MAN,
      aspects: ["justice"],
      deck: ["01001"],
      defeated: false,
    });
    for (const field of ["encounterRevealed", "hurtBy", "villains"]) expect(row.summary).not.toHaveProperty(field);
    expect(row.config).not.toHaveProperty("seed");
    expect(row).not.toHaveProperty("commandCount");
    // A house-rule pack stays a house rule (`isCustomSave` reads only whether `houseRule` is there).
    const house = retainedGameOf(
      meta({ config: { ...CONFIG, packs: [{ id: "h", houseRule: { big: 1 } }] as never } }),
    )!;
    expect(house.config.packs).toEqual([{ id: "h", houseRule: true, scenarios: [], decks: [] }]);

    expect(retainedGameOf(meta({ status: "active" }))).toBeNull();
    expect(retainedGameOf(meta({ adjusted: true }))).toBeNull();
    expect(retainedGameOf(meta({ guided: { kind: "aspect" } as NonNullable<SaveMeta["guided"]> }))).toBeNull();
  });

  it("counts a game both saved and kept once; a save's newer row replaces the one kept before", () => {
    const win = meta();
    expect(retainProgressOf([win])).toBe("kept");
    // Still a save (the first removal's delete failed), since given a backfilled summary: the save is the newer reading.
    const backfilled = { ...win, summary: { ...summary, teamUpsPlayed: 2 } as GameSummary };
    expect(retainProgressOf([backfilled])).toBe("kept");
    expect(readRetainedGames().get(win.id)?.summary?.teamUpsPlayed).toBe(2);
    expect(withRetainedGames([win]).map((s) => s.id)).toEqual([win.id]);
    expect(withRetainedGames([]).map((s) => s.id)).toEqual([win.id]);
  });

  it("never overwrites a record it cannot parse, and writes back rows it cannot read as they were", async () => {
    data.set(RETAINED_PROGRESS_KEY, "{not json");
    const saves = [meta()];
    expect(retainProgressOf(saves)).toBe("failed");
    await expect(new SessionStore(hostOf(saves)).deleteSaves([saves[0]!.id])).rejects.toThrow();
    expect(saves).toHaveLength(1);
    expect(data.get(RETAINED_PROGRESS_KEY)).toBe("{not json");
    data.set(RETAINED_PROGRESS_KEY, "[1]");
    expect(retainProgressOf(saves)).toBe("failed");

    // A row from a newer build (or a hand edit) this one cannot read survives this one's removal unchanged.
    const odd = { id: "odd", shape: "from a newer build" };
    data.set(RETAINED_PROGRESS_KEY, JSON.stringify({ odd, n: 7 }));
    expect(retainProgressOf(saves)).toBe("kept");
    const stored = JSON.parse(data.get(RETAINED_PROGRESS_KEY)!) as Record<string, unknown>;
    expect(stored.odd).toEqual(odd);
    expect(stored.n).toBe(7);
    expect(parseRetainedGames(data.get(RETAINED_PROGRESS_KEY)).has(saves[0]!.id)).toBe(true);
  });

  it("keeps a four-seat win in under 5 KB, every counter set; refuses a removal past sync's limit", async () => {
    const codes = (seat: number): string[] =>
      Array.from(
        { length: 40 },
        (_, i) => `${String(10 + seat).padStart(2, "0")}${String(1 + (i % 25)).padStart(3, "0")}`,
      );
    const counts = (seat: number): Record<string, number> =>
      Object.fromEntries(
        codes(seat)
          .slice(0, 20)
          .map((code, i) => [code, 1 + (i % 3)]),
      );
    const players = [0, 1, 2, 3].map((n) => ({
      identityCardId: `${n}1001a`,
      aspects: ["justice"],
      deck: codes(n),
      deckName: `Deck ${n}`,
    }));
    const seats: SeatSummary[] = players.map((player, n) => ({
      identityCardId: player.identityCardId,
      aspects: ["justice"],
      deck: codes(n),
      plays: counts(n),
      activations: counts(n),
      entered: counts(n),
      damage: 30,
      thwart: 12,
      defeated: n === 3,
      drawn: 30,
      resources: { energy: 3, mental: 4, physical: 2, wild: 1 } as never,
      paidWith: counts(n),
      discardedToPay: 4,
      bestTurn: { damage: 9, thwart: 5 },
      allyDamage: { [`${n}1010`]: 6, [`${n}1011`]: 2 },
      allyBlocks: { [`${n}1010`]: 2 },
      drawnCards: counts(n),
      starterDeckId: `deck-${n}`,
      deckId: `built-${n}`,
      deckName: `Deck ${n}`,
    }));
    const ids = ["p1", "p2", "p3", "p4"];
    const full = {
      ...summary,
      seats,
      villains: ["Rhino", "Rhino II"],
      sideSchemes: { seen: counts(5), defeated: counts(6) },
      defeatedBy: "villainAttack",
      defeatedByCardId: "01094",
      encounterRevealed: counts(7),
      hurtBy: counts(8),
      finalBlowBy: `01001a`,
      finalBlowCardId: "01001",
      teamUpsPlayed: 2,
      together: Object.fromEntries(ids.map((id) => [id, Object.fromEntries(TOGETHER_COUNTERS.map((c) => [c, 12]))])),
      feats: Object.fromEntries(
        ids.map((id) => [
          id,
          {
            minionsDefeated: 15,
            maxEngagedMinions: 3,
            maxExcess: 14,
            deckResets: 1,
            stunDefeats: 10,
            maxPaidForOneCard: 6,
            fellBelowHalf: true,
            ownObligationRemoved: false,
            maxSurgeChain: 2,
          },
        ]),
      ),
      boosts: {
        seats: Object.fromEntries(ids.map((id) => [id, { luckyStreakMax: 3, bigBoosts: 2, remoteDefeats: [] }])),
        leaderRedirects: {},
      },
      endState: {
        winners: [],
        seats: ids.map((playerId, n) => ({
          playerId,
          identityCardId: `${n}1001a`,
          usesSupports: 1,
          fullUsesSupports: 0,
        })),
        minionsInPlayAtEnd: 0,
        sideSchemesInPlayAtEnd: 1,
        victoryDisplayCount: 3,
        endPhase: "player",
        groupId: null,
        lokiDefeatedByGroup: null,
      },
    } as unknown as GameSummary;
    const big = meta({ config: { ...CONFIG, players, modularSetIds: ["bomb-scare"] } as SessionConfig, summary: full });
    const row = retainedGameOf(big)!;
    const sizeOf = (value: unknown): number => new TextEncoder().encode(JSON.stringify(value)).length;
    const bytes = sizeOf(row);
    // Every seat with every together, feat and boost counter set: the most a four-seat game's row holds, about 4.3 KB
    // (the summary seats' decks are some 0.8 KB of it). Some 95 such games fit the record; a solo win is about 1.2 KB.
    expect(bytes).toBeLessThan(5 * 1024);
    const lossOf = meta({
      ...big,
      id: "loss",
      status: "lost",
      outcome: { result: "loss", reason: "allPlayersDefeated" },
    });
    const loss = retainedGameOf(lossOf)!;
    expect(sizeOf(loss)).toBeLessThan(bytes - 512);
    // No reader reads a lost game's decks (the card wins count wins only).
    expect(loss.summary?.seats?.[0]?.deck).toEqual([]);
    // The deck a seat played stays, once per card: the Extras card wins read it.
    expect(row.summary?.seats?.[0]?.deck).toHaveLength(25);
    expect(row.summary?.seats?.[0]?.allyDamage).toEqual({ "01010": 6, "01011": 2 });
    expect(row.summary?.seats?.[0]?.starterDeckId).toBe("deck-0");

    // A record one game short of the limit refuses the next removal, and nothing is deleted.
    const filler = JSON.stringify({ pad: "x".repeat(RETAINED_PROGRESS_MAX_BYTES - bytes / 2) });
    data.set(RETAINED_PROGRESS_KEY, filler);
    const saves = [big];
    expect(retainProgressOf(saves)).toBe("full");
    await expect(new SessionStore(hostOf(saves)).deleteSaves([big.id])).rejects.toThrow(/size limit/);
    expect(saves).toHaveLength(1);
    expect(data.get(RETAINED_PROGRESS_KEY)).toBe(filler);
  });

  it("ignores a bad record or row instead of breaking progress", () => {
    data.set(RETAINED_PROGRESS_KEY, "not json");
    expect(readRetainedGames().size).toBe(0);
    data.set(RETAINED_PROGRESS_KEY, JSON.stringify({ a: { id: "a" }, b: 7, c: { id: "other", status: "won" } }));
    expect(readRetainedGames().size).toBe(0);
  });

  it("syncs: the key is not per-device, and two devices' removals merge by game id", () => {
    expect(SYNC_EXCLUDED_KEYS.has(RETAINED_PROGRESS_KEY)).toBe(false);
    expect(RETAINED_PROGRESS_KEY.startsWith("mc-")).toBe(true);
    expect(DEFAULT_MERGERS[`ls:${RETAINED_PROGRESS_KEY}`]).toBe(mergeRetainedProgress);

    const one = retainedGameOf(meta())!;
    const two = retainedGameOf(meta({ config: { ...CONFIG, scenarioId: "klaw" } }))!;
    const local = JSON.stringify({ [one.id]: one });
    const remote = JSON.stringify({ [two.id]: two, [one.id]: { ...one, round: 1 } });
    const merged = mergeRetainedProgress(local, remote);
    // Round trip: what sync writes back is read as both devices' kept games.
    data.set(RETAINED_PROGRESS_KEY, merged);
    const read = readRetainedGames();
    expect([...read.keys()].sort()).toEqual([one.id, two.id].sort());
    expect(read.get(one.id)?.round).toBe(5);
    expect([...progressFrom([]).progress.wonScenarioIds].sort()).toEqual(["klaw", "rhino"]);

    expect(mergeRetainedProgress(local, "garbage")).toBe(local);
    expect(mergeRetainedProgress("garbage", local)).toBe(local);
  });
});
