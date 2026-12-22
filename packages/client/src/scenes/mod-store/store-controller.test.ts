import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PackIndexEntry } from "@mc/content";
import { ScrollMemory } from "../../dom/scroll-memory.js";
import { modRemovalCount } from "../../packs/mod-removals.js";
import { SYNCED_MOD_PREFIX } from "../../save-data/synced-mods.js";
import { newRecoveryCode, SYNC_CODE_STORAGE_KEY } from "../../sync/sync-credentials.js";
import { ModStoreController } from "./store-controller.js";

// The catalog, the pack store and the install worker reach the network, IndexedDB and workers; nothing here uses them.
const mocks = vi.hoisted(() => ({
  loadCatalog: vi.fn(),
  notePackUpdates: vi.fn(),
  remove: vi.fn(async () => {}),
  installed: [] as string[],
}));
vi.mock("../../packs/catalog.js", () => ({ loadCatalog: mocks.loadCatalog }));
vi.mock("../../packs/pack-updates.js", () => ({ notePackUpdates: mocks.notePackUpdates }));
vi.mock("../../packs/install-pack.js", () => ({ installPack: vi.fn() }));
vi.mock("../../progression/progression.js", () => ({ refreshUnlocks: vi.fn() }));
vi.mock("../../packs/active-packs.js", () => ({
  refreshActivePacks: vi.fn(async () => undefined),
  reloadActivePacks: vi.fn(async () => null),
  activePackStatuses: () => [],
  sharedPackStore: () => ({
    list: async () =>
      mocks.installed.map((id) => ({
        id,
        version: "1.0.0",
        manifest: { id, version: "1.0.0", kind: "hero", name: id, authors: ["A"], description: "", totalBytes: 1 },
        installedAt: "",
        withdrawn: false,
      })),
    remove: mocks.remove,
  }),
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
  mocks.installed = [];
});

const entry = (id: string, withdrawn = false): PackIndexEntry => ({
  id,
  kind: "hero",
  name: id,
  creator: "Someone",
  summary: "",
  tags: [],
  approved: "2026-11-12",
  latest: "1.0.0",
  withdrawn,
  versions: {
    "1.0.0": { manifest: "m", base: "b", zip: "z", zipBytes: 1, zipSha256: "x", requires: { app: ">=0.1.0" } },
  },
});

/** A store that has loaded `packs`, with `installed` on this device. */
async function loaded(packs: readonly PackIndexEntry[], installed: readonly string[]): Promise<ModStoreController> {
  mocks.installed = [...installed];
  mocks.loadCatalog.mockResolvedValue({ index: { schema: 2, generated: "now", packs }, offline: false });
  const ctl = new ModStoreController();
  ctl.begin({});
  await ctl.load();
  return ctl;
}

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

describe("ModStoreController.back", () => {
  const hooksOf = () => {
    const focusKey = vi.fn();
    const ctl = new ModStoreController();
    ctl.attach({
      draw: vi.fn(),
      drawSoon: vi.fn(),
      showNotice: vi.fn(),
      focusKey,
      hasFocus: () => true,
      leave: vi.fn(),
    });
    return { ctl, focusKey };
  };

  it("Back from a pack opened by a link returns to the pack it came from, then to the grid", () => {
    const { ctl, focusKey } = hooksOf();
    ctl.openPack("a");
    ctl.openPack("b");
    ctl.back();
    expect(ctl.packId).toBe("a");
    expect(focusKey).toHaveBeenLastCalledWith(["link:requires:b", "link:includes:b"]);
    ctl.back();
    expect(ctl.packId).toBeNull();
    expect(focusKey).toHaveBeenLastCalledWith("tile:a");
  });

  it("Back walks A to B to C back through B and A to the grid, the focus on the link left and then A's tile", () => {
    const { ctl, focusKey } = hooksOf();
    ctl.openPack("a");
    ctl.openPack("b");
    ctl.openPack("c");
    ctl.back();
    expect(ctl.packId).toBe("b");
    expect(focusKey).toHaveBeenLastCalledWith(["link:requires:c", "link:includes:c"]);
    ctl.back();
    expect(ctl.packId).toBe("a");
    expect(focusKey).toHaveBeenLastCalledWith(["link:requires:b", "link:includes:b"]);
    ctl.back();
    expect(ctl.packId).toBeNull();
    expect(focusKey).toHaveBeenLastCalledWith("tile:a");
    expect(ctl.trail).toEqual([]);
  });

  it("a cyclic link A to B to A still takes three Backs to reach the grid", () => {
    const { ctl, focusKey } = hooksOf();
    ctl.openPack("a");
    ctl.openPack("b");
    ctl.openPack("a");
    ctl.back();
    expect(ctl.packId).toBe("b");
    ctl.back();
    expect(ctl.packId).toBe("a");
    ctl.back();
    expect(ctl.packId).toBeNull();
    expect(focusKey).toHaveBeenLastCalledWith("tile:a");
  });

  it("a link to the pack already open changes nothing, and a fresh visit starts with no trail", () => {
    const { ctl } = hooksOf();
    ctl.openPack("a");
    ctl.openPack("a");
    expect(ctl.trail).toEqual([]);
    ctl.openPack("b");
    ctl.begin({});
    expect(ctl.trail).toEqual([]);
    ctl.openPack("c");
    ctl.back();
    expect(ctl.packId).toBeNull();
  });

  it("Back focuses the exact link pressed on each page, falling back to the same pack's other group", () => {
    const { ctl, focusKey } = hooksOf();
    ctl.openPack("a");
    ctl.openPack("b", "link:includes:b");
    ctl.openPack("c", "link:requires:c");
    ctl.back();
    expect(ctl.packId).toBe("b");
    expect(focusKey).toHaveBeenLastCalledWith(["link:requires:c", "link:includes:c"]);
    ctl.back();
    expect(ctl.packId).toBe("a");
    expect(focusKey).toHaveBeenLastCalledWith(["link:includes:b", "link:requires:b"]);
    ctl.back();
    expect(focusKey).toHaveBeenLastCalledWith("tile:a");
  });

  it("the same pack linked from both groups returns to the group pressed", () => {
    const { ctl, focusKey } = hooksOf();
    ctl.openPack("a");
    ctl.openPack("b", "link:includes:b");
    ctl.back();
    expect(focusKey).toHaveBeenLastCalledWith(["link:includes:b", "link:requires:b"]);
    ctl.openPack("b", "link:requires:b");
    ctl.back();
    expect(focusKey).toHaveBeenLastCalledWith(["link:requires:b", "link:includes:b"]);
  });

  it("a pack opened from the grid goes back to the grid with the focus on its tile", () => {
    const { ctl, focusKey } = hooksOf();
    ctl.openPack("a");
    ctl.back();
    expect(ctl.packId).toBeNull();
    expect(focusKey).toHaveBeenLastCalledWith("tile:a");
  });
});

describe("ModStoreController.pagePlace", () => {
  /** A controller and the store's scroll memory: `scroll` leaves the open page there, `at` is where it opens. */
  const reading = () => {
    const ctl = new ModStoreController();
    const memory = new ScrollMemory();
    return {
      ctl,
      scroll: (top: number) => memory.keep(ctl.pagePlace, top),
      at: () => memory.get(ctl.pagePlace),
    };
  };

  it("a pack opened again after Back opens at its top, in the same visit and in a later one", () => {
    const { ctl, scroll, at } = reading();
    ctl.openPack("b");
    scroll(900);
    ctl.back();
    ctl.openPack("b");
    expect(at()).toBe(0);
    scroll(700);
    ctl.begin({ packId: "b" });
    expect(at()).toBe(0);
  });

  it("Back finds the page where it was left, and a link to it again opens it at its top", () => {
    const { ctl, scroll, at } = reading();
    ctl.openPack("a");
    scroll(300);
    ctl.openPack("b");
    expect(at()).toBe(0);
    scroll(500);
    ctl.openPack("a");
    expect(at()).toBe(0);
    // Two openings of one pack on the trail keep separate places.
    scroll(40);
    ctl.back();
    expect([ctl.packId, at()]).toEqual(["b", 500]);
    ctl.back();
    expect([ctl.packId, at()]).toEqual(["a", 300]);
  });
});

describe("ModStoreController.refuseLink", () => {
  it("keeps the refused address and draws, and opening another pack or going back clears it", () => {
    const draw = vi.fn();
    const ctl = new ModStoreController();
    ctl.attach({
      draw,
      drawSoon: vi.fn(),
      showNotice: vi.fn(),
      focusKey: vi.fn(),
      hasFocus: () => false,
      leave: vi.fn(),
    });
    ctl.openPack("a");
    ctl.refuseLink("https://example.org/x", ctl.pageVisit);
    expect(ctl.refusedLink).toBe("https://example.org/x");
    expect(draw).toHaveBeenCalled();
    ctl.openPack("b");
    expect(ctl.refusedLink).toBeNull();
    ctl.refuseLink("https://example.org/y", ctl.pageVisit);
    ctl.back();
    expect(ctl.refusedLink).toBeNull();
  });

  it("a refusal that comes after the player left the page is dropped: another pack, Back, the same pack again", () => {
    const ctl = new ModStoreController();
    const draw = vi.fn();
    ctl.attach({
      draw,
      drawSoon: vi.fn(),
      showNotice: vi.fn(),
      focusKey: vi.fn(),
      hasFocus: () => false,
      leave: vi.fn(),
    });
    ctl.openPack("a");
    const onA = ctl.pageVisit;
    ctl.openPack("b");
    draw.mockClear();
    ctl.refuseLink("https://example.org/a", onA);
    expect(ctl.refusedLink).toBeNull();
    ctl.back();
    ctl.refuseLink("https://example.org/a", onA);
    expect(ctl.refusedLink).toBeNull();
    expect(draw).toHaveBeenCalledTimes(1); // Back's own draw
  });
});

describe.each([
  ["no longer lists", [entry("a"), entry("b")]],
  ["lists as withdrawn", [entry("a"), entry("b"), entry("gone", true)]],
])("ModStoreController: removing a pack the store %s", (_how, packs) => {
  /** Opens the pages of `walk`, the last one's pack being `gone` (installed), and presses its Remove. */
  async function removing(walk: readonly string[]) {
    const ctl = await loaded(packs, ["gone"]);
    for (const id of walk) ctl.openPack(id);
    let finish!: () => void;
    mocks.remove.mockReturnValueOnce(new Promise<void>((resolve) => (finish = resolve)));
    ctl.act({ id: "gone" } as never, { id: "confirm-remove", label: "Remove", kind: "primary", enabled: true });
    expect(ctl.busy()).toBe(true);
    return {
      ctl,
      finish: async () => {
        mocks.installed = [];
        finish();
        await vi.waitFor(() => expect(ctl.busy()).toBe(false));
      },
    };
  }

  it("leaves its page for the one it was reached from, or the grid", async () => {
    const linked = await removing(["a", "gone"]);
    const visit = linked.ctl.pageVisit;
    const placeOfA = linked.ctl.trail[0]!.place;
    await linked.finish();
    expect(linked.ctl.packId).toBe("a");
    // It is a step back: the page is where it was left.
    expect(linked.ctl.pagePlace).toBe(placeOfA);
    expect(linked.ctl.trail).toEqual([]);
    // A link pressed on the page that went has no page left to answer on.
    linked.ctl.refuseLink("https://example.org/x", visit);
    expect(linked.ctl.refusedLink).toBeNull();

    const fromGrid = await removing(["gone"]);
    await fromGrid.finish();
    expect(fromGrid.ctl.packId).toBeNull();
  });

  it("keeps the page the player has moved on to, and Back skips the removed pack", async () => {
    const { ctl, finish } = await removing(["a", "gone"]);
    ctl.openPack("b");
    ctl.refuseLink("https://example.org/b", ctl.pageVisit);
    await finish();
    expect(ctl.packId).toBe("b");
    expect(ctl.refusedLink).toBe("https://example.org/b");
    ctl.back();
    expect(ctl.packId).toBe("a");
    ctl.back();
    expect(ctl.packId).toBeNull();
  });

  it("Back still leaves a page that was reached again through the removed pack", async () => {
    const { ctl, finish } = await removing(["a", "gone"]);
    ctl.openPack("a");
    await finish();
    expect(ctl.packId).toBe("a");
    ctl.back();
    expect(ctl.packId).toBeNull();
  });
});

describe("ModStoreController: a page whose pack the store has no tile for", () => {
  it("a page opened before the catalog is in waits for it, then shows its pack or gives way to the grid", async () => {
    const ctl = await loaded([entry("a")], []);
    ctl.begin({ packId: "a" });
    expect(ctl.packId).toBe("a");
    await ctl.load();
    expect(ctl.openTile()?.id).toBe("a");

    ctl.begin({ packId: "nowhere" });
    expect(ctl.packId).toBe("nowhere");
    await ctl.load();
    expect(ctl.packId).toBeNull();
  });
});

describe("ModStoreController: a removal that fails", () => {
  const confirm = { id: "confirm-remove", label: "Remove", kind: "primary", enabled: true } as const;
  const failing = async (ctl: ModStoreController, meanwhile: () => void): Promise<void> => {
    let fail!: (cause: Error) => void;
    mocks.remove.mockReturnValueOnce(new Promise<void>((_resolve, reject) => (fail = reject)));
    ctl.act({ id: "a" } as never, confirm);
    meanwhile();
    fail(new Error("the disk said no"));
    await vi.waitFor(() => expect(ctl.busy()).toBe(false));
  };
  const opened = (): ModStoreController => {
    const ctl = new ModStoreController();
    ctl.index = { schema: 2, generated: "now", packs: [] };
    ctl.openPack("a");
    return ctl;
  };

  it("says so on the pack's own page, also after a linked pack was opened meanwhile, and not on that one (PR #1446 review)", async () => {
    const ctl = opened();
    await failing(ctl, () => ctl.openPack("b"));
    expect(ctl.packId).toBe("b");
    expect(ctl.removeErrorFor("b")).toBeNull();
    ctl.back();
    expect(ctl.packId).toBe("a");
    expect(ctl.removeErrorFor("a")).not.toBeNull();
  });

  it("is over once it is tried again, and by the next visit", async () => {
    const ctl = opened();
    await failing(ctl, () => undefined);
    ctl.act({ id: "a" } as never, confirm);
    expect(ctl.removeErrorFor("a")).toBeNull();
    await vi.waitFor(() => expect(ctl.busy()).toBe(false));

    await failing(ctl, () => undefined);
    expect(ctl.removeErrorFor("a")).not.toBeNull();
    ctl.begin({ packId: "a" });
    expect(ctl.removeErrorFor("a")).toBeNull();
  });
});

describe("ModStoreController: removing a mod and the synced mods list", () => {
  const stored = new Map<string, string>();
  beforeEach(() => {
    stored.clear();
    stored.set(SYNCED_MOD_PREFIX + "a", JSON.stringify({ id: "a", version: "1.0.0", name: "a", kind: "hero" }));
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => void stored.set(key, value),
      removeItem: (key: string) => void stored.delete(key),
    });
  });
  afterEach(() => void vi.unstubAllGlobals());

  const confirm = { id: "confirm-remove", label: "Remove", kind: "primary", enabled: true } as const;
  const remove = async (): Promise<void> => {
    const ctl = new ModStoreController();
    ctl.act({ id: "a" } as never, confirm);
    await vi.waitFor(() => expect(ctl.busy()).toBe(false));
  };

  it("takes a removed mod off the list and counts the removal", async () => {
    const before = modRemovalCount();
    await remove();
    expect(stored.has(SYNCED_MOD_PREFIX + "a")).toBe(false);
    expect(modRemovalCount()).toBe(before + 1);
  });

  it("keeps it listed when the removal fails", async () => {
    const before = modRemovalCount();
    mocks.remove.mockRejectedValueOnce(new Error("the disk said no"));
    await remove();
    expect(stored.has(SYNCED_MOD_PREFIX + "a")).toBe(true);
    expect(modRemovalCount()).toBe(before);
  });
});

describe("ModStoreController.syncedMissing", () => {
  const stored = new Map<string, string>();
  beforeEach(() => {
    stored.clear();
    vi.stubGlobal("localStorage", {
      get length() {
        return stored.size;
      },
      key: (i: number) => [...stored.keys()][i] ?? null,
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => void stored.set(key, value),
      removeItem: (key: string) => void stored.delete(key),
    });
  });
  afterEach(() => void vi.unstubAllGlobals());

  const list = (id: string, fromStore = true): void =>
    void stored.set(
      SYNCED_MOD_PREFIX + id,
      JSON.stringify({ id, version: "1.0.0", name: id, kind: "hero", fromStore }),
    );
  const link = (): void => void stored.set(SYNC_CODE_STORAGE_KEY, newRecoveryCode());

  it("counts the listed mods this device lacks, once it is linked and the installed list is read", async () => {
    list("here");
    list("elsewhere");
    link();
    expect(new ModStoreController().syncedMissing()).toBe(0);
    const ctl = await loaded([entry("here"), entry("elsewhere")], ["here"]);
    expect(ctl.syncedMissing()).toBe(1);
    // Installed by the Save data overlay: a second read takes the offer away.
    mocks.installed = ["here", "elsewhere"];
    await ctl.rereadInstalled();
    expect(ctl.syncedMissing()).toBe(0);
  });

  it("leaves out what the store can't install: the player's own file, and a mod it no longer has", async () => {
    list("own", false);
    list("gone");
    link();
    const ctl = await loaded([entry("own"), entry("here")], ["here"]);
    expect(ctl.syncedMissing()).toBe(0);
  });

  it("offers nothing on a device that is not linked for sync", async () => {
    list("elsewhere");
    const ctl = await loaded([entry("elsewhere")], []);
    expect(ctl.syncedMissing()).toBe(0);
  });
});
