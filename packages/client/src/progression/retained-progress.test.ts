import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EngineHost, SessionConfig } from "../engine/host.js";
import { SAVE_SCHEMA, type SaveMeta } from "../engine/game-storage.js";
import type { GameSummary, SeatSummary } from "../engine/game-summary.js";
import { TOGETHER_COUNTERS } from "../engine/record-together.js";
import { setSaveRemovalGuard } from "../store/save-removal-guard.js";
import { SessionStore } from "../store/session-store.js";
import { mergeRetainedRow, mergerFor } from "../sync/sync-merge.js";
import { isSyncedKey } from "../sync/join-preview.js";
import { hasProgressKeys } from "../view/sync-setup-prompt.js";
import { playerStatsOf, type StatsNames } from "../view/player-stats-model.js";
import { NO_DECK_FEATS } from "./deck-feats.js";
import { computeProgress, type ProgressInputs, type ProgressSaves } from "./progress-compute.js";
import {
  RETAINED_PROGRESS_PREFIX,
  parseRetainedGames,
  readRetainedGames,
  readRetainedRaw,
  retainedKeyOf,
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

/** A `localStorage` over `data`; `failOn` makes `setItem` throw for the keys it matches (a full quota). */
const storageOf = (data: Map<string, string>, failOn: (key: string) => boolean = () => false) => ({
  get length() {
    return data.size;
  },
  key: (index: number) => [...data.keys()][index] ?? null,
  getItem: (key: string) => data.get(key) ?? null,
  setItem: (key: string, value: string) => {
    if (failOn(key)) throw new Error("quota");
    data.set(key, value);
  },
  removeItem: (key: string) => void data.delete(key),
});

/** The kept games' keys in `data`. */
const shardKeys = (data: Map<string, string>): string[] =>
  [...data.keys()].filter((key) => key.startsWith(RETAINED_PROGRESS_PREFIX)).sort();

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
    vi.stubGlobal("localStorage", storageOf(data));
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

  it("writes the rows and deletes the games inside the removal guard (sync paused around both)", async () => {
    const win = meta();
    const saves = [win];
    const seen: string[] = [];
    setSaveRemovalGuard(async (work) => {
      seen.push(`before: ${shardKeys(data).length} kept, ${saves.length} saved`);
      const result = await work();
      seen.push(`after: ${shardKeys(data).length} kept, ${saves.length} saved`);
      return result;
    });
    try {
      await expect(new SessionStore(hostOf(saves)).deleteSaves([win.id])).resolves.toBe(1);
    } finally {
      setSaveRemovalGuard(null);
    }
    expect(seen).toEqual(["before: 0 kept, 1 saved", "after: 1 kept, 0 saved"]);
  });

  it("writes one key per removed game, each holding that game's row", async () => {
    const one = meta();
    const two = meta({ config: { ...CONFIG, scenarioId: "klaw" } });
    const lesson = meta({ guided: { kind: "aspect" } as NonNullable<SaveMeta["guided"]> });
    const saves = [one, two, lesson];
    await expect(new SessionStore(hostOf(saves)).deleteSaves([one.id, two.id, lesson.id])).resolves.toBe(3);
    expect(shardKeys(data)).toEqual([retainedKeyOf(one.id), retainedKeyOf(two.id)].sort());
    expect(JSON.parse(data.get(retainedKeyOf(one.id))!)).toEqual(retainedGameOf(one));
    expect(JSON.parse(data.get(retainedKeyOf(two.id))!)).toEqual(retainedGameOf(two));
  });

  it("a write that fails (a full quota) deletes nothing and leaves no new key; a key kept before is put back", async () => {
    const old = meta();
    const fresh = meta({ config: { ...CONFIG, scenarioId: "klaw" } });
    const last = meta({ config: { ...CONFIG, scenarioId: "ultron" } });
    // `old` was kept by a removal whose delete then failed; its row is rewritten now, then rolled back.
    const oldRow = JSON.stringify({ ...retainedGameOf(old)!, round: 1 });
    data.set(retainedKeyOf(old.id), oldRow);
    data.set("mc-unlocks", "{}");
    vi.stubGlobal(
      "localStorage",
      storageOf(data, (key) => key === retainedKeyOf(last.id)),
    );
    const saves = [old, fresh, last];
    await expect(new SessionStore(hostOf(saves)).deleteSaves(saves.map((s) => s.id))).rejects.toThrow();
    expect(saves).toHaveLength(3);
    expect(shardKeys(data)).toEqual([retainedKeyOf(old.id)]);
    expect(data.get(retainedKeyOf(old.id))).toBe(oldRow);
    expect(data.get("mc-unlocks")).toBe("{}");
  });

  it("deletes nothing when storage cannot be read", async () => {
    vi.stubGlobal("localStorage", undefined);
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

  it("keeps no list the deck has itself, as large as the one dealt", () => {
    const [player] = CONFIG.players;
    const players = [{ ...player!, ownList: ["01001", "01004"], ownPrinting: "x.lost" }] as SessionConfig["players"];
    expect(retainedGameOf(meta({ config: { ...CONFIG, players } }))!.config.players).toEqual([
      { identityCardId: SPIDER_MAN },
    ]);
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

  it("reads every kept key with the saves: a bad key is skipped, a saved game counts once, as its save", () => {
    const one = meta();
    const two = meta({ config: { ...CONFIG, scenarioId: "klaw" } });
    expect(retainProgressOf([one, two])).toBe("kept");
    data.set(retainedKeyOf("bad"), "{not json");
    data.set(retainedKeyOf("odd"), JSON.stringify({ id: "odd", shape: "from a newer build" }));
    data.set("mc-retained-progressive", JSON.stringify(retainedGameOf(meta())));
    expect(readRetainedRaw()).toHaveLength(4);
    expect([...readRetainedGames().keys()].sort()).toEqual([one.id, two.id].sort());
    // `one` is still a save (its delete failed, say): the save counts, the kept row of `two` adds to it.
    const changed = { ...one, round: 9 };
    const merged = withRetainedGames([changed]);
    expect(merged.map((s) => s.id).sort()).toEqual([one.id, two.id].sort());
    expect(merged.find((s) => s.id === one.id)).toBe(changed);
    expect([...progressFrom([]).progress.wonScenarioIds].sort()).toEqual(["klaw", "rhino"]);
    // The worker gets the raw texts and parses them the same way.
    expect([...parseRetainedGames(readRetainedRaw()).keys()].sort()).toEqual([one.id, two.id].sort());
  });

  it("keeps a four-seat win in under 5 KB, every counter set", () => {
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
    // (the summary seats' decks are some 0.8 KB of it), each in its own key, far under sync's 512 KiB per record.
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
  });

  it("ignores a bad key or row instead of breaking progress", () => {
    data.set(retainedKeyOf("a"), "not json");
    data.set(retainedKeyOf("b"), JSON.stringify({ id: "b" }));
    data.set(retainedKeyOf("c"), "7");
    expect(readRetainedGames().size).toBe(0);
    expect(parseRetainedGames(null).size).toBe(0);
  });

  it("syncs: one record per game, not per-device, merged by the newer reading, and counts as progress for the sync prompt", () => {
    const key = retainedKeyOf("g");
    expect(key.startsWith("mc-")).toBe(true);
    expect(isSyncedKey(`ls:${key}`)).toBe(true);
    expect(mergerFor(`ls:${key}`)).toBe(mergeRetainedRow);
    expect(hasProgressKeys([key])).toBe(true);
  });
});
