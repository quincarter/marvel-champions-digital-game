import type { PackIndex } from "@mc/content";
import { describe, expect, test, vi } from "vitest";
import { buildPack } from "../packs/test-zip.js";
import type { PackStorage } from "../packs/pack-store.js";
import { reinstallPacks, reinstallPlanOf } from "./mod-reinstall.js";
import type { SavedPack } from "./saved-packs.js";

const saved = (id: string): SavedPack => ({ id, version: "1.0.0", name: id, kind: "hero", fromStore: true });

const indexOf = (...entries: PackIndex["packs"]): PackIndex =>
  ({ schema: 1, generated: "2026-12-01", packs: entries }) as never;

describe("reinstallPlanOf", () => {
  test("the catalog's packs can be reinstalled; missing, withdrawn or too-new ones cannot", () => {
    const here = buildPack({ id: "fan-here" }).entry;
    const withdrawn = { ...buildPack({ id: "fan-withdrawn" }).entry, withdrawn: true };
    const tooNew = buildPack({ id: "fan-new" }).entry;
    const needsNewer = {
      ...tooNew,
      versions: { [tooNew.latest]: { ...tooNew.versions[tooNew.latest]!, requires: { app: ">=99.0.0" } } },
    };
    const plan = reinstallPlanOf(
      ["fan-here", "fan-withdrawn", "fan-new", "fan-gone"].map(saved),
      indexOf(here, withdrawn, needsNewer),
      "1.0.0",
      [],
    );
    expect(plan.available.map((item) => item.pack.id)).toEqual(["fan-here"]);
    expect(plan.available[0]!.entry).toBe(here);
    expect(plan.unavailable.map((pack) => pack.id)).toEqual(["fan-withdrawn", "fan-new", "fan-gone"]);
  });

  test("with no catalog nothing can be reinstalled", () => {
    expect(reinstallPlanOf([saved("a")], null, "1.0.0", [])).toEqual({ available: [], unavailable: [saved("a")] });
  });
});

describe("reinstallPacks", () => {
  test("installs each through the given install, and a failure does not stop the rest", async () => {
    const store = {} as PackStorage;
    const install = vi.fn(async (entry: { id: string }, _deps: { store: PackStorage }) => {
      if (entry.id === "fan-b") throw new Error("offline");
    });
    const each = vi.fn();
    const items = ["fan-a", "fan-b", "fan-c"].map((id) => ({ pack: saved(id), entry: buildPack({ id }).entry }));
    const outcomes = await reinstallPacks(items, { store, install, onEach: each });
    expect([...outcomes]).toEqual([
      ["fan-a", "installed"],
      ["fan-b", "failed"],
      ["fan-c", "installed"],
    ]);
    expect(install.mock.calls.map(([entry, deps]) => [entry.id, deps.store])).toEqual([
      ["fan-a", store],
      ["fan-b", store],
      ["fan-c", store],
    ]);
    expect(each.mock.calls.map((call) => call[2])).toEqual([1, 2, 3]);
  });
});
