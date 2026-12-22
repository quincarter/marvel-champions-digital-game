import { describe, expect, test } from "vitest";
import { SETTINGS_KEY, SettingsStore } from "../settings-store.js";
import { defaultSettings } from "../settings.js";
import { FakeServer, FakeState } from "../sync/sync-fakes.js";
import { IdbLocalSaveData } from "../sync/sync-local.js";
import { deriveCredentials } from "../sync/sync-credentials.js";
import { SyncEngine } from "../sync/sync-engine.js";
import { IDBFactory } from "fake-indexeddb";
import { isSyncExcludedKey } from "./device-keys.js";
import type { KeyValueStorage } from "./save-data.js";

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
      localStorage: storage,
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
  return { storage, settings, engine, sync, set };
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

/** `mc-settings` as a build from before the entries writes it: from what it read at its start, entries untouched. */
const oldBuildSaves = (storage: MapStorage, settings: Record<string, unknown>): void =>
  storage.setItem(SETTINGS_KEY, JSON.stringify({ version: 1, ...settings }));

describe("beside a build from before settings synced", () => {
  test("one sharing this profile syncs the entries and deletes nothing", async () => {
    const server = new FakeServer();
    const [a, b] = [await device(server), await device(server)];
    a.set({ darkMode: true });
    await a.sync();
    await b.sync();
    // The old tab rewrites the record from its own start, and syncs.
    oldBuildSaves(a.storage, { musicVolume: 5 });
    await a.engine.sync();
    await b.sync();
    expect(b.settings.current.darkMode).toBe(true);
    expect(a.settings.reload()).toMatchObject({ darkMode: true, musicVolume: 5 });
  });

  test("entries it kept apply when the device updates, and a choice made after stands", async () => {
    const storage = new MapStorage();
    oldBuildSaves(storage, { darkMode: false });
    storage.setItem("mc-setting:darkMode", "true");
    const settings = new SettingsStore(storage, () => defaultSettings());
    expect(settings.current.darkMode).toBe(true);
    settings.set({ ...settings.current, darkMode: false });
    expect(settings.reload().darkMode).toBe(false);
  });
});

describe("a setting's entry", () => {
  test("is written for the settings an update finds, and for none kept on the device", () => {
    const storage = new MapStorage();
    oldBuildSaves(storage, { darkMode: true, musicVolume: 3 });
    new SettingsStore(storage);
    expect([...storage.map.keys()].sort()).toEqual(["mc-setting:darkMode", "mc-settings"]);
  });

  test("deleted from the cloud comes back from this device's own record", async () => {
    const server = new FakeServer();
    const [a, b] = [await device(server), await device(server)];
    a.set({ darkMode: true });
    await a.sync();
    await b.sync();
    a.storage.removeItem("mc-setting:darkMode");
    await a.engine.sync();
    await b.sync();
    await b.sync();
    await a.sync();
    for (const one of [a, b]) expect(one.settings.current.darkMode).toBe(true);
    expect(server.liveCount()).toBe(1);
  });

  test("stands when mc-settings is damaged", () => {
    const storage = new MapStorage();
    storage.setItem(SETTINGS_KEY, "{");
    storage.setItem("mc-setting:darkMode", "true");
    expect(new SettingsStore(storage).current.darkMode).toBe(true);
    expect(record(storage)).toMatchObject({ darkMode: true });
  });

  test("a value this build can't read, or a setting it doesn't know, stays as it came", () => {
    const storage = new MapStorage();
    storage.setItem("mc-setting:fromTheFuture", '"x"');
    storage.setItem("mc-setting:heroArt", '"holographic"');
    storage.setItem("mc-setting:largeCardText", "not json");
    const settings = new SettingsStore(storage);
    settings.set({ ...settings.current, darkMode: true });
    expect(storage.getItem("mc-setting:fromTheFuture")).toBe('"x"');
    expect(storage.getItem("mc-setting:heroArt")).toBe('"holographic"');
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
