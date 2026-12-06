import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PackIndex, PackIndexEntry } from "@mc/content";
import { ModStoreController } from "./store-controller.js";

// A box set's install run: the packs it needs and includes go in one after another, on the box's own page.
const mocks = vi.hoisted(() => ({
  installed: [] as { id: string; version: string }[],
  order: [] as string[],
  fail: new Set<string>(),
}));
vi.mock("../../packs/catalog.js", () => ({ loadCatalog: vi.fn() }));
vi.mock("../../packs/pack-updates.js", () => ({ notePackUpdates: vi.fn() }));
vi.mock("../../progression/progression.js", () => ({ refreshUnlocks: vi.fn(async () => false) }));
vi.mock("../../platform/mod-notice-seen.js", () => ({ modNoticeSeen: () => true }));
vi.mock("../../packs/install-pack.js", () => ({
  installPack: vi.fn(async (entry: PackIndexEntry) => {
    mocks.order.push(entry.id);
    if (mocks.fail.has(entry.id)) throw new Error("boom");
    mocks.installed.push({ id: entry.id, version: entry.latest });
  }),
}));
vi.mock("../../packs/active-packs.js", () => ({
  refreshActivePacks: vi.fn(async () => undefined),
  sharedPackStore: () => ({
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
      "Installed, but 1 pack of the set did not install: Pack hero-a. Install it from its own page.",
    );
  });

  it("stops before the box when a pack it needs fails", async () => {
    mocks.fail.add("scen");
    const ctl = controller();
    await press(ctl, "box");
    expect(mocks.order).toEqual(["scen"]);
    expect(ctl.installStateFor("box")?.error).toMatch(/^Could not install Pack scen, which this pack needs\./);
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
});
