import { afterEach, describe, expect, test, vi } from "vitest";
import { retainedKeyOf } from "./retained-progress.js";
import { UNLOCK_HEROES } from "./unlocks.js";

// Each `listSaves` call hands back a promise this test settles itself, so it decides which read lands first.
const reads: Array<(saves: unknown[]) => void> = [];
/** What the campaign store answers. */
const campaignList = vi.fn((): Promise<unknown[]> => Promise.resolve([]));
vi.mock("../session.js", () => ({
  appSession: () => ({
    store: { listSaves: () => new Promise((resolve) => reads.push(resolve)) },
    settings: { promoArt: [], promoArtOn: false },
  }),
  campaignService: () => ({ storage: { list: () => campaignList() } }),
  deckStorage: () => ({ list: () => Promise.resolve([]) }),
}));

const { onProgressRead, refreshUnlocks } = await import("./progression.js");

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe("a progress read that lands after Boot went on without it (issue #871)", () => {
  test("tells the screen that is up, though the screen's own read is still pending", async () => {
    const heard: boolean[] = [];
    const stop = onProgressRead((changed) => heard.push(changed));
    // Boot's read, given up on after its time, then Title's, which never lands.
    const boot = refreshUnlocks();
    void refreshUnlocks();
    await flush();
    expect(reads).toHaveLength(2);
    reads[0]!([]);
    await boot;
    await flush();
    expect(heard).toHaveLength(1);
    stop();
  });

  test("still reports a change to a screen whose own read found the progress already applied", async () => {
    reads.length = 0;
    const won = [{ id: "g1", status: "won", config: { scenarioId: "rhino", players: [] } }];
    // Boot's read is still out when a screen (scenario select, say) draws and starts its own.
    const boot = refreshUnlocks();
    const screen = refreshUnlocks();
    await flush();
    expect(reads).toHaveLength(2);
    // Boot's lands first and applies the win; the screen's then finds nothing new of its own.
    reads[0]!(won);
    await expect(boot).resolves.toBe(true);
    reads[1]!(won);
    // The screen drew before either landed, so it must still be told to redraw.
    await expect(screen).resolves.toBe(true);
  });
});

describe("progress kept from games removed from history (#1159)", () => {
  afterEach(() => vi.unstubAllGlobals());

  // Beating Rhino opens Wave 1, Captain America with it (`unlocks.test.ts`).
  const CAP = UNLOCK_HEROES.find((h) => h.name === "Captain America")!.identityCardId;

  test("a kept Rhino win counts with no saves at all", async () => {
    const won = { id: "gone", status: "won", round: 4, updatedAt: 1, outcome: null };
    const row = { ...won, config: { scenarioId: "rhino", difficulty: "standard", players: [] } };
    const data = new Map([[retainedKeyOf("gone"), JSON.stringify(row)]]);
    vi.stubGlobal("localStorage", {
      get length() {
        return data.size;
      },
      key: (index: number) => [...data.keys()][index] ?? null,
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    });
    // A fresh module: the reads above already applied a Rhino win to this one.
    vi.resetModules();
    const fresh = await import("./progression.js");
    expect(fresh.unlocks().heroLock(CAP)).not.toBeNull();
    reads.length = 0;
    const refresh = fresh.refreshUnlocks();
    await flush();
    reads[0]!([]);
    await refresh;
    expect(fresh.unlocks().heroLock(CAP)).toBeNull();
    expect(fresh.unlocks().scenarioEarned("rhino")).toBe(true);
  });
});

describe("Free picks puts what is open on its own switch (#1833)", () => {
  afterEach(() => vi.unstubAllGlobals());

  const CAP = UNLOCK_HEROES.find((h) => h.name === "Captain America")!.identityCardId;
  const rhinoWin = [{ id: "g1", status: "won", config: { scenarioId: "rhino", players: [] } }];

  /** A fresh module over a stored `mc-unlocks`, as the app starts. */
  const start = async (stored: object) => {
    const data = new Map([["mc-unlocks", JSON.stringify({ version: 2, ...stored })]]);
    vi.stubGlobal("localStorage", {
      get length() {
        return data.size;
      },
      key: (index: number) => [...data.keys()][index] ?? null,
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    });
    vi.resetModules();
    const fresh = await import("./progression.js");
    const read = async (saves: unknown[]) => {
      reads.length = 0;
      const refresh = fresh.refreshUnlocks();
      await flush();
      reads[0]!(saves);
      await refresh;
    };
    return { fresh, read, stored: () => JSON.parse(data.get("mc-unlocks")!) as Record<string, unknown> };
  };

  test("a profile that already had it on keeps what it earned, once; a later win opens nothing", async () => {
    const { fresh, read, stored } = await start({ freePicks: true });
    const { relock } = await import("./unlocks.js");
    await read(rhinoWin);
    expect(fresh.unlocks().heroLock(CAP)).toBeNull();
    expect(stored().freePicksSwitches).toHaveProperty(`hero:${CAP}`);
    // Switched off, it stays off through the next reads, and beating Klaw doesn't open Ms. Marvel.
    fresh.setUnlockPrefs(relock(fresh.unlocks().prefs, { kind: "hero", identityCardId: CAP }));
    await read([...rhinoWin, { id: "g2", status: "won", config: { scenarioId: "klaw", players: [] } }]);
    expect(fresh.unlocks().heroLock(CAP)).not.toBeNull();
    expect(fresh.unlocks().heroLock("05001a")).not.toBeNull();
  });

  test("a read that misses the campaigns, or from before a sync, makes no switches; the next one does", async () => {
    const { fresh, read, stored } = await start({ freePicks: true });
    campaignList.mockRejectedValueOnce(new Error("no store"));
    await read(rhinoWin);
    expect(stored().freePicksSwitches).toBeUndefined();
    // In flight when a sync writes other saves: what it read is old.
    reads.length = 0;
    const old = fresh.refreshUnlocks();
    await flush();
    fresh.dropUnlockCaches();
    reads[0]!([]);
    await old;
    expect(stored().freePicksSwitches).toBeUndefined();
    await read(rhinoWin);
    expect(stored().freePicksSwitches).toHaveProperty(`hero:${CAP}`);
  });

  test("switched on after a read, what was earned is on switches straight away", async () => {
    const { fresh, read, stored } = await start({});
    await read(rhinoWin);
    fresh.setUnlockPrefs({ ...fresh.unlocks().prefs, freePicks: true });
    expect(stored().freePicksSwitches).toHaveProperty(`hero:${CAP}`);
    expect(fresh.unlocks().heroLock(CAP)).toBeNull();
  });

  test("switched on before the first read, it waits for it instead of closing what was earned", async () => {
    const { fresh, read, stored } = await start({});
    fresh.setUnlockPrefs({ ...fresh.unlocks().prefs, freePicks: true });
    expect(stored().freePicksSwitches).toBeUndefined();
    await read(rhinoWin);
    expect(stored().freePicksSwitches).toHaveProperty(`hero:${CAP}`);
    expect(fresh.unlocks().heroLock(CAP)).toBeNull();
  });
});
