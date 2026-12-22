import { describe, expect, test } from "vitest";
import type { InstalledPack } from "../packs/pack-store.js";
import type { KeyValueStorage } from "./save-data.js";
import { forgetInstalledMod, listedMods, modsOnOtherDevices, noteInstalledMods } from "./synced-mods.js";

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

const pack = (id: string, version = "1.0.0", fromStore = true): InstalledPack =>
  ({
    id,
    version,
    manifest: { name: `Pack ${id}`, kind: "hero" },
    installedAt: "2026-12-22T00:00:00Z",
    withdrawn: false,
    ...(fromStore ? { source: { zipSha256: "x" } } : {}),
  }) as unknown as InstalledPack;

/** What sync does with the list: `to` gets exactly `from`'s entries. */
function sync(from: MapStorage, to: MapStorage): void {
  for (const key of [...to.map.keys()]) if (key.startsWith("mc-installed-mod:")) to.map.delete(key);
  for (const [key, value] of from.map) if (key.startsWith("mc-installed-mod:")) to.map.set(key, value);
}

const ids = (storage: MapStorage) => listedMods(storage).map((one) => one.id);

describe("the synced mods list", () => {
  test("another device sees what it lacks, and which it can get from the store", () => {
    const [a, b] = [new MapStorage(), new MapStorage()];
    noteInstalledMods([pack("one"), pack("mine", "2.0.0", false)], a);
    sync(a, b);
    expect(modsOnOtherDevices(new Set(["one"]), b)).toEqual([
      { id: "mine", version: "2.0.0", name: "Pack mine", kind: "hero", fromStore: false },
    ]);
  });

  test("a mod removed on one device stays off the list, though another still has it", () => {
    const [a, b] = [new MapStorage(), new MapStorage()];
    noteInstalledMods([pack("one"), pack("two")], a);
    sync(a, b);
    noteInstalledMods([pack("one"), pack("two")], b);
    forgetInstalledMod("one", b);
    sync(b, a);
    noteInstalledMods([pack("one"), pack("two")], a);
    expect(ids(a)).toEqual(["two"]);
  });

  test("updating it on a device that kept it doesn't list it again", () => {
    const [a, b] = [new MapStorage(), new MapStorage()];
    noteInstalledMods([pack("one")], a);
    sync(a, b);
    noteInstalledMods([pack("one")], b);
    forgetInstalledMod("one", a);
    sync(a, b);
    noteInstalledMods([pack("one", "2.0.0")], b);
    expect(ids(b)).toEqual([]);
  });

  test("a removed mod installed again is listed again, and an update changes its version", () => {
    const a = new MapStorage();
    noteInstalledMods([pack("one")], a);
    forgetInstalledMod("one", a);
    expect(ids(a)).toEqual([]);
    noteInstalledMods([pack("one", "1.1.0")], a);
    noteInstalledMods([pack("one", "1.2.0")], a);
    expect(listedMods(a)).toMatchObject([{ id: "one", version: "1.2.0" }]);
  });

  test("a pack store that reads empty takes nothing off the list", () => {
    const a = new MapStorage();
    noteInstalledMods([pack("one")], a);
    noteInstalledMods([], a);
    expect(ids(a)).toEqual(["one"]);
  });

  test("a damaged entry hides only itself", () => {
    const a = new MapStorage();
    noteInstalledMods([pack("one")], a);
    a.setItem("mc-installed-mod:bad", "{");
    expect(ids(a)).toEqual(["one"]);
  });
});
