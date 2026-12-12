import type { PackIndex, PackIndexEntry } from "@mc/content";
import { describe, expect, test, vi } from "vitest";
import type { ActivePackStatus } from "../packs/active-packs.js";
import type { InstallDeps } from "../packs/install-pack.js";
import type { InstalledPack, PackStorage } from "../packs/pack-store.js";
import { buildPack } from "../packs/test-zip.js";
import { canInstallIn } from "../view/mod-store-model.js";
import { brokenPackIdsOf, reinstallPacks, reinstallPlanOf } from "./mod-reinstall.js";
import type { SavedPack } from "./saved-packs.js";

const saved = (id: string): SavedPack => ({ id, version: "1.0.0", name: id, kind: "hero", fromStore: true });

const indexOf = (...entries: PackIndexEntry[]): PackIndex =>
  ({ schema: 1, generated: "2026-12-01", packs: entries }) as never;

/** A catalog entry whose latest version needs `packs` (and, optionally, a newer game). */
function entryOf(id: string, packs: string[] = [], app = ">=0.1.0"): PackIndexEntry {
  const entry = buildPack({ id }).entry;
  const latest = entry.versions[entry.latest]!;
  return { ...entry, versions: { [entry.latest]: { ...latest, requires: { app, packs } } } };
}

const canInstall = canInstallIn({ appVersion: "1.0.0", supportedDslFeatures: [], installed: new Map() });

describe("reinstallPlanOf", () => {
  test("by the Mod Store's plan: needed packs come first; withdrawn, too new or missing ones are out", () => {
    const index = indexOf(
      entryOf("fan-base"),
      entryOf("fan-hero", ["fan-base"]),
      { ...entryOf("fan-withdrawn"), withdrawn: true },
      entryOf("fan-new", [], ">=99.0.0"),
      entryOf("fan-orphan", ["fan-nowhere"]),
    );
    const plan = reinstallPlanOf(
      ["fan-hero", "fan-withdrawn", "fan-new", "fan-orphan", "fan-gone"].map(saved),
      index,
      new Map(),
      canInstall,
    );
    expect(plan.available.map((item) => [item.pack.id, item.steps.map((step) => step.id)])).toEqual([
      ["fan-hero", ["fan-base", "fan-hero"]],
    ]);
    expect(plan.unavailable.map((pack) => pack.id)).toEqual(["fan-withdrawn", "fan-new", "fan-orphan", "fan-gone"]);
  });

  test("a needed pack that is installed is fetched again only when it does not load for its own sake", () => {
    const index = indexOf(entryOf("fan-base"), entryOf("fan-hero", ["fan-base"]));
    const installed = new Map([
      ["fan-base", { id: "fan-base", version: "1.0.0", manifest: {}, source: { zipSha256: "a" } } as InstalledPack],
    ]);
    const status = { id: "fan-base", version: "1.0.0", name: "fan-base", loaded: false };
    const stepsWith = (reason: string): string[] | undefined =>
      reinstallPlanOf(
        [saved("fan-hero")],
        index,
        installed,
        canInstall,
        brokenPackIdsOf([{ ...status, reason }]),
      ).available[0]?.steps.map((step) => step.id);
    expect(stepsWith("Damaged: cards.json is missing from the store")).toEqual(["fan-base", "fan-hero"]);
    expect(stepsWith("Needs fan-other to be installed and working")).toEqual(["fan-hero"]);
  });

  test("a pack not known to come from the store is left to the player, whatever the catalog has under its id", () => {
    const plan = reinstallPlanOf(
      [saved("fan-a"), { ...saved("fan-b"), fromStore: false }],
      indexOf(entryOf("fan-a"), entryOf("fan-b")),
      new Map(),
      canInstall,
    );
    expect(plan.available.map((item) => item.pack.id)).toEqual(["fan-a"]);
    expect(plan.unavailable.map((pack) => pack.id)).toEqual(["fan-b"]);
  });

  test("nor is it fetched for another mod: what needs it waits for it, what includes it comes without (PR #1447 review)", () => {
    const boxed = entryOf("fan-box");
    const latest = boxed.versions[boxed.latest]!;
    const box = { ...boxed, versions: { [boxed.latest]: { ...latest, includes: { packs: ["fan-own", "fan-a"] } } } };
    const index = indexOf(
      entryOf("fan-own"),
      entryOf("fan-hero", ["fan-own"]),
      entryOf("fan-a"),
      box as PackIndexEntry,
    );
    const own = { ...saved("fan-own"), fromStore: false };
    const stepsOf = (plan: ReturnType<typeof reinstallPlanOf>) =>
      plan.available.map((item) => [item.pack.id, item.steps.map((step) => step.id).sort()]);

    const plan = reinstallPlanOf([saved("fan-hero"), own, saved("fan-box")], index, new Map(), canInstall);
    expect(stepsOf(plan)).toEqual([["fan-box", ["fan-a", "fan-box"]]]);
    expect(plan.unavailable.map((pack) => pack.id)).toEqual(["fan-hero", "fan-own"]);
    // Planned again without it on the list (Try again).
    const again = reinstallPlanOf([saved("fan-hero")], index, new Map(), canInstall, new Set(), new Set(["fan-own"]));
    expect(again.unavailable.map((pack) => pack.id)).toEqual(["fan-hero"]);
    // Back on the device, the player's own copy serves; one that does not load is not replaced either.
    const installed = new Map([["fan-own", { id: "fan-own", version: "1.0.0", manifest: {} } as InstalledPack]]);
    const back = (broken: string[]) =>
      reinstallPlanOf([saved("fan-hero")], index, installed, canInstall, new Set(broken), new Set(["fan-own"]));
    expect(stepsOf(back([]))).toEqual([["fan-hero", ["fan-hero"]]]);
    expect(stepsOf(back(["fan-own"]))).toEqual([]);
  });

  test("with no catalog nothing can be reinstalled", () => {
    expect(reinstallPlanOf([saved("a")], null, new Map(), canInstall)).toEqual({
      available: [],
      unavailable: [saved("a")],
    });
  });
});

describe("reinstallPacks", () => {
  const store = {} as PackStorage;
  const status = (id: string, loaded = true): ActivePackStatus => ({ id, version: "1.0.0", name: id, loaded });
  const index = indexOf(
    entryOf("fan-base"),
    entryOf("fan-a", ["fan-base"]),
    entryOf("fan-b", ["fan-base"]),
    entryOf("fan-c"),
  );
  const plan = reinstallPlanOf(["fan-a", "fan-b", "fan-c"].map(saved), index, new Map(), canInstall);

  test("installs the merged plans once each, then counts a mod installed only once it loads", async () => {
    const install = vi.fn(async (_entry: PackIndexEntry, _deps: InstallDeps, _version: string) => undefined);
    const reload = vi.fn(async () => [status("fan-base"), status("fan-a"), status("fan-b", false), status("fan-c")]);
    const progress = vi.fn();
    const result = await reinstallPacks(plan.available, { store, install, reload, onProgress: progress });
    expect(install.mock.calls.map(([entry, , version]) => [entry.id, version])).toEqual([
      ["fan-base", "1.0.0"],
      ["fan-a", "1.0.0"],
      ["fan-b", "1.0.0"],
      ["fan-c", "1.0.0"],
    ]);
    expect(progress.mock.calls).toEqual([
      [1, 4],
      [2, 4],
      [3, 4],
      [4, 4],
    ]);
    expect(reload).toHaveBeenCalledWith(store);
    expect([...result]).toEqual([
      ["fan-a", "installed"],
      ["fan-b", "failed"],
      ["fan-c", "installed"],
    ]);
  });

  test("a failed needed pack fails what needs it; Try again fetches only what does not load yet", async () => {
    const install = vi.fn(async (entry: PackIndexEntry) => {
      if (entry.id === "fan-base") throw new Error("offline");
    });
    const reload = vi.fn(async () => [status("fan-c")]);
    const first = await reinstallPacks(plan.available, { store, install, reload });
    expect(install.mock.calls.map(([entry]) => entry.id)).toEqual(["fan-base", "fan-c"]);
    expect([...first.values()]).toEqual(["failed", "failed", "installed"]);

    const again = vi.fn(async (_entry: PackIndexEntry) => undefined);
    const loadsNow = vi.fn(async () => ["fan-base", "fan-a", "fan-b", "fan-c"].map((id) => status(id)));
    const retry = plan.available.filter((item) => first.get(item.pack.id) === "failed");
    const statuses = [status("fan-c")];
    const second = await reinstallPacks(retry, { store, install: again, reload: loadsNow, statuses });
    expect(again.mock.calls.map(([entry]) => entry.id)).toEqual(["fan-base", "fan-a", "fan-b"]);
    expect([...second]).toEqual([
      ["fan-a", "installed"],
      ["fan-b", "installed"],
    ]);
  });

  test("a download that stalls is given up on, and with it the rest; one that keeps going is not (PR #1447 review)", async () => {
    const items = reinstallPlanOf(["fan-a", "fan-b", "fan-c"].map(saved), index, new Map(), canInstall).available;
    const tried: string[] = [];
    let signal: AbortSignal | null | undefined;
    vi.stubGlobal("fetch", (_url: string, init: RequestInit) => {
      signal = init.signal;
      return new Promise(() => undefined);
    });
    const install = async (entry: PackIndexEntry, deps: InstallDeps): Promise<unknown> => {
      tried.push(entry.id);
      if (entry.id !== items[1]!.pack.id) {
        // Slower in all than the limit, with word of itself on the way.
        for (let i = 0; i < 4; i++) {
          await new Promise((resolve) => setTimeout(resolve, 60));
          deps.onProgress?.({ phase: "download", received: i, total: 4 });
        }
        return undefined;
      }
      return deps.fetch!("https://packs.example/b.zip");
    };
    try {
      const outcomes = await reinstallPacks(items, {
        store,
        install,
        stallMs: 150,
        reload: async () => tried.map((id) => status(id)),
      });
      const [first, second, third] = items.map((item) => item.pack.id);
      expect(tried).not.toContain(third);
      // The one that was not tried has no outcome: it is still only missing.
      expect([...outcomes]).toEqual([
        [first, "installed"],
        [second, "failed"],
      ]);
      expect(signal?.aborted).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  test("one given up on stores nothing, however late its download ends", async () => {
    const items = reinstallPlanOf([saved("fan-c")], index, new Map(), canInstall).available;
    const put = vi.fn(async () => undefined);
    let arrive!: () => void;
    let late: Promise<unknown> | undefined;
    const install = (_entry: PackIndexEntry, deps: InstallDeps): Promise<unknown> =>
      (late = new Promise<void>((resolve) => (arrive = resolve)).then(() =>
        deps.store.install({} as never, new Map()),
      ));
    const outcomes = await reinstallPacks(items, {
      store: { install: put } as unknown as PackStorage,
      install,
      stallMs: 20,
      reload: async () => [],
    });
    expect(outcomes.get("fan-c")).toBe("failed");
    arrive();
    await expect(late).rejects.toThrow();
    expect(put).not.toHaveBeenCalled();
  });

  test("a load that fails vouches for nothing", async () => {
    const result = await reinstallPacks(plan.available, {
      store,
      install: async () => undefined,
      reload: async () => null,
    });
    expect([...result.values()]).toEqual(["failed", "failed", "failed"]);
  });
});
