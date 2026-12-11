import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { describe, expect, test, vi } from "vitest";
import { SAVE_SCHEMA, type SaveMeta } from "../engine/game-storage.js";
import type { GameSummary } from "../engine/game-summary.js";
import { IdbGameStorage } from "../engine/idb-game-storage.js";
import { NO_DECK_FEATS } from "../progression/deck-feats.js";
import { computeProgress, type ProgressInputs, type ProgressSaves } from "../progression/progress-compute.js";
import {
  RETAINED_PROGRESS_PREFIX,
  parseRetainedGames,
  retainProgressOf,
  retainedKeyOf,
  withRetainedGames,
} from "../progression/retained-progress.js";
import { DEFAULT_UNLOCK_PREFS, UNLOCK_HEROES, Unlocks } from "../progression/unlocks.js";
import type { KeyValueStorage } from "../save-data/save-data.js";
import { deriveCredentials } from "./sync-credentials.js";
import { SyncEngine } from "./sync-engine.js";
import { FakeServer } from "./sync-fakes.js";
import { IdbLocalSaveData } from "./sync-local.js";
import { IdbSyncStateStore } from "./sync-state.js";
import type { ConflictChoice, GameConflict, LocalSaveData } from "./sync-types.js";

const creds = await deriveCredentials("ABCDEFGHJKMNPQRSTUVWXYZ23");

class MapStorage implements KeyValueStorage {
  readonly map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  key(index: number) {
    return [...this.map.keys()][index] ?? null;
  }
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.map.set(key, value);
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
}

function device(server: FakeServer, answer: ConflictChoice, wrap: (local: LocalSaveData) => LocalSaveData = (l) => l) {
  const factory = new IDBFactory();
  const storage = new MapStorage();
  const games = new IdbGameStorage(factory);
  const local = new IdbLocalSaveData({
    indexedDB: factory,
    localStorage: storage,
    openGameId: () => null,
    newId: () => "copied-game",
  });
  const asked: GameConflict[] = [];
  const engine = new SyncEngine({
    credentials: creds,
    api: server.api,
    local: wrap(local),
    state: new IdbSyncStateStore(new IDBFactory()),
    resolveConflict: async (conflict) => {
      asked.push(conflict);
      return answer;
    },
  });
  return { games, storage, local, engine, asked };
}

const progress = (count: number, updatedAt: number) =>
  ({ round: 1 + Math.floor(count / 10), commandCount: count, updatedAt, status: "active", outcome: null }) as never;

async function play(d: ReturnType<typeof device>, id: string, from: number, to: number, tag: string, at: number) {
  if (from === 0) {
    const meta = {
      id,
      schema: 4,
      config: { scenarioId: "rhino" },
      createdAt: 1,
      updatedAt: at,
      status: "active",
      round: 1,
      commandCount: 0,
      outcome: null,
      campaignId: null,
      campaignNodeId: null,
    } as never;
    await d.games.create(meta, { marker: "baseline" } as never);
  }
  for (let seq = from; seq < to; seq++)
    await d.games.append(id, seq, { type: tag, n: seq } as never, progress(seq + 1, at));
}

describe("the engine over the real local layer", () => {
  test("a game and a setting travel from one device to another, then further play", async () => {
    const server = new FakeServer();
    const a = device(server, "keep-both");
    const b = device(server, "keep-both");
    await play(a, "g", 0, 70, "x", 2000);
    a.storage.setItem("mc-unlocks", '{"points":3}');
    const first = await a.engine.sync();
    expect(first.ok && first.pushed).toBe(5);
    const second = await b.engine.sync();
    expect(second.ok).toBe(true);
    expect(b.storage.getItem("mc-unlocks")).toBe('{"points":3}');
    expect((await b.local.snapshot()).map((r) => r.hash)).toEqual((await a.local.snapshot()).map((r) => r.hash));

    await play(a, "g", 70, 90, "x", 3000);
    await a.engine.sync();
    await b.engine.sync();
    expect((await b.local.snapshot()).map((r) => r.hash)).toEqual((await a.local.snapshot()).map((r) => r.hash));
    const quiet = await b.engine.sync();
    expect(quiet.ok && quiet.pushed + quiet.applied).toBe(0);
  });

  test("diverged games are asked about, and keep-both really copies the game", async () => {
    const server = new FakeServer();
    const a = device(server, "keep-both");
    const b = device(server, "keep-both");
    await play(a, "g", 0, 10, "x", 2000);
    await a.engine.sync();
    await b.engine.sync();
    await play(a, "g", 10, 20, "x", 3000);
    await play(b, "g", 10, 20, "y", 3500);
    await a.engine.sync();
    const result = await b.engine.sync();
    expect(result.ok && result.conflicts).toBe(1);
    expect(b.asked[0]).toMatchObject({ gameId: "g", campaign: false });
    const ids = (await b.local.snapshot()).filter((r) => r.key.endsWith(":meta")).map((r) => r.key);
    expect(ids).toEqual(["game:copied-game:meta", "game:g:meta"]);
    await a.engine.sync();
    expect((await a.local.snapshot()).map((r) => r.hash)).toEqual((await b.local.snapshot()).map((r) => r.hash));
  });
});

// ---- progress kept from games removed from history (#1159; Codex review, PR #1403) ---------------------------------

const SPIDER_MAN = UNLOCK_HEROES.find((h) => h.name === "Spider-Man (Peter Parker)")!.identityCardId;
// Beating Rhino opens Wave 1, Captain America with it (`unlocks.test.ts`).
const CAP = UNLOCK_HEROES.find((h) => h.name === "Captain America")!.identityCardId;

const inputs = {
  howToPlay: { done: 0, total: 6 },
  unlockedEverything: false,
  watched: 0,
  deckFeats: NO_DECK_FEATS,
  mods: { installed: {}, packs: [] },
} as unknown as ProgressInputs;

type Device = ReturnType<typeof device>;

/** A won game of `scenarioId`, saved on `d` as the engine saves a finished one. */
async function won(d: Device, id: string, scenarioId: string, at: number) {
  const meta: SaveMeta = {
    id,
    schema: SAVE_SCHEMA,
    config: {
      scenarioId,
      difficulty: "standard",
      players: [{ identityCardId: SPIDER_MAN, deck: ["01001"] }],
      seed: 1,
    },
    createdAt: 1,
    updatedAt: at,
    status: "won",
    round: 5,
    commandCount: 0,
    outcome: { result: "win", reason: "villainDefeated" },
    campaignId: null,
    campaignNodeId: null,
  } as SaveMeta;
  await d.games.create(meta, { marker: "baseline" } as never);
}

/** Past games' "Remove from history" on `d`, as `SessionStore.deleteSaves` does it: keep the rows, then delete. */
async function removeGames(d: Device, ids: readonly string[]) {
  vi.stubGlobal("localStorage", d.storage);
  try {
    const metas = (await d.games.list()).filter((meta) => ids.includes(meta.id));
    expect(retainProgressOf(metas)).toBe("kept");
  } finally {
    vi.unstubAllGlobals();
  }
  for (const id of ids) await d.games.delete(id);
}

/** The kept rows' keys on `d`. */
const keptKeys = (d: Device): string[] =>
  [...d.storage.map.keys()].filter((key) => key.startsWith(RETAINED_PROGRESS_PREFIX)).sort();

/** What `refreshUnlocks` works out on `d`: its saves plus its kept rows. */
async function progressOf(d: Device) {
  const saves = await d.games.list();
  const raws = keptKeys(d).map((key) => d.storage.getItem(key)!);
  return computeProgress(inputs, {
    saves: withRetainedGames(saves, parseRetainedGames(raws)) as unknown as ProgressSaves,
    campaigns: [],
    decksBuilt: false,
  });
}

const unlocksOf = async (d: Device) => {
  const result = await progressOf(d);
  return new Unlocks({
    progress: result.progress,
    prefs: DEFAULT_UNLOCK_PREFS,
    achievementPoints: result.achievementPoints,
  });
};

const gameIds = async (d: Device) => (await d.games.list()).map((meta) => meta.id).sort();

describe("progress kept from removed games, over sync", () => {
  test("a removal while a pull of another device's kept row waits to apply: both rows and their progress survive, on a fresh device too", async () => {
    const server = new FakeServer();
    let gate: Promise<void> | null = null;
    let waiting = false;
    const a = device(server, "keep-both", (local) => ({
      openGameId: () => local.openGameId(),
      snapshot: () => local.snapshot(),
      copyGame: (records) => local.copyGame(records),
      apply: async (write, deleted) => {
        if (gate) {
          waiting = true;
          await gate;
        }
        return local.apply(write, deleted);
      },
    }));
    const b = device(server, "keep-both");
    await won(a, "rhino-win", "rhino", 2000);
    await won(a, "klaw-win", "klaw", 2100);
    await a.engine.sync();
    await b.engine.sync();
    expect(await gameIds(b)).toEqual(["klaw-win", "rhino-win"]);
    const before = await progressOf(a);
    expect([...before.progress.wonScenarioIds].sort()).toEqual(["klaw", "rhino"]);

    // B removes the Rhino win; its kept row and the game's deletion go up together.
    await removeGames(b, ["rhino-win"]);
    expect((await b.engine.sync()).ok).toBe(true);

    // A pulls them, but the apply waits; meanwhile the player removes the Klaw win on A.
    let open!: () => void;
    gate = new Promise<void>((resolve) => (open = resolve));
    const pulling = a.engine.sync();
    await vi.waitFor(() => expect(waiting).toBe(true));
    await removeGames(a, ["klaw-win"]);
    open();
    gate = null;
    expect((await pulling).ok).toBe(true);
    expect(keptKeys(a)).toEqual([retainedKeyOf("klaw-win"), retainedKeyOf("rhino-win")]);
    expect((await a.engine.sync()).ok).toBe(true);
    expect((await b.engine.sync()).ok).toBe(true);

    const fresh = device(server, "keep-both");
    expect((await fresh.engine.sync()).ok).toBe(true);
    for (const d of [a, b, fresh]) {
      expect(await gameIds(d)).toEqual([]);
      expect(keptKeys(d)).toEqual([retainedKeyOf("klaw-win"), retainedKeyOf("rhino-win")]);
      const after = await progressOf(d);
      expect(after.progress).toEqual(before.progress);
      expect(after.earnedIds).toEqual(before.earnedIds);
      expect(after.lifetimePoints).toBe(before.lifetimePoints);
    }
  });

  test("a fresh device joining after removals gets the kept progress and the unlocks it opens", async () => {
    const server = new FakeServer();
    const a = device(server, "keep-both");
    await won(a, "rhino-win", "rhino", 2000);
    await a.engine.sync();
    expect((await unlocksOf(a)).heroLock(CAP)).toBeNull();
    const earned = (await unlocksOf(a)).points().earned;
    await removeGames(a, ["rhino-win"]);
    await a.engine.sync();

    const fresh = device(server, "keep-both");
    expect((await fresh.engine.sync()).ok).toBe(true);
    expect(await gameIds(fresh)).toEqual([]);
    expect(keptKeys(fresh)).toEqual([retainedKeyOf("rhino-win")]);
    const unlocks = await unlocksOf(fresh);
    expect(unlocks.heroLock(CAP)).toBeNull();
    expect(unlocks.scenarioEarned("rhino")).toBe(true);
    expect(unlocks.points().earned).toBe(earned);
  });

  test("two devices removing different games before either syncs converge on a third", async () => {
    const server = new FakeServer();
    const a = device(server, "keep-both");
    const b = device(server, "keep-both");
    await won(a, "rhino-win", "rhino", 2000);
    await won(a, "klaw-win", "klaw", 2100);
    await a.engine.sync();
    await b.engine.sync();
    await removeGames(a, ["rhino-win"]);
    await removeGames(b, ["klaw-win"]);
    await a.engine.sync();
    await b.engine.sync();
    await a.engine.sync();
    const third = device(server, "keep-both");
    await third.engine.sync();
    for (const d of [a, b, third]) {
      expect(await gameIds(d)).toEqual([]);
      expect(keptKeys(d)).toEqual([retainedKeyOf("klaw-win"), retainedKeyOf("rhino-win")]);
      expect([...(await progressOf(d)).progress.wonScenarioIds].sort()).toEqual(["klaw", "rhino"]);
    }
  });

  for (const first of ["stale", "backfilled"] as const) {
    test(`two rows for one game end as the backfilled one everywhere (the ${first} device syncs first)`, async () => {
      const server = new FakeServer();
      const stale = device(server, "keep-both");
      const backfilled = device(server, "keep-both");
      await won(stale, "rhino-win", "rhino", 2000);
      await stale.engine.sync();
      await backfilled.engine.sync();
      // One device fills in the game's numbers (which raises its stamp), then each removes it before syncing.
      const summary = { lossReason: null, heroesDefeated: 0, teamUpsPlayed: 2, seats: [] } as unknown as GameSummary;
      expect(await backfilled.games.setSummary("rhino-win", summary, 3000, 2000)).toBe(true);
      await removeGames(stale, ["rhino-win"]);
      await removeGames(backfilled, ["rhino-win"]);
      const key = retainedKeyOf("rhino-win");
      const newer = backfilled.storage.getItem(key)!;
      expect(stale.storage.getItem(key)).not.toBe(newer);
      const order = first === "stale" ? [stale, backfilled, stale] : [backfilled, stale, backfilled];
      for (const d of order) expect((await d.engine.sync()).ok).toBe(true);
      const third = device(server, "keep-both");
      await third.engine.sync();
      for (const d of [stale, backfilled, third]) {
        expect(d.storage.getItem(key)).toBe(newer);
        expect(await gameIds(d)).toEqual([]);
      }
    });
  }
});
