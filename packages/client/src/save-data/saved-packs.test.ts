import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { describe, expect, test } from "vitest";
import { IdbPackStore } from "../packs/pack-store.js";
import { buildPack } from "../packs/test-zip.js";
import { missingPacksOf, readSavedPacks, type SavedPack } from "./saved-packs.js";

describe("readSavedPacks", () => {
  test("lists each installed pack by id, without its bytes", async () => {
    const factory = new IDBFactory();
    const store = new IdbPackStore({ factory });
    for (const id of ["fan-b", "fan-a"]) {
      const { manifest, contents } = buildPack({ id, version: "2.0.0", manifestOverride: { name: id.toUpperCase() } });
      await store.install(manifest, new Map(Object.entries(contents)), { zipSha256: "cd".repeat(32) });
    }
    await store.close();
    expect(await readSavedPacks(factory)).toEqual([
      { id: "fan-a", version: "2.0.0", name: "FAN-A", kind: "hero", fromStore: true },
      { id: "fan-b", version: "2.0.0", name: "FAN-B", kind: "hero", fromStore: true },
    ]);
  });

  test("a device with no mods lists none", async () => {
    expect(await readSavedPacks(new IDBFactory())).toEqual([]);
  });

  test("a mod database whose open never ends is given up on, not read as empty, and is closed if it opens after all (#871)", async () => {
    const request = {} as { onsuccess?: () => void; result: unknown };
    let closed = false;
    request.result = {
      close: () => (closed = true),
      transaction: () => ({ objectStore: () => ({ getAll: () => ({}) }) }),
    };
    const factory = { open: () => request } as unknown as IDBFactory;
    expect(await readSavedPacks(factory, 10)).toBeNull();
    expect(closed).toBe(false);
    request.onsuccess!();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(closed).toBe(true);
  });
});

test("missingPacksOf: any installed version counts as there", () => {
  const listed: SavedPack[] = ["a", "b", "c"].map((id) => ({
    id,
    version: "1.0.0",
    name: id,
    kind: "",
    fromStore: true,
  }));
  expect(missingPacksOf(listed, new Set(["b"])).map((pack) => pack.id)).toEqual(["a", "c"]);
});
