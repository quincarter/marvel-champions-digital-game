import { beforeEach, describe, expect, it, vi } from "vitest";
import { ModStoreController } from "./store-controller.js";

// The catalog, the pack store and the install worker reach the network, IndexedDB and workers; nothing here uses them.
const mocks = vi.hoisted(() => ({ loadCatalog: vi.fn(), notePackUpdates: vi.fn() }));
vi.mock("../../packs/catalog.js", () => ({ loadCatalog: mocks.loadCatalog }));
vi.mock("../../packs/pack-updates.js", () => ({ notePackUpdates: mocks.notePackUpdates }));
vi.mock("../../packs/install-pack.js", () => ({ installPack: vi.fn() }));
vi.mock("../../progression/progression.js", () => ({ refreshUnlocks: vi.fn() }));
vi.mock("../../packs/active-packs.js", () => ({
  refreshActivePacks: vi.fn(async () => undefined),
  reloadActivePacks: vi.fn(async () => null),
  sharedPackStore: () => ({ list: async () => [] }),
}));

const catalogOf = (name: string) => ({ index: { name } as never, offline: false });

/** A catalog load the test finishes itself. */
function deferred() {
  let resolve: (value: ReturnType<typeof catalogOf>) => void = () => undefined;
  const promise = new Promise<ReturnType<typeof catalogOf>>((done) => (resolve = done));
  return { promise, resolve };
}

beforeEach(() => {
  mocks.loadCatalog.mockReset();
  mocks.notePackUpdates.mockReset();
});

describe("ModStoreController.load", () => {
  it("a slow override catalog from an earlier visit never replaces the normal catalog or sets its badge", async () => {
    const slowOverride = deferred();
    mocks.loadCatalog.mockImplementation((options: { url?: string }) =>
      options.url ? slowOverride.promise : Promise.resolve(catalogOf("normal")),
    );
    const ctl = new ModStoreController();
    ctl.begin({ catalogUrl: "https://dev.example/catalog.json" });
    const a = ctl.load();
    ctl.begin({ catalogUrl: undefined });
    await ctl.load();
    expect(ctl.index).toEqual({ name: "normal" });
    expect(ctl.status).toBe("ready");
    expect(mocks.notePackUpdates).toHaveBeenCalledTimes(1);

    slowOverride.resolve(catalogOf("override"));
    await a;
    expect(ctl.index).toEqual({ name: "normal" });
    expect(ctl.status).toBe("ready");
    expect(mocks.notePackUpdates).toHaveBeenCalledTimes(1);
  });

  it("a slow override that fails after the normal catalog loaded does not mark the store failed", async () => {
    let fail: (cause: unknown) => void = () => undefined;
    mocks.loadCatalog.mockImplementation((options: { url?: string }) =>
      options.url ? new Promise((_resolve, reject) => (fail = reject)) : Promise.resolve(catalogOf("normal")),
    );
    const ctl = new ModStoreController();
    ctl.begin({ catalogUrl: "https://dev.example/catalog.json" });
    const a = ctl.load();
    ctl.begin({});
    await ctl.load();
    fail(new Error("offline"));
    await a;
    expect(ctl.status).toBe("ready");
    expect(ctl.index).toEqual({ name: "normal" });
  });
});
