import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PackIndex, PackIndexEntry } from "@mc/content";
import { ModStoreController } from "./store-controller.js";

// Install all and Install selected (issue #1274): which packs a run takes, what a pick does, and how a run ends.
const mocks = vi.hoisted(() => ({
  installed: [] as { id: string; version: string }[],
  order: [] as string[],
  fail: new Set<string>(),
  afterInstall: null as null | (() => void),
  noticeSeen: true,
}));
vi.mock("../../packs/catalog.js", () => ({ loadCatalog: vi.fn() }));
vi.mock("../../packs/pack-updates.js", () => ({ notePackUpdates: vi.fn() }));
vi.mock("../../progression/progression.js", () => ({ refreshUnlocks: vi.fn(async () => false) }));
vi.mock("../../platform/mod-notice-seen.js", () => ({ modNoticeSeen: () => mocks.noticeSeen }));
vi.mock("../../packs/install-pack.js", () => ({
  installPack: vi.fn(async (entry: PackIndexEntry, _deps: unknown, version: string) => {
    mocks.order.push(entry.id);
    mocks.afterInstall?.();
    if (mocks.fail.has(entry.id)) throw new Error("boom");
    mocks.installed.push({ id: entry.id, version });
  }),
}));
vi.mock("../../packs/active-packs.js", () => ({
  activePackStatuses: () =>
    mocks.installed.map((one) => ({ id: one.id, version: one.version, name: one.id, loaded: true })),
  refreshActivePacks: vi.fn(async () => []),
  reloadActivePacks: vi.fn(async () =>
    mocks.installed.map((one) => ({ id: one.id, version: one.version, name: one.id, loaded: true })),
  ),
  sharedPackStore: () => ({
    list: async () => mocks.installed.map((one) => ({ ...one, manifest: {}, installedAt: "", withdrawn: false })),
  }),
}));

const entry = (id: string, kind: "hero" | "campaign" = "hero", includes?: string[]): PackIndexEntry => ({
  id,
  kind,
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
      zipBytes: 1000,
      zipSha256: "0".repeat(64),
      requires: { app: ">=0.0.1", packs: [] },
      ...(includes ? { includes: { packs: includes } } : {}),
    },
  },
});

const index: PackIndex = {
  schema: 2,
  generated: "now",
  packs: [entry("box", "campaign", ["hero-b"]), entry("hero-a"), entry("hero-b"), entry("hero-c")],
};

function controller(): ModStoreController {
  const ctl = new ModStoreController();
  ctl.index = index;
  ctl.status = "ready";
  return ctl;
}

const idle = (ctl: ModStoreController) => vi.waitFor(() => expect(ctl.busy()).toBe(false));

beforeEach(() => {
  mocks.installed = [];
  mocks.order = [];
  mocks.fail = new Set();
  mocks.afterInstall = null;
  mocks.noticeSeen = true;
});

describe("ModStoreController: Install all", () => {
  it("installs only the packs the grid shows (its tab and search), not the rest of the store", async () => {
    const ctl = controller();
    ctl.tab = "heroes";
    expect(ctl.shownInstallable().map((one) => one.id)).toEqual(["hero-a", "hero-b", "hero-c"]);
    ctl.setFilter({ ...ctl.filter, text: "hero-c" });
    expect(ctl.shownInstallable().map((one) => one.id)).toEqual(["hero-c"]);
    await ctl.installAll();
    expect(mocks.order).toEqual(["hero-c"]);
    expect(ctl.installResult).toMatchObject({ updated: 1, stopped: false });
    expect(ctl.installRun).toBeNull();
  });

  it("goes one after another and skips a pack a box set brought earlier in the run", async () => {
    const ctl = controller();
    await ctl.installAll();
    // The box (listed first) brings hero-b; hero-b is not fetched again nor counted.
    expect(mocks.order.filter((id) => id === "hero-b")).toHaveLength(1);
    expect([...mocks.order].sort()).toEqual(["box", "hero-a", "hero-b", "hero-c"]);
    expect(ctl.installResult?.failed).toEqual([]);
    expect(ctl.storeBar()?.bulk ?? []).toEqual([]);
  });

  it("goes on past a pack that fails, marks it and keeps why for its page", async () => {
    mocks.fail.add("hero-b");
    const ctl = controller();
    ctl.tab = "heroes";
    await ctl.installAll();
    expect(mocks.order).toEqual(["hero-a", "hero-b", "hero-c"]);
    expect(ctl.installResult).toMatchObject({ updated: 2 });
    expect([...ctl.failedIds()]).toEqual(["hero-b"]);
    expect(ctl.installStateFor("hero-b")?.error).toBeTruthy();
    const bar = ctl.storeBar();
    expect(bar?.text).toContain("Installed 2 packs.");
    expect(bar?.text).toContain("1 pack could not be installed");
    // It is still installable, so Install all is offered again for it.
    expect(bar?.bulk?.map((one) => one.id)).toEqual(["install-all", "select"]);
  });

  it("Stop ends the run after the pack going", async () => {
    const ctl = controller();
    ctl.tab = "heroes";
    mocks.afterInstall = () => ctl.stopRun();
    await ctl.installAll();
    expect(mocks.order).toEqual(["hero-a"]);
    expect(ctl.installResult).toMatchObject({ updated: 1, stopped: true });
    expect(ctl.storeBar()?.text).toContain("Stopped. The rest can still be installed.");
  });

  it("holds the other bulk buttons while a run is going, and starts nothing twice", async () => {
    const ctl = controller();
    ctl.tab = "heroes";
    let seen: ReturnType<ModStoreController["storeBar"]> = null;
    mocks.afterInstall = () => {
      seen ??= ctl.storeBar();
      ctl.startSelecting();
    };
    const first = ctl.installAll();
    void ctl.installAll();
    await first;
    expect(seen).toMatchObject({ text: expect.stringContaining("Installing 1 of 3: Pack hero-a") });
    expect(ctl.selecting).toBe(false);
    expect(mocks.order).toEqual(["hero-a", "hero-b", "hero-c"]);
  });

  it("waits for the first-run heads-up about mods, then carries on", async () => {
    mocks.noticeSeen = false;
    const ctl = controller();
    ctl.tab = "heroes";
    let carryOn: (() => void) | undefined;
    ctl.attach({
      draw: () => undefined,
      drawSoon: () => undefined,
      showNotice: (onClose) => (carryOn = onClose),
      focusKey: () => undefined,
      hasFocus: () => false,
      leave: () => undefined,
    });
    await ctl.installAll();
    expect(mocks.order).toEqual([]);
    mocks.noticeSeen = true;
    carryOn?.();
    await vi.waitFor(() => expect(mocks.order).toEqual(["hero-a", "hero-b", "hero-c"]));
  });
});

describe("ModStoreController: Select", () => {
  it("toggles packs that can be installed, keeps the picks across tabs and searches, and installs them", async () => {
    const ctl = controller();
    ctl.tab = "heroes";
    ctl.startSelecting();
    ctl.toggleSelect("hero-a");
    ctl.toggleSelect("hero-c");
    ctl.toggleSelect("hero-c");
    ctl.toggleSelect("not-a-pack");
    ctl.select("scenarios");
    ctl.setFilter({ ...ctl.filter, text: "box" });
    expect([...ctl.pickedIds()]).toEqual(["hero-a"]);
    expect(ctl.storeBar()?.text).toContain("1 pack selected (1000 B)");
    await ctl.installSelected();
    expect(mocks.order).toEqual(["hero-a"]);
    expect(ctl.selecting).toBe(false);
    expect(ctl.pickedIds().size).toBe(0);
  });

  it("Select all takes every installable pack shown; Select none clears them; the bar follows", () => {
    const ctl = controller();
    ctl.tab = "heroes";
    ctl.startSelecting();
    expect(ctl.storeBar()?.bulk?.map((one) => [one.id, one.enabled])).toEqual([
      ["install-selected", false],
      ["select-all", true],
      ["select-cancel", true],
    ]);
    ctl.selectAllShown();
    expect([...ctl.pickedIds()]).toEqual(["hero-a", "hero-b", "hero-c"]);
    expect(ctl.storeBar()?.bulk?.map((one) => [one.id, one.enabled])).toEqual([
      ["install-selected", true],
      ["select-none", true],
      ["select-cancel", true],
    ]);
    ctl.selectNone();
    expect(ctl.pickedIds().size).toBe(0);
  });

  it("Back leaves Select mode before it leaves the store, and Cancel drops the picks", () => {
    const left = vi.fn();
    const ctl = controller();
    ctl.attach({
      draw: () => undefined,
      drawSoon: () => undefined,
      showNotice: () => undefined,
      focusKey: () => undefined,
      hasFocus: () => false,
      leave: left,
    });
    ctl.startSelecting();
    ctl.toggleSelect("hero-a");
    ctl.back();
    expect(ctl.selecting).toBe(false);
    expect(ctl.pickedIds().size).toBe(0);
    expect(left).not.toHaveBeenCalled();
    ctl.back();
    expect(left).toHaveBeenCalledTimes(1);
  });

  it("is not entered, and toggles nothing, while a run is going or out of Select mode", async () => {
    const ctl = controller();
    ctl.toggleSelect("hero-a");
    expect(ctl.pickedIds().size).toBe(0);
    ctl.tab = "heroes";
    const run = ctl.installAll();
    ctl.startSelecting();
    expect(ctl.selecting).toBe(false);
    await run;
    await idle(ctl);
  });
});

describe("ModStoreController: Select, hidden picks, focus and sizes", () => {
  const hooks = (focusKey = vi.fn(), hasFocus = true) => ({
    draw: () => undefined,
    drawSoon: () => undefined,
    showNotice: () => undefined,
    focusKey,
    hasFocus: () => hasFocus,
    leave: () => undefined,
  });

  it("Select none clears only the packs shown; a pick another tab hides stays", () => {
    const ctl = controller();
    ctl.startSelecting();
    ctl.tab = "heroes";
    ctl.toggleSelect("hero-a");
    ctl.tab = "scenarios";
    ctl.selectAllShown();
    expect([...ctl.pickedIds()].sort()).toEqual(["box", "hero-a"]);
    ctl.selectNone();
    expect([...ctl.pickedIds()]).toEqual(["hero-a"]);
  });

  it("Back (B or Escape) out of Select mode puts a pad player on Select, and a mouse player nowhere", () => {
    const focusKey = vi.fn();
    const ctl = controller();
    ctl.attach(hooks(focusKey));
    ctl.startSelecting();
    ctl.back();
    expect(focusKey).toHaveBeenCalledWith("bulk-select");
    focusKey.mockClear();
    ctl.attach(hooks(focusKey, false));
    ctl.startSelecting();
    ctl.back();
    expect(focusKey).not.toHaveBeenCalled();
  });

  it("words the download as the plans' sum: a box set's contents count, a pack in two plans once", () => {
    const ctl = controller();
    ctl.tab = "scenarios";
    // The box (1000) and the hero pack it includes (1000).
    expect(ctl.storeBar()?.text).toBe("1 pack shown is not installed (2 KB to download).");
    ctl.tab = "all";
    ctl.startSelecting();
    ctl.toggleSelect("box");
    ctl.toggleSelect("hero-b");
    // hero-b is in the box's plan already: 2000 bytes, not 3000.
    expect(ctl.storeBar()?.text).toBe("2 packs selected (2 KB).");
  });
});
