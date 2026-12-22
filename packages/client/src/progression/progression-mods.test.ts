import { beforeEach, describe, expect, test, vi } from "vitest";
import { noteModRemoval } from "../packs/mod-removals.js";
import { forgetInstalledMod, listedMods } from "../save-data/synced-mods.js";
import { refreshUnlocks } from "./progression.js";

const mocks = vi.hoisted(() => {
  const stored = new Map<string, string>();
  vi.stubGlobal("indexedDB", {});
  vi.stubGlobal("localStorage", {
    get length() {
      return stored.size;
    },
    key: (index: number) => [...stored.keys()][index] ?? null,
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
    removeItem: (key: string) => void stored.delete(key),
  });
  return { stored, list: vi.fn() };
});
vi.mock("../packs/pack-store.js", async (original) => ({
  ...(await original<typeof import("../packs/pack-store.js")>()),
  IdbPackStore: class {
    list = mocks.list;
  },
}));
vi.mock("../session.js", () => ({
  appSession: () => ({
    store: { listSaves: async () => [] },
    settings: { promoArt: [], promoArtOn: false },
  }),
  campaignService: () => ({ storage: { list: async () => [] } }),
  deckStorage: () => ({ list: async () => [] }),
}));

const installed = [{ id: "one", version: "1.0.0", manifest: { name: "One", kind: "hero" } }];

describe("a progress read and the synced mods list", () => {
  beforeEach(() => {
    mocks.stored.clear();
    mocks.list.mockReset();
  });

  test("lists the mods installed here", async () => {
    mocks.list.mockResolvedValue(installed);
    await refreshUnlocks();
    expect(listedMods().map((mod) => mod.id)).toEqual(["one"]);
  });

  test("does not list again a mod removed while the pack store was being read", async () => {
    mocks.list.mockResolvedValue(installed);
    await refreshUnlocks();
    let answer!: (packs: typeof installed) => void;
    mocks.list.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const refresh = refreshUnlocks();
    await vi.waitFor(() => expect(answer).toBeDefined());
    noteModRemoval();
    forgetInstalledMod("one");
    answer(installed);
    await refresh;
    expect(listedMods()).toEqual([]);
  });
});
