import type { PackIndex, PackIndexEntry } from "@mc/content";
import { describe, expect, test, vi } from "vitest";
import type { ActivePackStatus } from "../../packs/active-packs.js";
import type { InstalledPack, PackStorage } from "../../packs/pack-store.js";
import { buildPack } from "../../packs/test-zip.js";
import type { SavedPack } from "../../save-data/saved-packs.js";
import { allModsBack, type ModsStep } from "../../view/save-data-model.js";
import { missingModsStepOf, reinstallMissing, type MissingModsDeps } from "./missing-mods.js";

const saved = (id: string): SavedPack => ({ id, version: "1.0.0", name: id, kind: "hero", fromStore: true });

function entryOf(id: string, packs: string[] = []): PackIndexEntry {
  const entry = buildPack({ id }).entry;
  return {
    ...entry,
    versions: { [entry.latest]: { ...entry.versions[entry.latest]!, requires: { app: ">=0.1.0", packs } } },
  };
}

const indexOf = (...entries: PackIndexEntry[]): PackIndex =>
  ({ schema: 1, generated: "2026-12-01", packs: entries }) as never;

/**
 * A device whose packs load as the real loader has it: a damaged one does not, nor does one whose needed pack does not. An
 * install replaces the pack with a good copy, unless its download fails.
 */
function device(index: PackIndex | null, installed: Record<string, string[]>, damaged: string[] = []) {
  const packs = new Map(Object.entries(installed));
  const broken = new Set(damaged);
  const failing = new Set<string>();
  const fetched: string[] = [];
  const loads = (id: string): boolean => packs.has(id) && !broken.has(id) && packs.get(id)!.every(loads);
  const statuses = (): ActivePackStatus[] =>
    [...packs].map(([id, needs]) => ({
      id,
      version: "1.0.0",
      name: id,
      loaded: loads(id),
      ...(loads(id)
        ? {}
        : {
            reason: broken.has(id)
              ? "Damaged: cards.json is missing from the store"
              : `Needs ${needs.join(", ")} to be installed and working`,
          }),
    }));
  const store = {
    list: async () =>
      [...packs].map(
        ([id, needs]) =>
          ({
            id,
            version: "1.0.0",
            manifest: { name: id, requires: { packs: needs } },
            source: { zipSha256: "a" },
          }) as unknown as InstalledPack,
      ),
  } as unknown as PackStorage;
  const deps: MissingModsDeps = {
    store,
    catalog: async () => {
      if (!index) throw new Error("offline");
      return { index, offline: false };
    },
    // The startup load has not finished: the list is made before anything is known to be broken.
    statuses: () => [],
    reload: async () => statuses(),
    install: async (entry) => {
      fetched.push(entry.id);
      if (failing.has(entry.id)) throw new Error("offline");
      packs.set(entry.id, [...(entry.versions[entry.latest]!.requires.packs ?? [])]);
      broken.delete(entry.id);
    },
    appVersion: "1.0.0",
  };
  return { deps, fetched, broken, failing, loads };
}

const nothing = (): void => undefined;
const run = async (step: ModsStep, d: ReturnType<typeof device>): Promise<ModsStep> => {
  d.fetched.length = 0;
  return reinstallMissing(step, nothing, d.deps);
};

describe("the missing-mods step after an import (issue #1424)", () => {
  test("lists what is still missing; nothing left, or a list that does not read, is no step", async () => {
    const d = device(indexOf(entryOf("a")), { here: [] });
    const step = await missingModsStepOf([saved("a"), saved("gone"), saved("here")], d.deps);
    expect(step?.available.map((item) => item.pack.id)).toEqual(["a"]);
    expect(step?.unavailable.map((pack) => pack.id)).toEqual(["gone"]);
    expect(step?.offline).toBeNull();
    expect(await missingModsStepOf([saved("here")], d.deps)).toBeNull();
    expect(await missingModsStepOf("nonsense", d.deps)).toBeNull();
  });

  test("a pack store that never answers (#871): the list is offered all the same, and installing says it failed", async () => {
    vi.useFakeTimers();
    try {
      const d = device(indexOf(entryOf("a")), {});
      const deps = { ...d.deps, store: { list: () => new Promise(() => undefined) } as unknown as PackStorage };
      const listing = missingModsStepOf([saved("a")], deps);
      await vi.advanceTimersByTimeAsync(5000);
      const step = (await listing)!;
      expect(step.available.map((item) => item.pack.id)).toEqual(["a"]);
      const installing = reinstallMissing(step, nothing, deps);
      await vi.advanceTimersByTimeAsync(5000);
      const after = await installing;
      expect(after.running).toBe(false);
      expect(after.outcomes.get("a")).toBe("failed");
      expect(d.fetched).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });

  test("with no catalog every one is listed as not reinstallable", async () => {
    const step = await missingModsStepOf([saved("a")], device(null, {}).deps);
    expect(step).toMatchObject({ available: [], offline: "unreachable" });
  });

  test("a needed pack that is installed but does not load is fetched again, and both load", async () => {
    const d = device(indexOf(entryOf("b"), entryOf("a", ["b"])), { b: [] }, ["b"]);
    const step = (await missingModsStepOf([saved("a")], d.deps))!;
    const done = await run(step, d);
    expect(d.fetched).toEqual(["b", "a"]);
    expect([...done.outcomes]).toEqual([["a", "installed"]]);
    expect(d.loads("b")).toBe(true);
  });

  test("Try again plans from what loads now: the stored pack's broken need is repaired, what loads is kept", async () => {
    const d = device(indexOf(entryOf("b"), entryOf("a", ["b"]), entryOf("c")), { b: [] });
    const step = (await missingModsStepOf([saved("a"), saved("c")], d.deps))!;
    // B breaks under the first run: A is stored and cannot load.
    d.broken.add("b");
    const install = d.deps.install!;
    const first = await reinstallMissing(step, nothing, {
      ...d.deps,
      // This run does not know B is broken (its load had not answered).
      reload: async () => (d.fetched.length === 0 ? null : d.deps.reload(d.deps.store)),
      install,
    });
    expect(d.fetched).toEqual(["a", "c"]);
    expect([...first.outcomes]).toEqual([
      ["a", "failed"],
      ["c", "installed"],
    ]);
    const second = await run(first, d);
    expect(d.fetched).toEqual(["b", "a"]);
    expect(Object.fromEntries(second.outcomes)).toEqual({ a: "installed", c: "installed" });
  });

  test("with the store's mods back, one only the player can add is still owed, and offered again (PR #1447 review)", async () => {
    const list = [saved("a"), { ...saved("own"), fromStore: false }, saved("gone")];
    const d = device(indexOf(entryOf("a")), {});
    const done = await run((await missingModsStepOf(list, d.deps))!, d);
    expect([...done.outcomes]).toEqual([["a", "installed"]]);
    expect(allModsBack(done)).toBe(false);
    // Loaded again before the player answered: the list that was kept.
    const again = (await missingModsStepOf(list, d.deps))!;
    expect(again.available).toEqual([]);
    expect(again.unavailable.map((pack) => pack.id)).toEqual(["own", "gone"]);
    // With no such mod on the list, the last install settles it.
    const other = device(indexOf(entryOf("a")), {});
    const step = (await missingModsStepOf([saved("a")], other.deps))!;
    expect(allModsBack(step)).toBe(false);
    expect(allModsBack(await run(step, other))).toBe(true);
  });

  test("one that stored and does not load is still owed after a reload, and can be tried again (PR #1447 review)", async () => {
    const d = device(indexOf(entryOf("a")), {});
    const step = (await missingModsStepOf([saved("a")], d.deps))!;
    const install = d.deps.install!;
    const first = await reinstallMissing(step, nothing, {
      ...d.deps,
      install: async (...given) => {
        await install(...given);
        d.broken.add("a");
      },
    });
    expect(first.outcomes.get("a")).toBe("failed");
    // Loaded again: the pack is in the store, and broken.
    const again = (await missingModsStepOf([saved("a")], d.deps))!;
    expect(again.available.map((item) => item.pack.id)).toEqual(["a"]);
    const second = await run(again, d);
    expect(d.fetched).toEqual(["a"]);
    expect(second.outcomes.get("a")).toBe("installed");
    expect(await missingModsStepOf([saved("a")], d.deps)).toBeNull();
  });

  test.each([
    ["is not known in time", () => new Promise<null>(() => undefined)],
    ["the loader says nothing of", async () => []],
  ])("one whose load %s stays on the list, and needs no second download if it loads", async (_case, reload) => {
    const d = device(indexOf(entryOf("a")), { a: [] });
    const step = (await missingModsStepOf([saved("a")], { ...d.deps, reload, reloadMs: 10 }))!;
    expect(step.available.map((item) => item.pack.id)).toEqual(["a"]);
    const done = await run(step, d);
    expect(d.fetched).toEqual([]);
    expect(done.outcomes.get("a")).toBe("installed");
  });

  test("one this device had all along is offered too where it does not load: damaged, or short of a pack it needs (PR #1447 review)", async () => {
    const d = device(
      indexOf(entryOf("a"), entryOf("b", ["c"]), entryOf("c"), entryOf("ok")),
      { a: [], b: ["c"], ok: [] },
      ["a"],
    );
    const step = (await missingModsStepOf(["a", "b", "ok"].map(saved), d.deps))!;
    expect(step.available.map((item) => item.pack.id)).toEqual(["a", "b"]);
    const done = await run(step, d);
    expect(d.fetched).toContain("c");
    expect(Object.fromEntries(done.outcomes)).toEqual({ a: "installed", b: "installed" });
    expect(allModsBack(done)).toBe(true);
  });

  test("many installed packs that load slowly are waited for, not called missing", async () => {
    vi.useFakeTimers();
    try {
      const ids = Array.from({ length: 33 }, (_unused, index) => `p${index}`);
      const d = device(indexOf(), Object.fromEntries(ids.map((id) => [id, []])));
      const slow = async () => {
        await new Promise((resolve) => setTimeout(resolve, 40_000));
        return d.deps.reload(d.deps.store);
      };
      const listing = missingModsStepOf(ids.map(saved), { ...d.deps, reload: slow });
      await vi.advanceTimersByTimeAsync(40_000);
      expect(await listing).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  test("a mod only the player can add again leaves the list once it is known to load", async () => {
    const d = device(indexOf(entryOf("a")), { own: [] });
    const own = { ...saved("own"), fromStore: false };
    const step = (await missingModsStepOf([saved("a"), own], { ...d.deps, reload: async () => [] }))!;
    expect(step.unavailable.map((pack) => pack.id)).toEqual(["own"]);
    const done = await run(step, d);
    expect(done.unavailable).toEqual([]);
    expect(allModsBack(done)).toBe(true);
  });

  test("Try again takes the ones not tried yet first, then the one that failed", async () => {
    const d = device(indexOf(entryOf("a"), entryOf("b"), entryOf("c")), {});
    const step = (await missingModsStepOf(["a", "b", "c"].map(saved), d.deps))!;
    const after = await run({ ...step, outcomes: new Map([["a", "failed"]]) }, d);
    expect(d.fetched).toEqual(["b", "c", "a"]);
    expect([...after.outcomes.values()]).toEqual(["installed", "installed", "installed"]);
  });

  test("a load of the packs that never answers does not hold the step: what it can't vouch for failed (PR #1447 review)", async () => {
    const d = device(indexOf(entryOf("a")), {});
    const step = (await missingModsStepOf([saved("a")], d.deps))!;
    const done = await reinstallMissing(step, nothing, {
      ...d.deps,
      reload: () => new Promise(() => undefined),
      reloadMs: 10,
    });
    expect(d.fetched).toEqual(["a"]);
    expect(done).toMatchObject({ running: false });
    expect([...done.outcomes]).toEqual([["a", "failed"]]);
  });

  test("Try again keeps a needed pack that stored and loads", async () => {
    const d = device(indexOf(entryOf("b"), entryOf("a", ["b"])), {});
    d.failing.add("a");
    const first = await run((await missingModsStepOf([saved("a")], d.deps))!, d);
    expect(d.fetched).toEqual(["b", "a"]);
    expect(first.outcomes.get("a")).toBe("failed");
    d.failing.clear();
    const second = await run(first, d);
    expect(d.fetched).toEqual(["a"]);
    expect(second.outcomes.get("a")).toBe("installed");
  });

  test("a run fetches no copy of the player's own mod for a box set that includes it (PR #1447 review)", async () => {
    const box = entryOf("box");
    const latest = box.versions[box.latest]!;
    const boxed = { ...box, versions: { [box.latest]: { ...latest, includes: { packs: ["own"] } } } } as PackIndexEntry;
    const d = device(indexOf(entryOf("own"), boxed), {});
    const step = (await missingModsStepOf([saved("box"), { ...saved("own"), fromStore: false }], d.deps))!;
    const done = await run(step, d);
    expect(d.fetched).toEqual(["box"]);
    expect([...done.outcomes]).toEqual([["box", "installed"]]);
    expect(done.unavailable.map((pack) => pack.id)).toEqual(["own"]);
  });

  test("a broken need the catalog does not have moves the mod to the ones it cannot reinstall", async () => {
    const d = device(indexOf(entryOf("a", ["b"])), { b: [] }, ["b"]);
    const step = (await missingModsStepOf([saved("a")], d.deps))!;
    expect(step.available).toHaveLength(1);
    const done = await run(step, d);
    expect(d.fetched).toEqual([]);
    expect(done.available).toEqual([]);
    expect(done.unavailable.map((pack) => pack.id)).toEqual(["a"]);
  });
});
