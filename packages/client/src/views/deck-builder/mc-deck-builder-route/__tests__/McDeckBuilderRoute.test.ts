// @vitest-environment happy-dom
/**
 * The mounted deck builder route, with its workers, storage and page model stubbed: what it publishes to the focus service
 * as it draws nothing (a zero-size pass) and draws again, and what Delete finishing after the player left can still do.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FocusRingView } from "../../../../services/focus/focus-ring.js";
import { FocusService } from "../../../../services/focus/focus-service.js";
import { FOCUS_SERVICE_EVENT, type FocusServiceRequest } from "../../../../services/focus/focus-stops.js";
import type { BuilderHost } from "../../../../scenes/deck-builder/builder-host.js";
import { deleteDeck } from "../../../../scenes/deck-builder/builder-flows.js";

const h = vi.hoisted(() => ({
  waiting: [] as ((visit: unknown) => void)[],
  removals: [] as (() => void)[],
  hosts: [] as BuilderHost[],
  handled: [] as unknown[],
  composes: 0,
  folds: 0,
  /** Whether folds wait to be answered, and their answers. */
  holdFolds: false,
  held: [] as ((insights: unknown) => void)[],
  /** The answers of the copy's history reads, in the order they were asked. */
  histories: [] as ((answer: unknown) => void)[],
  /** Picture lease holders made: one per started visit. */
  pictures: 0,
  /** Building the editor throws (its actions fail to construct). */
  failBuild: false,
  /** The first render's page model throws. */
  failModel: false,
  /** The drawn page's own update, while a test holds it (a child that has not settled yet). */
  childUpdate: null as Promise<boolean> | null,
  /** The filter the last visit left (`platform/deck-builder-view.ts`). */
  viewFilter: {} as object,
}));
const saved = { id: "deck-1", name: "Mine", identityCardId: "hero", cards: [], source: { kind: "custom" } };

vi.mock("phaser", () => ({ default: { Scene: class {}, Scenes: { Events: { SHUTDOWN: "shutdown" } } } }));
vi.mock("../../../../scenes/board/input.js", () => ({ currentKeyboardHand: () => "right" }));
vi.mock("../../../../scenes/deck-builder.js", () => ({
  whenDeckBuilderVisit: () => new Promise((resolve) => h.waiting.push(resolve)),
}));
vi.mock("../../../../view/deck-search-client.js", () => ({
  POOL_WORKER_IDLE_MS: 0,
  DeckSearchClient: class {
    destroy(): void {}
  },
}));
vi.mock("../../../../view/pool-client.js", () => ({
  PoolClient: class {
    start(): void {}
    destroy(): void {}
  },
}));
vi.mock("../../../../view/card-pool-search.js", () => ({
  CardPoolSearch: class {
    destroy(): void {}
  },
}));
vi.mock("../../../../session.js", () => ({
  appSession: () => ({ settings: { cardSize: "medium" }, store: { listSaves: () => Promise.resolve([]) } }),
  deckStorage: () => ({
    get: () => Promise.resolve(saved),
    remove: () => new Promise<void>((resolve) => h.removals.push(resolve)),
  }),
  campaignService: () => ({}),
}));
vi.mock("../../../../view/player-stats-client.js", () => ({
  loadDeckInsights: () => {
    h.folds++;
    return h.holdFolds ? new Promise((resolve) => h.held.push(resolve)) : Promise.resolve(null);
  },
}));
vi.mock("../../../../view/deck-history-now.js", async (original) => ({
  ...(await original<object>()),
  readDeckHistory: () => new Promise((resolve) => h.histories.push(resolve)),
}));
vi.mock("../../../../packs/pack-registry.js", () => ({ onLoadedPacksChange: () => () => undefined }));
vi.mock("../../../../content/campaign-pool.js", () => ({ campaignPool: () => [] }));
vi.mock("../../../../platform/deck-builder-view.js", () => ({
  deckBuilderView: () => ({ filter: h.viewFilter, sort: "name", poolView: "cards", deckSort: "type" }),
  rememberDeckBuilderView: () => undefined,
}));
vi.mock("../../../../view/deck-builder-model.js", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  editableDeckOf: (deck: unknown) => deck,
  identityOptions: () => [],
}));
vi.mock("../../../../scenes/deck-builder/pool-data.js", () => ({
  identities: () => [],
  poolDocumentSpec: {},
  poolDocuments: () => [],
  setCampaignMode: () => undefined,
  withLockedPacks: (filter: object) => filter,
}));
vi.mock("../../../../scenes/deck-builder/builder-pictures.js", () => ({
  BuilderPictures: class {
    constructor() {
      h.pictures++;
    }
    scan = () => null;
    hero = () => null;
  },
}));
vi.mock("../../../../dom/control-glyphs.js", () => ({
  ControlGlyphs: class {
    reset(): void {}
    settled(): void {}
    glyph(): null {
      return null;
    }
    dispose(): void {}
  },
}));
vi.mock("../../../../ui/page-fade.js", () => ({
  PageFade: class {
    in(): void {}
    out(): void {}
    destroy(): void {}
  },
}));
vi.mock("../../../../scenes/deck-builder/builder-model.js", () => ({
  pageModel: () => {
    if (h.failModel) throw new Error("page model failed");
    h.composes++;
    return { model: {}, pool: [{ id: "c1" }] };
  },
}));
vi.mock("../../../../scenes/deck-builder/builder-actions.js", () => ({
  BuilderActions: class {
    constructor(host: BuilderHost) {
      if (h.failBuild) throw new Error("builder failed to build");
      h.hosts.push(host);
    }
    handle(detail: unknown): void {
      h.handled.push(detail);
    }
    dispose(): void {}
  },
}));
// A virtual pool card: a stop with a box of its own, whose press adds the card through the page's actions.
vi.mock("../../../../scenes/deck-builder/builder-stops.js", () => ({
  buildStops: (
    page: HTMLElement,
    _st: unknown,
    pool: { id: string }[],
    _wide: boolean,
    on: { add(id: string): void },
  ) => ({
    stops: pool.map((card) => ({
      id: `pool:${card.id}`,
      element: page,
      box: () => ({ x: 0, y: 0, width: 10, height: 10 }),
      activate: () => on.add(card.id),
    })),
    order: pool.map((card) => `pool:${card.id}`),
    boxes: () => new Map(),
  }),
}));
vi.mock("../../mc-deck-builder-page/mc-deck-builder-page.js", async () => {
  const { LitElement } = await import("lit");
  class FakeBuilderPage extends LitElement {
    readonly mainScroller = null;
    protected override createRenderRoot(): HTMLElement {
      return this;
    }
    scrollers(): ReadonlyMap<string, HTMLElement> {
      return new Map();
    }
    protected override getUpdateComplete(): Promise<boolean> {
      return h.childUpdate ?? super.getUpdateComplete();
    }
  }
  if (!customElements.get("mc-deck-builder-page")) customElements.define("mc-deck-builder-page", FakeBuilderPage);
  return {};
});

// happy-dom lays nothing out: the route's size comes from these, and its ResizeObserver is fired by hand.
const observers: (() => void)[] = [];
let width = 1200;
beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private readonly fn: () => void) {}
      observe(): void {
        observers.push(this.fn);
      }
      disconnect(): void {
        const at = observers.indexOf(this.fn);
        if (at >= 0) observers.splice(at, 1);
      }
    },
  );
  Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, get: () => width });
  Object.defineProperty(HTMLElement.prototype, "clientHeight", { configurable: true, get: () => 800 });
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth;
  delete (HTMLElement.prototype as { clientHeight?: number }).clientHeight;
  document.body.replaceChildren();
  h.waiting.length = h.removals.length = h.hosts.length = h.handled.length = h.histories.length = 0;
  h.composes = h.pictures = 0;
  h.failBuild = false;
  h.failModel = false;
  h.childUpdate = null;
  h.viewFilter = {};
  localStorage.removeItem("mc-my-packs-only");
  observers.length = 0;
  width = 1200;
});

const { McDeckBuilderRoute } = await import("../McDeckBuilderRoute.js");
const { holdReadyForPage, onStartReady, onStartUnready } = await import("../../../../router/start-acks.js");
const { abandonStart } = await import("../../../../router/cancelled-starts.js");

function fakeScene() {
  const scene = { active: true, started: [] as string[] };
  const phaser = {
    sys: { isActive: () => scene.active, settings: { key: "DeckBuilder" } },
    scene: {
      key: "DeckBuilder",
      isActive: () => false,
      launch: () => undefined,
      start: (key: string) => void scene.started.push(key),
      manager: { getScene: () => null, getScenes: () => [], stop: () => undefined },
    },
    input: { enabled: true },
    events: { once: () => undefined },
    game: { events: { once: () => undefined } },
    cameras: { main: { on: () => undefined, off: () => undefined } },
  };
  return { scene, phaser };
}

const flush = async (): Promise<void> => {
  for (let i = 0; i < 20; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};

async function mount(service: FocusService, phaser: unknown, shell = document.createElement("div")) {
  shell.addEventListener(FOCUS_SERVICE_EVENT, (event) => void ((event as FocusServiceRequest).service = service));
  if (!shell.isConnected) document.body.append(shell);
  const route = new McDeckBuilderRoute();
  shell.append(route);
  h.waiting.shift()!({ scene: phaser, data: { deck: saved } });
  await flush();
  return { route, shell };
}

const resize = async (to: number): Promise<void> => {
  width = to;
  for (const fn of [...observers]) fn();
  await flush();
};

describe("McDeckBuilderRoute", () => {
  it("publishes no stops while it draws nothing, and the remounted page's stops press its own actions", async () => {
    const service = new FocusService(new FocusRingView());
    await mount(service, fakeScene().phaser);
    expect(service.focus("pool:c1")).toBe(true);
    expect(service.intent("activate")).toBe(true);
    expect(h.handled).toEqual([{ type: "add", cardId: "c1" }]);

    await resize(0);
    expect(service.focus("pool:c1")).toBe(false);
    expect(service.intent("activate")).toBe(false);
    expect(h.handled).toHaveLength(1);

    await resize(1200);
    expect(service.focus("pool:c1")).toBe(true);
    expect(service.intent("activate")).toBe(true);
    expect(h.handled).toHaveLength(2);
    service.destroy();
  });

  it("does not leave or redraw the next visit when a Delete pressed on the last one finishes after the player left", async () => {
    const service = new FocusService(new FocusRingView());
    const { scene, phaser } = fakeScene();
    const { route, shell } = await mount(service, phaser);
    const first = h.hosts[0]!;
    expect(first.state.savedDeck).toBe(saved);
    // Delete asks first, then removes: the removal is slow.
    void deleteDeck(first);
    const done = deleteDeck(first);
    expect(h.removals).toHaveLength(1);
    // Leave, and come back to the builder: the same Phaser scene, a new visit.
    route.remove();
    await mount(service, phaser, shell);
    const composes = h.composes;
    h.removals[0]!();
    await done;
    await flush();
    expect(scene.started).toEqual([]);
    expect(h.composes).toBe(composes);
    // The new visit's own host still leaves.
    h.hosts[1]!.screen.leave("Decks");
    expect(scene.started).toEqual(["Decks"]);
    service.destroy();
  });

  it("folds the games' insights again when a sync lands (#1827)", async () => {
    const { emitSyncApplied } = await import("../../../../sync/sync-events.js");
    h.folds = 0;
    await mount(new FocusService(new FocusRingView()), fakeScene().phaser);
    expect(h.folds).toBe(1);
    emitSyncApplied();
    await flush();
    expect(h.folds).toBe(2);
  });

  it("keeps the newer fold when an older one answers late (#1827)", async () => {
    const { emitSyncApplied } = await import("../../../../sync/sync-events.js");
    Object.assign(h, { holdFolds: true, held: [] });
    await mount(new FocusService(new FocusRingView()), fakeScene().phaser);
    emitSyncApplied();
    await flush();
    h.held[1]!("newer");
    await flush();
    h.held[0]!("older");
    await flush();
    expect(h.hosts.at(-1)!.state.insights).toBe("newer");
    h.holdFolds = false;
  });

  it("keeps the newer count of a copy's games when an older one answers late (#1827)", async () => {
    await mount(new FocusService(new FocusRingView()), fakeScene().phaser);
    const host = h.hosts.at(-1)!;
    const from = [{ key: "custom:p", name: "P", at: 1, identityCardId: "hero", aspects: [], cards: [] }];
    host.state.deck = { ...saved, lineage: { keep: true, from } } as never;
    host.readRecordFacts();
    host.readRecordFacts();
    const answer = (started: boolean) => ({
      history: { started, carried: { games: 1 }, parentNewestStart: null },
      parentName: "P",
    });
    h.histories[1]!(answer(true));
    await flush();
    h.histories[0]!(answer(false));
    await flush();
    expect(host.state.recordFacts?.started).toBe(true);
  });

  it("reads the copied deck's name again after a language change (#1827)", async () => {
    const { announceLanguageChange } = await import("../../../../language-change.js");
    await mount(new FocusService(new FocusRingView()), fakeScene().phaser);
    const { state } = h.hosts.at(-1)!;
    const from = [{ key: "starter:p", name: "P", at: 1, identityCardId: "hero", aspects: [], cards: [] }];
    state.deck = { ...saved, lineage: { keep: true, from } } as never;
    announceLanguageChange();
    expect(h.histories).toHaveLength(1);
    const history = { started: false, carried: { games: 1 }, parentNewestStart: null };
    h.histories[0]!({ history, parentName: "El mazo" });
    await flush();
    expect(state.recordFacts?.parentName).toBe("El mazo");
  });

  it("allocates nothing when the hand-off resolves and the page goes before its continuation runs", async () => {
    const route = new McDeckBuilderRoute();
    document.body.append(route);
    // The scene hands the visit over, and in the same tick the page is removed (a restart, or another route).
    h.waiting.shift()!({ scene: fakeScene().phaser, data: { deck: saved } });
    route.remove();
    await flush();
    expect(h.hosts).toEqual([]);
    expect(h.pictures).toBe(0);
    expect(h.composes).toBe(0);
    expect(observers).toEqual([]);
  });

  describe("tells the opener when the editor itself is usable (`router/start-acks.ts`)", () => {
    const watch = () => {
      const ready: object[] = [];
      const failed: object[] = [];
      const offs = [onStartReady((data) => ready.push(data)), onStartUnready((data) => failed.push(data))];
      return { ready, failed, off: () => offs.forEach((off) => off()) };
    };

    it("ready only once the editor's first render settled, not when it is built", async () => {
      const seen = watch();
      const data = { deck: saved };
      // The scene's create held the start's readiness for the page.
      holdReadyForPage(data);
      const route = new McDeckBuilderRoute();
      document.body.append(route);
      expect(seen.ready).toEqual([]);
      h.waiting.shift()!({ scene: fakeScene().phaser, data });
      await flush();
      expect(h.hosts).toHaveLength(1);
      expect(seen.ready).toEqual([data]);
      expect(seen.failed).toEqual([]);
      seen.off();
    });

    it("failed, never ready, when building the editor throws after the scene's create succeeded", async () => {
      const seen = watch();
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      h.failBuild = true;
      const data = { deck: saved };
      holdReadyForPage(data);
      const route = new McDeckBuilderRoute();
      document.body.append(route);
      h.waiting.shift()!({ scene: fakeScene().phaser, data });
      await flush();
      expect(seen.ready).toEqual([]);
      expect(seen.failed).toEqual([data]);
      seen.off();
    });

    it("failed, never ready, when the first render's model throws after the editor was built", async () => {
      const seen = watch();
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      h.failModel = true;
      const { scene, phaser } = fakeScene();
      const data = { deck: saved, returnTo: { key: "CampaignBriefing" as never, data: {} } };
      holdReadyForPage(data);
      const route = new McDeckBuilderRoute();
      document.body.append(route);
      h.waiting.shift()!({ scene: phaser, data });
      await flush().catch(() => undefined);
      // Built, then the render threw: the start failed, and the screen leaves rather than stay up half drawn.
      expect(h.hosts).toHaveLength(1);
      expect(seen.ready).toEqual([]);
      expect(seen.failed).toEqual([data]);
      expect(scene.started).toEqual(["CampaignBriefing"]);
      seen.off();
    });

    it("a zero-width first pass answers nothing; the first usable render is ready", async () => {
      const seen = watch();
      width = 0;
      const data = { deck: saved };
      holdReadyForPage(data);
      const route = new McDeckBuilderRoute();
      document.body.append(route);
      h.waiting.shift()!({ scene: fakeScene().phaser, data });
      await flush();
      expect(h.hosts).toHaveLength(1);
      expect(route.querySelector("mc-deck-builder-page")).toBeNull();
      expect(seen.ready).toEqual([]);
      expect(seen.failed).toEqual([]);
      await resize(1200);
      expect(seen.ready).toEqual([data]);
      seen.off();
    });

    it("takes no input until ready: a Save pressed while a child has not settled never runs, and a failed settle keeps it inert", async () => {
      const seen = watch();
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      let fail = (_reason: unknown): void => undefined;
      h.childUpdate = new Promise<boolean>((_resolve, reject) => (fail = reject));
      const { BUILDER_EVENT } = await import("../../../../components/deck-builder/shared/deck-builder-events.types.js");
      const service = new FocusService(new FocusRingView());
      const shell = document.createElement("div");
      shell.addEventListener(FOCUS_SERVICE_EVENT, (event) => void ((event as FocusServiceRequest).service = service));
      document.body.append(shell);
      const { scene, phaser } = fakeScene();
      const data = { deck: saved, returnTo: { key: "CampaignBriefing" as never, data: {} } };
      holdReadyForPage(data);
      const route = new McDeckBuilderRoute();
      shell.append(route);
      h.waiting.shift()!({ scene: phaser, data });
      await flush();
      // Drawn and wired, but not acknowledged: the page's Save and a pad press both go nowhere.
      const page = route.querySelector("mc-deck-builder-page")!;
      expect(page).not.toBeNull();
      expect(route.inert).toBe(true);
      page.dispatchEvent(new CustomEvent(BUILDER_EVENT, { detail: { type: "save" } }));
      expect(service.focus("pool:c1")).toBe(false);
      expect(h.handled).toEqual([]);
      expect(seen.ready).toEqual([]);
      // The child's update fails: the start failed, the editor stays inert and leaves, and nothing was ever handled.
      fail(new Error("child failed"));
      await flush();
      expect(seen.failed).toEqual([data]);
      expect(route.inert).toBe(true);
      page.dispatchEvent(new CustomEvent(BUILDER_EVENT, { detail: { type: "save" } }));
      expect(h.handled).toEqual([]);
      expect(scene.started).toEqual(["CampaignBriefing"]);
      seen.off();
      service.destroy();
    });

    it("takes input once its first settled render is acknowledged", async () => {
      const seen = watch();
      const { BUILDER_EVENT } = await import("../../../../components/deck-builder/shared/deck-builder-events.types.js");
      const data = { deck: saved };
      holdReadyForPage(data);
      const route = new McDeckBuilderRoute();
      document.body.append(route);
      h.waiting.shift()!({ scene: fakeScene().phaser, data });
      await flush();
      expect(seen.ready).toEqual([data]);
      expect(route.inert).toBe(false);
      route
        .querySelector("mc-deck-builder-page")!
        .dispatchEvent(new CustomEvent(BUILDER_EVENT, { detail: { type: "save" } }));
      expect(h.handled).toEqual([{ type: "save" }]);
      seen.off();
    });

    it("a start abandoned after the editor was built leaves at its first render instead of answering ready", async () => {
      const seen = watch();
      width = 0;
      const { scene, phaser } = fakeScene();
      const data = { deck: saved, returnTo: { key: "CampaignBriefing" as never, data: {} } };
      holdReadyForPage(data);
      const route = new McDeckBuilderRoute();
      document.body.append(route);
      h.waiting.shift()!({ scene: phaser, data });
      await flush();
      abandonStart(data);
      await resize(1200);
      expect(seen.ready).toEqual([]);
      expect(scene.started).toEqual(["CampaignBriefing"]);
      seen.off();
    });

    it("a start its opener abandoned builds nothing and leaves for where it would have returned", async () => {
      const seen = watch();
      const { scene, phaser } = fakeScene();
      const data = { deck: saved, returnTo: { key: "CampaignBriefing" as never, data: {} } };
      holdReadyForPage(data);
      abandonStart(data);
      const route = new McDeckBuilderRoute();
      document.body.append(route);
      h.waiting.shift()!({ scene: phaser, data });
      await flush();
      expect(h.hosts).toEqual([]);
      expect(h.pictures).toBe(0);
      expect(scene.started).toEqual(["CampaignBriefing"]);
      expect(seen.ready).toEqual([]);
      seen.off();
    });
  });

  it("opens with Locked packs as the shared My packs switch says, not as the last visit left it (#1302)", async () => {
    const service = new FocusService(new FocusRingView());
    const { setMyPacksPref } = await import("../../../../progression/my-packs.js");
    setMyPacksPref(true);
    h.viewFilter = { hideLocked: false };
    const { route } = await mount(service, fakeScene().phaser);
    expect(h.hosts[0]!.state.filter.hideLocked).toBe(true);
    route.remove();
    setMyPacksPref(false);
    h.viewFilter = { hideLocked: true };
    await mount(service, fakeScene().phaser);
    expect(h.hosts[1]!.state.filter.hideLocked).toBe(false);
    service.destroy();
  });

  it("the same element connected again wires its page once, to the new visit's leases", async () => {
    const { PictureLeases } = await import("../../../../dom/picture-leases.js");
    const { BUILDER_EVENT } = await import("../../../../components/deck-builder/shared/deck-builder-events.types.js");
    const watch = vi.spyOn(PictureLeases.prototype, "watch");
    const service = new FocusService(new FocusRingView());
    const { phaser } = fakeScene();
    const { route, shell } = await mount(service, phaser);
    expect(watch).toHaveBeenCalledOnce();
    // mc-app reuses the element for the next visit; the page it drew is still its child.
    route.remove();
    shell.append(route);
    h.waiting.shift()!({ scene: phaser, data: { deck: saved } });
    await flush();
    expect(watch).toHaveBeenCalledTimes(2);
    expect(watch.mock.contexts[1]).not.toBe(watch.mock.contexts[0]);
    // The page's events reach the new visit's actions once, not once per visit that wired it.
    const page = route.querySelector("mc-deck-builder-page")!;
    page.dispatchEvent(new CustomEvent(BUILDER_EVENT, { detail: { type: "probe" } }));
    expect(h.handled).toEqual([{ type: "probe" }]);
    watch.mockRestore();
    service.destroy();
  });
});
