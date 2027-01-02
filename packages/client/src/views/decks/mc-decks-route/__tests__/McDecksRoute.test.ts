// @vitest-environment happy-dom
/**
 * The mounted Decks route, with its workers, storage and page model stubbed: what it publishes to the focus service as it
 * draws nothing (a zero-size pass) and draws again, and what a load or press finishing after the player left can still do.
 */
import type { SaveMeta } from "../../../../engine/game-storage.js";
import type { ResultsHistory } from "../../../../view/results-history.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FocusRingView } from "../../../../services/focus/focus-ring.js";
import { FocusService } from "../../../../services/focus/focus-service.js";
import { FOCUS_SERVICE_EVENT, type FocusServiceRequest } from "../../../../services/focus/focus-stops.js";
import type { DecksHost } from "../../../../scenes/decks/decks-actions.js";
import type { ScreenHost } from "../../../../services/screen-host.js";

const h = vi.hoisted(() => ({
  /** What the saves' read answers; null: never. */
  saves: null as SaveMeta[] | null,
  precons: [] as { id: string }[],
  packs: [] as (() => void)[],
  /** The records the page was last built with. */
  history: null as ResultsHistory | null,
  waiting: [] as ((visit: unknown) => void)[],
  lists: [] as ((decks: unknown[]) => void)[],
  actions: [] as {
    screen: ScreenHost;
    hooks: DecksHost;
    showPaneCard: ReturnType<typeof import("vitest").vi.fn>;
  }[],
  builds: 0,
  folds: 0,
  /** Whether folds wait to be answered, their answers, and the state the page was last built from. */
  holdFolds: false,
  held: [] as ((insights: unknown) => void)[],
  state: null as { insights?: unknown; counting?: boolean; counted(): Promise<void> } | null,
  /** What the last count was asked with. */
  asked: null as { saves: SaveMeta[]; precons: readonly string[] } | null,
  kept: [] as unknown[],
  taken: null as unknown,
  visits: [] as unknown[][],
}));

vi.mock("../../../../scenes/board/input.js", () => ({ currentKeyboardHand: () => "right" }));
vi.mock("../../../../scenes/decks.js", () => ({
  whenDecksVisit: () => new Promise((resolve) => h.waiting.push(resolve)),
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
  appSession: () => ({
    settings: { deckListOnOpen: "all", showPreconDecks: true },
    store: { listSaves: () => (h.saves ? Promise.resolve(h.saves) : new Promise(() => undefined)) },
  }),
  deckStorage: () => ({ list: () => new Promise((resolve) => h.lists.push(resolve)) }),
}));
vi.mock("../../../../progression/progression.js", () => ({ refreshUnlocks: () => Promise.resolve(false) }));
vi.mock("../../../../view/player-stats-client.js", () => ({
  loadDeckCounts: async (saves: SaveMeta[], precons: readonly string[]) => {
    h.folds++;
    h.asked = { saves, precons };
    const insights = h.holdFolds ? await new Promise((resolve) => h.held.push(resolve)) : null;
    const { resultsHistoryOf } = await import("../../../../view/results-history.js");
    return { insights, results: resultsHistoryOf(saves, (id) => precons.includes(id)) };
  },
}));
vi.mock("../../../../view/deck-list-open.js", () => ({
  freshDeckVisit: (...args: unknown[]) => (
    h.visits.push(args),
    {
      deckList: null,
      focusPinned: false,
      fallbackSelection: null,
      filter: { text: "" },
      filtersExpanded: false,
    }
  ),
  readLastDeckList: () => null,
  keepDecksView: (view: unknown) => void h.kept.push(view),
  takeDecksView: () => h.taken,
}));
vi.mock("../../../../packs/pack-registry.js", () => ({
  onLoadedPacksChange: (listener: () => void) => (h.packs.push(listener), () => undefined),
}));
vi.mock("../../../../content/pool.js", async (original) => ({
  ...(await original<object>()),
  currentStarterDecks: () => h.precons,
}));
vi.mock("../../../../content/pool-spec.js", () => ({ poolSourceOf: () => null, poolSpecOf: () => null }));
vi.mock("../../../../dom/control-glyphs.js", () => ({
  ControlGlyphs: class {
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
vi.mock("../../../../scenes/decks/decks-debug.js", () => ({ installDecksDebug: () => undefined }));
vi.mock("../../../../scenes/decks/decks-pool-model.js", () => ({ poolDocumentSpec: {}, poolDocuments: () => [] }));
vi.mock("../../../../scenes/decks/decks-book.js", () => ({ DecksBook: class {} }));
vi.mock("../../../../scenes/decks/decks-actions.js", async () => {
  const { vi } = await import("vitest");
  return {
    DecksActions: class {
      readonly showPaneCard = vi.fn();
      readonly inspectCard = vi.fn();
      readonly refreshSheet = vi.fn();
      readonly handle = vi.fn();
      constructor(screen: ScreenHost, _st: unknown, _book: unknown, hooks: DecksHost) {
        h.actions.push({ screen, hooks, showPaneCard: this.showPaneCard });
      }
    },
  };
});
vi.mock("../../../../scenes/decks/decks-page-model.js", () => ({
  buildDecksPage: ({ st }: { st: { history: ResultsHistory | null } }) => {
    h.builds++;
    h.history = st.history;
    h.state = st as never;
    return {
      page: { list: { chips: [] }, cards: { foldable: false, chips: [] } },
      wide: true,
      deckIds: [],
      cards: [{ id: "c1" }, { id: "c2" }],
      selected: { deck: { source: { kind: "saved" } } },
      offer: null,
    };
  },
}));
// The page: a Lit element whose pool section is a virtual grid (its cards are stops with boxes of their own).
vi.mock("../../mc-decks-page/mc-decks-page.js", async () => {
  const { LitElement } = await import("lit");
  class FakeDecksPage extends LitElement {
    readonly grid = Object.assign(document.createElement("div"), {
      cellRect: (index: number) => ({ x: 0, y: index * 10, width: 10, height: 10 }),
      scrollToIndex: () => undefined,
    });
    protected override createRenderRoot(): HTMLElement {
      return this;
    }
    override connectedCallback(): void {
      super.connectedCallback();
      this.append(this.grid);
    }
    section(name: string): unknown {
      return name === "mc-decks-cards" ? { grid: this.grid } : null;
    }
  }
  if (!customElements.get("mc-decks-page")) customElements.define("mc-decks-page", FakeDecksPage);
  return {};
});

// happy-dom lays nothing out: the route's size comes from these, and its ResizeObserver is fired by hand.
const observers: (() => void)[] = [];
let width = 800;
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
  Object.defineProperty(HTMLElement.prototype, "clientHeight", { configurable: true, get: () => 600 });
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth;
  delete (HTMLElement.prototype as { clientHeight?: number }).clientHeight;
  document.body.replaceChildren();
  h.waiting.length = h.lists.length = h.actions.length = 0;
  h.builds = h.folds = 0;
  h.kept.length = h.visits.length = 0;
  h.taken = null;
  h.saves = h.history = null;
  h.packs.length = h.precons.length = 0;
  observers.length = 0;
});

const { McDecksRoute } = await import("../McDecksRoute.js");

function fakeScene() {
  const scene = {
    active: true,
    started: [] as string[],
    launched: [] as string[],
  };
  const phaser = {
    sys: { isActive: () => scene.active, settings: { key: "Decks" } },
    scene: {
      key: "Decks",
      isActive: () => false,
      launch: (key: string) => void scene.launched.push(key),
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
  const route = new McDecksRoute();
  shell.append(route);
  h.waiting.shift()!({ scene: phaser, data: {} });
  await flush();
  return { route, shell };
}

const resize = async (to: number): Promise<void> => {
  width = to;
  for (const fn of [...observers]) fn();
  await flush();
};

describe("McDecksRoute", () => {
  it("publishes no stops while it draws nothing, and the remounted page's stops press its own actions", async () => {
    const service = new FocusService(new FocusRingView());
    const { phaser } = fakeScene();
    await mount(service, phaser);
    const actions = h.actions[0]!;
    expect(service.focus("pool-card:c1")).toBe(true);
    expect(service.intent("activate")).toBe(true);
    expect(actions.showPaneCard).toHaveBeenCalledTimes(1);

    // A zero-size pass: the page is not drawn, so its virtual cards are no stops and press nothing.
    await resize(0);
    expect(service.focus("pool-card:c2")).toBe(false);
    expect(service.intent("activate")).toBe(false);
    expect(actions.showPaneCard).toHaveBeenCalledTimes(1);

    // Drawn again: a new page, whose own stops are published.
    await resize(800);
    expect(service.focus("pool-card:c2")).toBe(true);
    expect(service.intent("activate")).toBe(true);
    expect(actions.showPaneCard).toHaveBeenCalledTimes(2);
    expect(actions.showPaneCard).toHaveBeenLastCalledWith({ id: "c2" }, true);
    service.destroy();
  });

  it("leaves the next visit alone when a load or a press of the last one finishes after the player left", async () => {
    const service = new FocusService(new FocusRingView());
    const { scene, phaser } = fakeScene();
    const { route, shell } = await mount(service, phaser);
    const first = h.actions[0]!;
    const firstList = h.lists[0]!;
    // Leave, and come back: the same Phaser scene, a new visit.
    route.remove();
    await mount(service, phaser, shell);
    const builds = h.builds;
    // What the first visit had in flight now finishes.
    firstList([]);
    first.hooks.rebuild();
    first.screen.leave("Title");
    first.screen.launch("Inspect");
    await flush();
    expect(first.screen.alive()).toBe(false);
    expect(scene.started).toEqual([]);
    expect(scene.launched).toEqual([]);
    expect(h.builds).toBe(builds);
    // The new visit's own host still works.
    expect(h.actions[1]!.screen.alive()).toBe(true);
    h.actions[1]!.screen.leave("Title");
    expect(scene.started).toEqual(["Title"]);
    service.destroy();
  });

  it("the same element connected again watches its page with the new visit's pictures", async () => {
    const { PictureLeases } = await import("../../../../dom/picture-leases.js");
    const watch = vi.spyOn(PictureLeases.prototype, "watch");
    const service = new FocusService(new FocusRingView());
    const { phaser } = fakeScene();
    const { route, shell } = await mount(service, phaser);
    expect(watch).toHaveBeenCalledOnce();
    // mc-app reuses the element for the next visit; the page it drew is still its child.
    route.remove();
    shell.append(route);
    h.waiting.shift()!({ scene: phaser, data: {} });
    await flush();
    expect(watch).toHaveBeenCalledTimes(2);
    expect(watch.mock.contexts[1]).not.toBe(watch.mock.contexts[0]);
    watch.mockRestore();
    service.destroy();
  });

  it("counts a pack precon's campaign games once the pack loads, though the saves were read first (#1655)", async () => {
    h.saves = [
      {
        id: "g",
        status: "won",
        round: 3,
        updatedAt: 1,
        config: { scenarioId: "rhino", difficulty: "standard", players: [{ deck: [], deckId: "mod-precon" }] },
      } as unknown as SaveMeta,
    ];
    await mount(new FocusService(), fakeScene().phaser);
    // The redraw is on a timer (the loads that finish together share one).
    await vi.waitFor(() => expect(h.history?.decks[0]?.key).toEqual({ kind: "custom", deckId: "mod-precon" }));
    h.precons.push({ id: "mod-precon" });
    for (const loaded of h.packs) loaded();
    await vi.waitFor(() => expect(h.history?.decks[0]?.key).toEqual({ kind: "starter", starterDeckId: "mod-precon" }));
  });

  it("reads games and decks again when a sync lands (#1827)", async () => {
    const { emitSyncApplied } = await import("../../../../sync/sync-events.js");
    const game = {
      id: "g",
      status: "won",
      round: 3,
      config: { scenarioId: "rhino", players: [] },
    } as unknown as SaveMeta;
    h.saves = [game];
    await mount(new FocusService(), fakeScene().phaser);
    await vi.waitFor(() => expect(h.asked!.saves).toHaveLength(1));
    h.saves = [game, { ...game, id: "h" }];
    emitSyncApplied();
    expect(h.lists).toHaveLength(2);
    await vi.waitFor(() => expect(h.asked!.saves).toHaveLength(2));
  });

  it("counts again after a write, and says it is counting until the answer is in (#1827)", async () => {
    Object.assign(h, { holdFolds: true, held: [] });
    h.saves = [];
    await mount(new FocusService(), fakeScene().phaser);
    await vi.waitFor(() => expect(h.held).toHaveLength(1));
    expect(h.state?.counting).toBe(true);
    h.held[0]!("first");
    await vi.waitFor(() => expect(h.state).toMatchObject({ insights: "first", counting: false }));
    h.actions[0]!.hooks.recount();
    expect(h.state?.counting).toBe(true);
    h.held[1]!("second");
    await vi.waitFor(() => expect(h.state).toMatchObject({ insights: "second", counting: false }));
    h.holdFolds = false;
  });

  it("keeps the newer fold when an older one answers late (#1827)", async () => {
    Object.assign(h, { holdFolds: true, held: [] });
    h.saves = [];
    await mount(new FocusService(), fakeScene().phaser);
    for (const loaded of h.packs) loaded();
    h.held[1]!("newer");
    await vi.waitFor(() => expect(h.state?.insights).toBe("newer"));
    const builds = h.builds;
    h.held[0]!("older");
    await flush();
    expect(h.state?.insights).toBe("newer");
    expect(h.builds).toBe(builds);
    h.holdFolds = false;
  });

  it("is still counting when a count of the saves before a sync ends first (#1827)", async () => {
    const { emitSyncApplied } = await import("../../../../sync/sync-events.js");
    Object.assign(h, { holdFolds: true, held: [] });
    h.saves = [];
    await mount(new FocusService(), fakeScene().phaser);
    await vi.waitFor(() => expect(h.held).toHaveLength(1));
    // The sync's saves are slow to read: neither the count running nor one asked for meanwhile is theirs.
    h.saves = null;
    emitSyncApplied();
    for (const loaded of h.packs) loaded();
    h.held[0]!("older");
    await flush();
    expect(h.state).toMatchObject({ counting: true });
    expect(h.held).toHaveLength(1);
    h.holdFolds = false;
  });

  it("lets a copy waiting for the count go on, once it is in or the player left (#1827)", async () => {
    Object.assign(h, { holdFolds: true, held: [] });
    h.saves = [];
    const { route } = await mount(new FocusService(), fakeScene().phaser);
    await vi.waitFor(() => expect(h.held).toHaveLength(1));
    const went: string[] = [];
    void h.state!.counted().then(() => went.push("counted"));
    await flush();
    expect(went).toEqual([]);
    h.held[0]!("first");
    await vi.waitFor(() => expect(went).toEqual(["counted"]));
    h.actions[0]!.hooks.recount();
    void h.state!.counted().then(() => went.push("left"));
    route.remove();
    await vi.waitFor(() => expect(went).toEqual(["counted", "left"]));
    h.holdFolds = false;
  });

  it("allocates nothing when the hand-off resolves and the page goes before its continuation runs", async () => {
    const { phaser } = fakeScene();
    const route = new McDecksRoute();
    document.body.append(route);
    // The scene hands the visit over, and in the same tick the page is removed (a restart, or another route).
    h.waiting.shift()!({ scene: phaser, data: {} });
    route.remove();
    await flush();
    expect(h.actions).toEqual([]);
    expect(h.lists).toEqual([]);
    expect(h.builds).toBe(0);
    expect(observers).toEqual([]);
  });
});

describe("the deck list kept for Back (#1348)", () => {
  it("keeps the list as it stands when the page goes, and opens the next visit on the kept one", async () => {
    const { phaser } = fakeScene();
    const kept = { deckList: "build", filter: { text: "spider" }, filtersExpanded: true, selectedDeckId: "mine" };
    h.taken = kept;
    const { route } = await mount(new FocusService(new FocusRingView()), phaser);
    expect(h.visits[0]?.[4]).toBe(kept);
    // No deck asked for (Back from Player stats): the kept selection is asked for, so it survives the saved decks
    // arriving after the first draw (Codex on #1349).
    expect(h.visits[0]?.[0]).toBe("mine");
    route.remove();
    expect(h.kept).toEqual([{ deckList: null, filter: { text: "" }, filtersExpanded: false, selectedDeckId: "mine" }]);
  });
});
