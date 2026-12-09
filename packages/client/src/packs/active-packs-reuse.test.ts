/**
 * A load reads and checks only the packs that changed since the last one (issue #1363): an update re-checked every
 * installed pack (every file read back and hashed), which held the Mod Store's buttons for about 30 seconds on a phone.
 */
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it } from "vitest";
import type { PackManifest } from "@mc/content";
import { loadActivePacks, loadKeyOf, type PackLoader } from "./active-packs.js";
import { setLoadedPacks } from "./pack-registry.js";
import { IdbPackStore, type InstalledPack, type PackStorage } from "./pack-store.js";

const newStore = () => new IdbPackStore({ factory: new IDBFactory() });
const pause = () => new Promise((resolve) => setTimeout(resolve, 5));

const manifestOf = (id: string, version = "1.0.0", packs: readonly string[] = []): PackManifest =>
  ({
    id,
    version,
    name: id,
    kind: "hero",
    files: [{ path: "cards.json", sha256: "0".repeat(64), bytes: 2 }],
    contents: { cards: "cards.json" },
    requires: { app: ">=0.1.0", packs },
  }) as unknown as PackManifest;

const install = (store: PackStorage, manifest: PackManifest) =>
  store.install(manifest, new Map([["cards.json", new Uint8Array([91, 93])]]));

/** A loader that loads anything and counts what it was asked to check, by pack id. */
function countingLoader(fail: ReadonlySet<string> = new Set()): { load: PackLoader; checks: string[] } {
  const checks: string[] = [];
  const load: PackLoader = async (m) => {
    checks.push(m.id);
    if (fail.has(m.id)) return { ok: false, reason: "broken" };
    return {
      ok: true,
      runtime: { id: m.id, version: m.version, name: m.name, requires: [], cards: [], abilities: {}, decks: [] },
    };
  };
  return { load, checks };
}

beforeEach(() => setLoadedPacks([]));

describe("loading after an install (issue #1363)", () => {
  it("checks only the pack that changed; the others keep their check", async () => {
    const store = newStore();
    await install(store, manifestOf("a"));
    await install(store, manifestOf("b"));
    const { load, checks } = countingLoader();
    await loadActivePacks(store, load);
    expect(checks.sort()).toEqual(["a", "b"]);

    checks.length = 0;
    await pause();
    await install(store, manifestOf("b", "1.1.0"));
    const statuses = await loadActivePacks(store, load);
    expect(checks).toEqual(["b"]);
    expect(statuses).toMatchObject([
      { id: "a", loaded: true },
      { id: "b", version: "1.1.0", loaded: true },
    ]);
  });

  it("checks a pack again when a pack it needs changed", async () => {
    const store = newStore();
    await install(store, manifestOf("base"));
    await pause();
    await install(store, manifestOf("addon", "1.0.0", ["base"]));
    await install(store, manifestOf("other"));
    const { load, checks } = countingLoader();
    await loadActivePacks(store, load);
    checks.length = 0;
    await pause();
    await install(store, manifestOf("base", "2.0.0"));
    await loadActivePacks(store, load);
    expect(checks.sort()).toEqual(["addon", "base"]);
  });

  it("checks a pack once when two loads start together (an install's refresh and its load check)", async () => {
    const store = newStore();
    await install(store, manifestOf("a"));
    const { load, checks } = countingLoader();
    await Promise.all([loadActivePacks(store, load), loadActivePacks(store, load)]);
    expect(checks).toEqual(["a"]);
  });

  it("tries a pack that failed its check again next time", async () => {
    const store = newStore();
    await install(store, manifestOf("a"));
    const { load, checks } = countingLoader(new Set(["a"]));
    expect(await loadActivePacks(store, load)).toMatchObject([{ id: "a", loaded: false }]);
    await loadActivePacks(store, load);
    expect(checks).toEqual(["a", "a"]);
  });

  it("checks a reinstalled pack again, and another loader checks everything", async () => {
    const store = newStore();
    await install(store, manifestOf("a"));
    const { load, checks } = countingLoader();
    await loadActivePacks(store, load);
    await pause();
    // The same version stored again (Install again on a pack that did not load).
    await install(store, manifestOf("a"));
    await loadActivePacks(store, load);
    expect(checks).toEqual(["a", "a"]);
    const other = countingLoader();
    await loadActivePacks(store, other.load);
    expect(other.checks).toEqual(["a"]);
  });
});

describe("loadKeyOf", () => {
  const record = (id: string, version: string, packs: readonly string[] = [], at = "t"): InstalledPack => ({
    id,
    version,
    manifest: manifestOf(id, version, packs),
    installedAt: at,
    withdrawn: false,
  });

  it("follows the packs a pack needs, and a missing one, without looping on a cycle", () => {
    const a = record("a", "1", ["b"]);
    const b = record("b", "1", ["a"]);
    const byId = new Map([
      ["a", a],
      ["b", b],
    ]);
    expect(loadKeyOf(a, byId)).toBe("a@1@t@[b@1@t@[a@1@t@]]");
    expect(loadKeyOf(record("c", "1", ["gone"]), byId)).toBe("c@1@t@[gone@-]");
    const newer = new Map([...byId, ["b", record("b", "2", ["a"])]]);
    expect(loadKeyOf(a, newer)).not.toBe(loadKeyOf(a, byId));
  });
});
