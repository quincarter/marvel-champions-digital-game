import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PackIndex, PackIndexEntry } from "@mc/content";
import type { ActivePackStatus } from "../../packs/active-packs.js";
import { ModStoreController } from "./store-controller.js";
import { actionsOf } from "../../view/mod-store-model.js";

// A box set's install run: the packs it needs and includes go in one after another, on the box's own page.
const mocks = vi.hoisted(() => ({
  installed: [] as { id: string; version: string }[],
  order: [] as string[],
  fail: new Set<string>(),
  versions: [] as string[],
  /** Packs the loader skips after the run, with why. */
  unloaded: new Map<string, string>(),
  /** Runs after each install (a catalog refresh landing mid-run). */
  afterInstall: null as null | (() => void),
  /** Packs the loader leaves out of its report. */
  unreported: new Set<string>(),
  /** Holds the loader's answer until released. */
  hold: null as null | Promise<void>,
  /** What the loader last reported (set by each refresh). */
  staleVersion: null as string | null,
  reloadFails: false,
  /** How the installed packs loaded before the run, in place of what `installed` and `unloaded` say. */
  statuses: null as null | ActivePackStatus[],
}));
// A bulk run's downloads ahead (issue #1363) never reach the network here: each prefetch is answered "not found", so
// the (mocked) install fetches as usual.
vi.mock("../../packs/pack-fetch.js", () => ({
  packFetchFor: () => async (url: string) => {
    prefetched.push(url);
    return new Response(null, { status: 404 });
  },
}));
const prefetched = vi.hoisted(() => [] as string[]);
vi.mock("../../packs/catalog.js", () => ({ loadCatalog: vi.fn() }));
vi.mock("../../packs/pack-updates.js", () => ({ notePackUpdates: vi.fn() }));
vi.mock("../../progression/progression.js", () => ({ refreshUnlocks: vi.fn(async () => false) }));
vi.mock("../../platform/mod-notice-seen.js", () => ({ modNoticeSeen: () => true }));
vi.mock("../../packs/install-pack.js", () => ({
  installPack: vi.fn(async (entry: PackIndexEntry, _deps: unknown, version: string) => {
    mocks.order.push(entry.id);
    mocks.versions.push(`${entry.id}@${version}`);
    mocks.afterInstall?.();
    if (mocks.fail.has(entry.id)) throw new Error("boom");
    mocks.installed.push({ id: entry.id, version });
  }),
}));
vi.mock("../../packs/active-packs.js", () => ({
  activePackStatuses: () =>
    mocks.statuses ??
    mocks.installed.map((one) => ({
      id: one.id,
      version: one.version,
      name: one.id,
      loaded: !mocks.unloaded.has(one.id),
    })),
  refreshActivePacks: vi.fn(async () => []),
  reloadActivePacks: vi.fn(async () => {
    if (mocks.hold) await mocks.hold;
    if (mocks.reloadFails) return null;
    return mocks.installed
      .filter((one) => !mocks.unreported.has(one.id))
      .map((one) => ({
        id: one.id,
        version: mocks.staleVersion ?? one.version,
        name: `Pack ${one.id}`,
        loaded: !mocks.unloaded.has(one.id),
        ...(mocks.unloaded.has(one.id) ? { reason: mocks.unloaded.get(one.id) } : {}),
      }));
  }),
  sharedPackStore: () => ({
    remove: async () => {
      throw new Error("the disk said no");
    },
    list: async () => mocks.installed.map((one) => ({ ...one, manifest: {}, installedAt: "", withdrawn: false })),
  }),
}));

const entry = (id: string, requires: string[] = [], includes?: string[]): PackIndexEntry => ({
  id,
  kind: includes ? "campaign" : "hero",
  name: `Pack ${id}`,
  creator: "Someone",
  summary: "",
  tags: [],
  approved: "2026-12-01",
  latest: "1.0.0",
  withdrawn: false,
  versions: {
    "1.0.0": {
      manifest: "m",
      base: "b/",
      zip: "z",
      zipBytes: 10,
      zipSha256: "0".repeat(64),
      requires: { app: ">=0.0.1", packs: requires },
      ...(includes ? { includes: { packs: includes } } : {}),
    },
  },
});

const index: PackIndex = {
  schema: 2,
  generated: "now",
  packs: [entry("box", ["scen"], ["hero-a", "hero-b"]), entry("scen"), entry("hero-a"), entry("hero-b")],
};

function controller(): ModStoreController {
  const ctl = new ModStoreController();
  ctl.index = index;
  return ctl;
}

const press = async (ctl: ModStoreController, id: string): Promise<void> => {
  const tile = ctl.tilesOf("all").find((one) => one.id === id)!;
  const install = { id: "install" as const, label: "Install", kind: "primary" as const, enabled: true };
  ctl.act(tile, install);
  await vi.waitFor(() => expect(ctl.busy()).toBe(false));
};

beforeEach(() => {
  mocks.installed = [];
  mocks.order = [];
  mocks.fail = new Set();
  mocks.versions = [];
  mocks.unloaded = new Map();
  mocks.afterInstall = null;
  mocks.unreported = new Set();
  mocks.hold = null;
  mocks.statuses = null;
  mocks.staleVersion = null;
  mocks.reloadFails = false;
});

describe("ModStoreController: box set installs", () => {
  it("labels the box and installs everything, needed packs first, the box last", async () => {
    const ctl = controller();
    const tile = ctl.tilesOf("all").find((one) => one.id === "box")!;
    expect(tile.kindLabel).toBe("Box set");
    expect(tile.extraInstalls).toBe(3);
    await press(ctl, "box");
    expect(mocks.order).toEqual(["scen", "hero-a", "hero-b", "box"]);
    expect(ctl.installStateFor("box")).toBeNull();
  });

  it("keeps going past an included pack that fails and names it on the box's page", async () => {
    mocks.fail.add("hero-a");
    const ctl = controller();
    await press(ctl, "box");
    expect(mocks.order).toEqual(["scen", "hero-a", "hero-b", "box"]);
    expect(ctl.installStateFor("box")?.error).toBe(
      "Installed, but 1 pack of the set did not install or load: Pack hero-a (could not be installed).",
    );
  });

  it("stops before the box when a pack it needs fails", async () => {
    mocks.fail.add("scen");
    const ctl = controller();
    await press(ctl, "box");
    expect(mocks.order).toEqual(["scen"]);
    expect(ctl.installStateFor("box")?.error).toMatch(/^Could not install Pack scen, which this pack needs\./);
  });

  it("an install of a pack whose removal failed shows its progress, not the removal's failure", async () => {
    const ctl = controller();
    const tile = ctl.tilesOf("all").find((one) => one.id === "hero-a")!;
    ctl.act(tile, { id: "confirm-remove", label: "Remove", kind: "primary", enabled: true });
    await vi.waitFor(() => expect(ctl.busy()).toBe(false));
    expect(ctl.removeErrorFor("hero-a")).not.toBeNull();
    let during: string | null = "not installed";
    mocks.afterInstall = () => (during = ctl.removeErrorFor("hero-a"));
    await press(ctl, "hero-a");
    expect(during).toBeNull();
  });

  it("clears the failure once a retry's check passes", async () => {
    const ctl = controller();
    mocks.reloadFails = true;
    await press(ctl, "hero-a");
    expect(ctl.installStateFor("hero-a")?.error).toBeTruthy();
    mocks.reloadFails = false;
    await press(ctl, "hero-a");
    expect(ctl.installStateFor("hero-a")?.error ?? null).toBeNull();
  });

  it("keeps offering a pack whose check failed until a check vouches for it, past an unrelated install", async () => {
    const ctl = new ModStoreController();
    ctl.index = { ...index, packs: [...index.packs, entry("solo")] };
    mocks.reloadFails = true;
    await press(ctl, "hero-a");
    mocks.reloadFails = false;
    mocks.unreported.add("hero-a");
    await press(ctl, "solo");
    const tile = ctl.tilesOf("all").find((one) => one.id === "hero-a")!;
    const install = actionsOf({ tile, busy: ctl.busy(), confirmingRemove: false }).find((one) => one.id === "install");
    expect(install?.label).toBe("Install again");
  });

  it("installs a pack the pressed box includes itself when a nested box that also brings it fails", async () => {
    const ctl = new ModStoreController();
    ctl.index = {
      schema: 2,
      generated: "now",
      packs: [entry("big", [], ["small", "hero"]), entry("small", [], ["hero"]), entry("hero")],
    };
    mocks.fail.add("small");
    await press(ctl, "big");
    expect(mocks.order).toContain("hero");
  });

  it("installs a pack a sibling box includes when the box that first planned it as a prerequisite fails", async () => {
    const ctl = new ModStoreController();
    ctl.index = {
      schema: 2,
      generated: "now",
      packs: [
        entry("root", [], ["x", "y"]),
        entry("x", [], ["a"]),
        entry("y", [], ["b"]),
        entry("a", ["b"]),
        entry("b"),
      ],
    };
    mocks.fail.add("x");
    await press(ctl, "root");
    expect(mocks.order).toContain("b");
    expect(mocks.order).not.toContain("a");
  });

  it("installs a pack two nested boxes bring when only one of them fails", async () => {
    const ctl = new ModStoreController();
    ctl.index = {
      schema: 2,
      generated: "now",
      packs: [
        entry("big", [], ["left", "right"]),
        entry("left", [], ["shared"]),
        entry("right", [], ["shared"]),
        entry("shared"),
      ],
    };
    mocks.fail.add("left");
    await press(ctl, "big");
    expect(mocks.order).toContain("shared");
  });

  it("does not install what a nested box brings when that box fails to install", async () => {
    const ctl = new ModStoreController();
    ctl.index = {
      schema: 2,
      generated: "now",
      packs: [entry("big", [], ["small"]), entry("small", [], ["inner"]), entry("inner")],
    };
    mocks.fail.add("small");
    await press(ctl, "big");
    expect(mocks.order).not.toContain("inner");
    expect(mocks.order).toContain("big");
  });

  it("names the packs it installed when the box itself then fails, not that nothing was installed", async () => {
    mocks.fail.add("box");
    const ctl = controller();
    await press(ctl, "box");
    const error = ctl.installStateFor("box")?.error ?? "";
    expect(error).not.toMatch(/Nothing was/);
    expect(error).toMatch(/Installed before it: Pack scen, Pack hero-a, Pack hero-b\.$/);
  });

  it("installs nothing when the only pack a pack needs is not in the store", async () => {
    const ctl = controller();
    ctl.index = { ...index, packs: [entry("doom", ["cards"])] };
    await press(ctl, "doom");
    expect(mocks.order).toEqual([]);
    expect(ctl.installStateFor("doom")?.error).toMatch(/^This pack needs cards \(not in the store\)/);
  });

  it("names an included pack the store does not list once the rest is in", async () => {
    const ctl = controller();
    ctl.index = { ...index, packs: [entry("box", [], ["hero-a", "gone"]), entry("hero-a")] };
    await press(ctl, "box");
    expect(mocks.order).toEqual(["hero-a", "box"]);
    expect(ctl.installStateFor("box")?.error).toBe("Not installed with the set: gone (not in the store).");
  });

  it("Update all brings along a pack a new version needs", async () => {
    mocks.installed = [{ id: "box", version: "0.9.0" }];
    const ctl = controller();
    ctl.index = { ...index, packs: [entry("box", ["scen"]), entry("scen")] };
    ctl.installed = new Map(
      mocks.installed.map((one) => [one.id, { ...one, manifest: {}, installedAt: "", withdrawn: false } as never]),
    );
    await ctl.updateAll();
    expect(mocks.order).toEqual(["scen", "box"]);
  });

  it("does not try an included pack whose own prerequisite failed, and keeps the rest", async () => {
    mocks.fail.add("hero-a");
    const ctl = controller();
    ctl.index = {
      ...index,
      packs: [
        entry("box", [], ["hero-a", "hero-b", "hero-c"]),
        entry("hero-a"),
        entry("hero-b", ["hero-a"]),
        entry("hero-c"),
      ],
    };
    await press(ctl, "box");
    expect(mocks.order).toEqual(["hero-a", "hero-c", "box"]);
    expect(ctl.installStateFor("box")?.error).toBe(
      "Installed, but 2 packs of the set did not install or load: Pack hero-a (could not be installed), Pack hero-b (needs Pack hero-a).",
    );
  });

  it("reports a pack that is stored but did not load", async () => {
    mocks.unloaded.set("hero-b", "its card data did not validate");
    const ctl = controller();
    await press(ctl, "box");
    expect(ctl.installStateFor("box")?.error).toBe(
      "Installed, but 1 pack of the set did not install or load: Pack hero-b (its card data did not validate).",
    );
  });

  it("fails the install when the pressed pack itself did not load", async () => {
    mocks.unloaded.set("box", "needs a pack that is not installed");
    const ctl = controller();
    await press(ctl, "box");
    expect(ctl.installStateFor("box")?.error).toBe(
      "Installed, but this pack did not load: needs a pack that is not installed.",
    );
  });

  it("installs the versions it planned even when the catalog changes mid-run", async () => {
    const ctl = controller();
    const bumped = (one: PackIndexEntry): PackIndexEntry => ({
      ...one,
      latest: "2.0.0",
      versions: { "2.0.0": one.versions["1.0.0"]! },
    });
    mocks.afterInstall = () => {
      ctl.index = { ...index, packs: index.packs.map(bumped) };
    };
    await press(ctl, "box");
    expect(mocks.versions).toEqual(["scen@1.0.0", "hero-a@1.0.0", "hero-b@1.0.0", "box@1.0.0"]);
  });

  it("offers the missing packs of an installed box, and installs only those", async () => {
    mocks.fail.add("hero-b");
    const ctl = controller();
    await press(ctl, "box");
    mocks.fail.clear();
    mocks.order = [];
    const tile = ctl.tilesOf("all").find((one) => one.id === "box")!;
    expect(tile.state).toBe("installed");
    const actions = actionsOf({ tile, busy: ctl.busy(), confirmingRemove: false });
    const install = actions.find((one) => one.id === "install")!;
    expect(install.label).toBe("Install the missing pack");
    ctl.act(tile, install);
    await vi.waitFor(() => expect(ctl.busy()).toBe(false));
    expect(mocks.order).toEqual(["hero-b"]);
    expect(ctl.installStateFor("box")).toBeNull();
  });

  it("checks that an included pack installed before still loads", async () => {
    mocks.installed = [{ id: "hero-a", version: "1.0.0" }];
    mocks.unloaded.set("hero-a", "needs a pack that is not installed");
    const ctl = controller();
    ctl.installed = new Map(
      mocks.installed.map((one) => [one.id, { ...one, manifest: {}, installedAt: "", withdrawn: false } as never]),
    );
    await press(ctl, "box");
    // Reported as not loading, it is fetched again; still not loading, the page names it.
    expect(mocks.order).toEqual(["scen", "hero-a", "hero-b", "box"]);
    expect(ctl.installStateFor("box")?.error).toBe(
      "Installed, but 1 pack of the set did not install or load: Pack hero-a (needs a pack that is not installed).",
    );
  });

  it("does not count a pack the loader did not report on as loaded", async () => {
    mocks.unreported.add("scen");
    const ctl = controller();
    await press(ctl, "box");
    expect(ctl.installStateFor("box")?.error).toBe("Installed, but Pack scen did not load: did not load.");
  });

  it("stays busy until the packs are checked, so nothing else starts in between", async () => {
    let release = () => {};
    mocks.hold = new Promise<void>((done) => (release = done));
    const ctl = controller();
    const tile = ctl.tilesOf("all").find((one) => one.id === "box")!;
    ctl.act(tile, { id: "install", label: "Install", kind: "primary", enabled: true });
    await vi.waitFor(() => expect(mocks.order).toEqual(["scen", "hero-a", "hero-b", "box"]));
    expect(ctl.busy()).toBe(true);
    release();
    await vi.waitFor(() => expect(ctl.busy()).toBe(false));
  });

  it("installs the pressed pack again when its earlier run failed the load check", async () => {
    mocks.unloaded.set("box", "a card id clashes with another pack");
    const ctl = controller();
    await press(ctl, "box");
    expect(ctl.installStateFor("box")?.error).toMatch(/^Installed, but this pack did not load/);
    // The fixed pack loads once it is fetched again.
    mocks.afterInstall = () => mocks.unloaded.clear();
    mocks.order = [];
    await press(ctl, "box");
    expect(mocks.order).toEqual(["box"]);
    expect(ctl.installStateFor("box")).toBeNull();
  });

  it("Update all counts a box that left part of its set out as failed, with why", async () => {
    mocks.installed = [{ id: "box", version: "0.9.0" }];
    const ctl = controller();
    ctl.index = { ...index, packs: [entry("box", [], ["hero-a", "gone"]), entry("hero-a")] };
    ctl.installed = new Map(
      mocks.installed.map((one) => [one.id, { ...one, manifest: {}, installedAt: "", withdrawn: false } as never]),
    );
    await ctl.updateAll();
    expect(mocks.order).toEqual(["hero-a", "box"]);
    expect(ctl.updateResult?.updated).toBe(0);
    expect(ctl.updateResult?.failed).toHaveLength(1);
    expect(JSON.stringify(ctl.updateResult?.failed)).toContain("Not installed with the set: gone (not in the store).");
  });

  it("keeps a box whose update landed but whose included pack failed marked as failed, with why", async () => {
    mocks.installed = [{ id: "box", version: "0.9.0" }];
    mocks.fail.add("hero-a");
    const ctl = controller();
    ctl.index = { ...index, packs: [entry("box", [], ["hero-a"]), entry("hero-a")] };
    ctl.installed = new Map(
      mocks.installed.map((one) => [one.id, { ...one, manifest: {}, installedAt: "", withdrawn: false } as never]),
    );
    await ctl.updateAll();
    expect(ctl.failedIds().has("box")).toBe(true);
    expect(ctl.installStateFor("box")?.error).toMatch(/Pack hero-a/);
  });

  it("does not install a pack whose prerequisite failed behind an installed pack in between", async () => {
    mocks.installed = [{ id: "b", version: "1.0.0" }];
    mocks.fail.add("c");
    const ctl = controller();
    ctl.index = { ...index, packs: [entry("box", [], ["a"]), entry("a", ["b"]), entry("b", ["c"]), entry("c")] };
    ctl.installed = new Map([
      [
        "b",
        {
          id: "b",
          version: "1.0.0",
          manifest: { requires: { packs: ["c"] } },
          installedAt: "",
          withdrawn: false,
        } as never,
      ],
    ]);
    await press(ctl, "box");
    expect(mocks.order).toEqual(["c", "box"]);
    expect(ctl.installStateFor("box")?.error).toContain("Pack a (needs Pack c)");
  });

  it("repairs an included pack that failed its load check from the box's own button", async () => {
    mocks.unloaded.set("hero-a", "its card data did not validate");
    const ctl = controller();
    await press(ctl, "box");
    expect(ctl.installStateFor("box")?.error).toContain("Pack hero-a (its card data did not validate)");
    // The fixed pack loads once it is fetched again.
    mocks.afterInstall = () => mocks.unloaded.clear();
    mocks.order = [];
    const tile = ctl.tilesOf("all").find((one) => one.id === "box")!;
    const install = actionsOf({ tile, busy: ctl.busy(), confirmingRemove: false }).find((one) => one.id === "install")!;
    expect(install.label).toBe("Install the missing pack");
    ctl.act(tile, install);
    await vi.waitFor(() => expect(ctl.busy()).toBe(false));
    expect(mocks.order).toEqual(["hero-a"]);
    expect(ctl.installStateFor("box")).toBeNull();
  });

  it("offers Install again on a pack that does not load", async () => {
    mocks.unloaded.set("hero-a", "a card id clashes");
    const ctl = controller();
    await press(ctl, "hero-a");
    const tile = ctl.tilesOf("all").find((one) => one.id === "hero-a")!;
    const install = actionsOf({ tile, busy: ctl.busy(), confirmingRemove: false }).find((one) => one.id === "install");
    expect(install?.label).toBe("Install again");
  });

  it("starts no install while a removal is running", async () => {
    let release = () => {};
    const ctl = controller();
    const store = ctl.store as unknown as { remove: (id: string) => Promise<void> };
    store.remove = () => new Promise<void>((done) => (release = done));
    mocks.installed = [{ id: "hero-a", version: "1.0.0" }];
    const tile = ctl.tilesOf("all").find((one) => one.id === "hero-a")!;
    ctl.act(tile, { id: "confirm-remove", label: "Remove for good", kind: "primary", enabled: true });
    const hero = ctl.tilesOf("all").find((one) => one.id === "hero-b")!;
    ctl.act(hero, { id: "install", label: "Install", kind: "primary", enabled: true });
    await Promise.resolve();
    expect(mocks.order).toEqual([]);
    release();
    await vi.waitFor(() => expect(ctl.busy()).toBe(false));
  });

  it("keeps an installed pack that only waits on a pack it needs, and fetches what it needs", async () => {
    mocks.installed = [{ id: "a", version: "1.0.0" }];
    mocks.statuses = [
      { id: "a", version: "1.0.0", name: "a", loaded: false, reason: "Waiting for b", waitsFor: "pack" },
    ];
    const ctl = controller();
    ctl.index = { ...index, packs: [entry("box", [], ["a"]), entry("a", ["b"]), entry("b")] };
    ctl.installed = new Map([
      [
        "a",
        {
          id: "a",
          version: "1.0.0",
          manifest: { requires: { packs: ["b"] } },
          installedAt: "",
          withdrawn: false,
        } as never,
      ],
    ]);
    await press(ctl, "box");
    expect(mocks.order).toEqual(["b", "box"]);
  });

  it("does not count a reinstall at the same version as loaded when the load check itself failed", async () => {
    mocks.reloadFails = true;
    const ctl = controller();
    await press(ctl, "box");
    expect(ctl.installStateFor("box")?.error).toBeTruthy();
    // Every pack went in, but none was checked: the box offers to install them again rather than nothing.
    const tile = ctl.tilesOf("all").find((one) => one.id === "box")!;
    const install = actionsOf({ tile, busy: ctl.busy(), confirmingRemove: false }).find((one) => one.id === "install");
    expect(install?.label).toBe("Install the 3 missing packs");
  });

  it("does not take an old status, at another version, as this run's load check", async () => {
    const ctl = controller();
    // A loader that failed answers with what it last knew: hero-a at the version before.
    mocks.staleVersion = "0.9.0";
    await press(ctl, "hero-a");
    expect(ctl.installStateFor("hero-a")?.error).toBe("Installed, but this pack did not load: did not load.");
  });
});
