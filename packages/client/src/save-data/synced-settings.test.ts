import { describe, expect, test } from "vitest";
import { SETTINGS_KEY, SettingsStore } from "../settings-store.js";
import { defaultSettings } from "../settings.js";
import { FakeServer, FakeState } from "../sync/sync-fakes.js";
import { IdbLocalSaveData } from "../sync/sync-local.js";
import { deriveCredentials } from "../sync/sync-credentials.js";
import { SyncEngine } from "../sync/sync-engine.js";
import { IDBFactory } from "fake-indexeddb";
import { isSyncExcludedKey } from "./device-keys.js";
import { savedKeys, type KeyValueStorage } from "./save-data.js";
import { settingsAsEntries } from "./synced-settings.js";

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

const record = (storage: MapStorage) => JSON.parse(storage.getItem(SETTINGS_KEY) ?? "{}") as Record<string, unknown>;

/** A device with its settings, syncing one shared space. */
async function device(server: FakeServer) {
  const storage = new MapStorage();
  const settings = new SettingsStore(storage, () => defaultSettings());
  const engine = new SyncEngine({
    credentials: await deriveCredentials("ABCDEFGHJKMNPQRSTUVWXYZ23"),
    api: server.api,
    local: new IdbLocalSaveData({
      indexedDB: new IDBFactory(),
      localStorage: settingsAsEntries(storage),
      openGameId: () => null,
    }),
    state: new FakeState(),
    resolveConflict: async () => "later",
  });
  const sync = async () => {
    expect((await engine.sync()).ok).toBe(true);
    settings.reload();
  };
  const set = (change: Partial<ReturnType<typeof defaultSettings>>) => settings.set({ ...settings.current, ...change });
  return { storage, settings, sync, set };
}

describe("settings on two synced devices", () => {
  test("a player's choices follow them; this device's own stay", async () => {
    const server = new FakeServer();
    const [a, b] = [await device(server), await device(server)];
    a.set({ darkMode: true, musicVolume: 20, couchMode: a.settings.current.couchMode });
    b.set({ musicVolume: 70 });
    await a.sync();
    await b.sync();
    expect(b.settings.current).toMatchObject({ darkMode: true, musicVolume: 70 });
    b.set({ darkMode: false });
    await b.sync();
    await a.sync();
    expect(a.settings.current).toMatchObject({ darkMode: false, musicVolume: 20 });
  });

  test("different settings changed on each device are both kept", async () => {
    const server = new FakeServer();
    const [a, b] = [await device(server), await device(server)];
    a.set({ darkMode: true });
    await a.sync();
    await b.sync();
    a.set({ largeCardText: true });
    b.set({ confirmBeforeEndTurn: false });
    await a.sync();
    await b.sync();
    await a.sync();
    for (const one of [a, b]) {
      expect(one.settings.current).toMatchObject({ darkMode: true, largeCardText: true, confirmBeforeEndTurn: false });
    }
  });

  test("a new device sends no defaults, and takes the player's choices over its own first ones", async () => {
    const server = new FakeServer();
    const a = await device(server);
    a.set({ darkMode: true, houseRulesDefault: ["rule"] });
    await a.sync();
    const b = await device(server);
    b.set({ darkMode: true });
    b.set({ darkMode: false });
    await b.sync();
    expect(b.settings.current).toMatchObject({ darkMode: true, houseRulesDefault: ["rule"] });
    expect(server.liveCount()).toBe(2);
  });
});

describe("settingsAsEntries", () => {
  test("lists only what the player set, one entry each, and no device setting", () => {
    const storage = new MapStorage();
    storage.setItem(SETTINGS_KEY, JSON.stringify({ version: 1, darkMode: true, musicVolume: 3 }));
    storage.setItem("mc-guide", "{}");
    expect(savedKeys(settingsAsEntries(storage)).sort()).toEqual(["mc-guide", "mc-setting:darkMode", "mc-settings"]);
  });

  test("rows an older build kept are taken in once it updates, over this device's own", () => {
    const storage = new MapStorage();
    storage.setItem(SETTINGS_KEY, JSON.stringify({ version: 1, darkMode: false, musicVolume: 3 }));
    storage.setItem("mc-setting:darkMode", "true");
    storage.setItem("mc-setting:largeCardText", "not json");
    savedKeys(settingsAsEntries(storage));
    expect(record(storage)).toEqual({ version: 1, darkMode: true, musicVolume: 3 });
    expect([...storage.map.keys()]).toEqual([SETTINGS_KEY]);
  });

  test("a newer build's setting stays as it came, and so does a value this build can't read", () => {
    const storage = new MapStorage();
    const entries = settingsAsEntries(storage);
    entries.setItem("mc-setting:fromTheFuture", '"x"');
    entries.setItem("mc-setting:heroArt", '"holographic"');
    expect(entries.getItem("mc-setting:fromTheFuture")).toBe('"x"');
    // The next change here must not drop it, or sync would delete it everywhere.
    const settings = new SettingsStore(storage, () => defaultSettings());
    settings.set({ ...settings.current, darkMode: true });
    expect(entries.getItem("mc-setting:heroArt")).toBe('"holographic"');
    expect(savedKeys(entries)).toContain("mc-setting:fromTheFuture");
  });

  test("a device setting another build sent is never taken", () => {
    expect(isSyncExcludedKey("mc-setting:musicVolume")).toBe(true);
    expect(isSyncExcludedKey("mc-setting:darkMode")).toBe(false);
  });
});

test("a change in this tab keeps what another tab changed since", () => {
  const storage = new MapStorage();
  const [one, two] = [new SettingsStore(storage), new SettingsStore(storage)];
  one.set({ ...one.current, darkMode: true });
  two.set({ ...two.current, largeCardText: true });
  expect(record(storage)).toMatchObject({ darkMode: true, largeCardText: true });
});
