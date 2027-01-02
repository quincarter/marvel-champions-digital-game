import { SignalWatcher } from "@lit-labs/signals";
import { html, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import "../mc-decks-page/mc-decks-page.js";
import type { McDecksPage } from "../mc-decks-page/McDecksPage.js";
import type { DecksEvent } from "../../../components/decks/decks.types.js";
import { currentStarterDecks } from "../../../content/pool.js";
import { carriesOf } from "../../../view/deck-lineage.js";
import { liveDecksOf } from "../../../view/live-decks.js";
import { poolSourceOf, poolSpecOf } from "../../../content/pool-spec.js";
import { artLanguageNow } from "../../../art/art-source.js";
import { ControlGlyphs } from "../../../dom/control-glyphs.js";
import { bindStopFocus } from "../../../dom/element-stops.js";
import { settleElements } from "../../../dom/element-settle.js";
import { visitFrame } from "../../../dom/visit-frame.js";
import { onArtChange, onLanguageChange } from "../../../language-change.js";
import type { SaveMeta } from "../../../engine/game-storage.js";
import { onLoadedPacksChange } from "../../../packs/pack-registry.js";
import { refreshUnlocks } from "../../../progression/progression.js";
import { McRoutePage } from "../../../router/route-page.js";
import type { RouteVisit } from "../../../router/route-visit.js";
import { DecksActions } from "../../../scenes/decks/decks-actions.js";
import { DecksBook } from "../../../scenes/decks/decks-book.js";
import { installDecksDebug } from "../../../scenes/decks/decks-debug.js";
import { buildDecksPage, type PageBuild } from "../../../scenes/decks/decks-page-model.js";
import { poolDocumentSpec, poolDocuments } from "../../../scenes/decks/decks-pool-model.js";
import { whenDecksVisit, type DecksVisit } from "../../../scenes/decks.js";
import { SCENES } from "../../../scenes/keys.js";
import { PAGE_LIVE_EVENT, pageHeld } from "../../../services/overlay-layer.js";
import { FocusStopsController } from "../../../services/focus/focus-stops.js";
import type { FocusHandlers } from "../../../services/focus/focus-service.js";
import { hostOfScene, visitScreenHost, type ScreenHost } from "../../../services/screen-host.js";
import { appSession, deckStorage } from "../../../session.js";
import { onSyncApplied } from "../../../sync/sync-events.js";
import { latestOnly } from "../../../view/latest-only.js";
import { DecksStore } from "../../../shared/stores/decks.store.js";
import { PageFade } from "../../../ui/page-fade.js";
import { CardPoolSearch } from "../../../view/card-pool-search.js";
import { freshDeckVisit, keepDecksView, readLastDeckList, takeDecksView } from "../../../view/deck-list-open.js";
import { DeckSearchClient, POOL_WORKER_IDLE_MS } from "../../../view/deck-search-client.js";
import { PoolClient } from "../../../view/pool-client.js";
import { loadDeckInsights } from "../../../view/player-stats-client.js";
import { readDeckAssignments, resolveDeckAssignments } from "../../../platform/deck-assignments.js";
import { resultsHistoryOf } from "../../../view/results-history.js";
import { installFocusHooks, revealStopIn } from "../../../services/focus/focus-hooks.js";
import { decksFocusHandlers, decksStopsOf, type DecksStops } from "./decks-route-focus.js";

/** How long a finished load waits for the others before the screen draws again. */
const REBUILD_COALESCE_MS = 40;

/**
 * # Decks & Collection route
 * The Decks screen as a routed page: a signal watcher over `DecksStore` (the screen state with one revision signal) that draws
 * `mc-decks-page` from the same engine view models the scene used (`scenes/decks/`), and wires the page focus service, the card
 * hover (the shell's `HoverService` hears the page's `mc-card-hover` events), Inspect and the workers. `scenes/decks.ts` is now
 * only the scene identity; presses leave and launch overlays through the scene (`ScreenHost`), so the fades, the platform Back
 * and the scene-keyed machinery keep working unchanged. The pool worker contracts (`PoolClient`: request generations,
 * snapshots, pending rules) are untouched: this page only constructs and destroys the clients, as the scene did.
 *
 * @element mc-decks-route
 */
export class McDecksRoute extends SignalWatcher(McRoutePage) {
  static override properties: PropertyDeclarations = { size: { state: true }, ready: { state: true } };

  declare size: { width: number; height: number };
  declare ready: boolean;

  // No page drawn (a zero-size pass, or not started): no stops and no handlers are published.
  readonly #focus = new FocusStopsController(this, () =>
    this.#stops ? { stops: this.#stops.stops, handlers: this.#handlers } : null,
  );
  #host: ScreenHost | null = null;
  #store: DecksStore | null = null;
  #book: DecksBook | null = null;
  #actions: DecksActions | null = null;
  #glyphs: ControlGlyphs | null = null;
  #fade: PageFade | null = null;
  #build: PageBuild | null = null;
  #stops: DecksStops | null = null;
  #handlers: FocusHandlers = {};
  #pendingFocus: string | null = null;
  /** Coalesces the loads that finish together into one redraw (`#start`'s `queueRebuild`). */
  #rebuildQueued = false;
  #wiring = 0;
  #watched: McDecksPage | null = null;

  constructor() {
    super();
    this.size = { width: 0, height: 0 };
    this.ready = false;
  }

  protected override createRenderRoot(): HTMLElement {
    return this;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    Object.assign(this.style, { position: "absolute", inset: "0", display: "block", overflow: "hidden" });
    this.dataset.scene = SCENES.decks;
    // Each connect is a new visit with a store of its own: the page mc-app's reused element still holds is watched again by
    // this visit's pictures.
    this.#watched = null;
    this.ready = false;
    this.#fade = new PageFade(this);
    const visit = this.visit;
    // The owned continuation: a hand-off that lands after the page left (or restarted) is dropped in the same tick.
    visit.then(whenDecksVisit(), (screen) => this.#start(screen, visit));
  }

  override disconnectedCallback(): void {
    // Ends this visit: its timers, listeners and awaits stop, and its screen host neither leaves nor launches any more.
    super.disconnectedCallback();
    this.#dropStops();
    this.#rebuildQueued = false;
    const st = this.#store?.st;
    if (st) {
      // The list as the player left it: Back from Deck check, the builder or Player stats puts it back (#1348).
      // The title screen forgets it, so a visit from there opens as the "Deck list on open" setting says.
      keepDecksView({
        deckList: st.deckList,
        filter: st.filter,
        filtersExpanded: st.filtersExpanded,
        selectedDeckId: st.selectedDeckId,
      });
      st.deckSearch.destroy();
      st.poolClient?.destroy();
      st.poolSearch.destroy();
      st.pictures.dispose();
    }
    this.#glyphs?.dispose();
    this.#host = null;
    this.#store = null;
    this.#fade?.destroy();
    this.#fade = null;
  }

  /** The stops go and a settle in flight is dropped: nothing of a page no longer drawn can be pressed. */
  #dropStops(): void {
    this.#wiring++;
    this.#stops = null;
    this.#handlers = {};
    this.#focus.clear();
  }

  #start(screen: DecksVisit, visit: RouteVisit): void {
    // Nothing is allocated (a store, picture leases, search workers, a ResizeObserver) for a visit that is already over.
    if (!visit.alive || !this.isConnected || this.visit !== visit) return;
    const { scene, data } = screen;
    // Everything this visit starts answers to it: a load or a press finishing after the player left touches nothing.
    const host = visitScreenHost(hostOfScene(scene), visit);
    this.#host = host;
    const alive = (): boolean => host.alive();
    const rebuild = (): void => {
      if (visit.alive) this.#rebuild();
    };
    // One redraw for the loads that finish together (saved decks, unlocks, saves, a worker statuses): each used to redraw the whole screen on its own (#226).
    const queueRebuild = (): void => {
      if (this.#rebuildQueued || !visit.alive) return;
      this.#rebuildQueued = true;
      visit.setTimeout(() => {
        this.#rebuildQueued = false;
        this.#rebuild();
      }, REBUILD_COALESCE_MS);
    };
    const store = new DecksStore();
    this.#store = store;
    const st = store.st;
    // Back from one of this screen's own screens: the list as the player left it (#1348), taken once. With no deck
    // asked for (Player stats, a builder left unsaved), the deck that was selected is asked for, so it is selected
    // again once the saved decks load rather than replaced by the first row of the first draw (Codex on #1349).
    const kept = takeDecksView();
    st.data = !data.focusDeckId && kept?.selectedDeckId ? { ...data, focusDeckId: kept.selectedDeckId } : data;
    // Title only sends a message here when a deck could not be seated.
    st.status = data.message ? { text: data.message, tone: "error" } : null;
    st.selectedDeckId = st.data.focusDeckId ?? null;
    // Sent to import a deck (Take your seats' Tinkerer, #1558): the box opens on its field, with focus in it.
    if (data.openImport) {
      st.importExportOpen = data.openImport;
      this.#pendingFocus = `${data.openImport}-field`;
    }
    // One worker holds the pool and the search documents: the card search ranks in it, and the pool, verdicts and
    // suggestions come from it.
    const poolWorker = new DeckSearchClient(undefined, POOL_WORKER_IDLE_MS);
    st.poolSearch = new CardPoolSearch(
      {
        alive,
        language: () => artLanguageNow(),
        documents: () => poolDocuments(st),
        documentSpec: poolDocumentSpec,
        onChange: () => {
          st.poolTop += 1;
          rebuild();
        },
      },
      poolWorker,
    );
    st.poolClient = new PoolClient(
      poolWorker,
      { spec: () => poolSpecOf(false), source: () => poolSourceOf(() => false) },
      () => {
        if (alive()) queueRebuild();
      },
    );
    st.poolClient.start();
    // A deck asked for by id (just saved, or sent here) is looked for in every list, so it is never filtered
    // away; coming back from one of this screen's own screens puts the list, search and chips back (#1348).
    const settings = appSession().settings;
    const open = freshDeckVisit(
      st.data.focusDeckId,
      settings.deckListOnOpen,
      readLastDeckList(),
      settings.showPreconDecks,
      kept,
    );
    st.deckList = open.deckList;
    st.filter = open.filter;
    st.filtersExpanded = open.filtersExpanded;
    st.focusPinned = open.focusPinned;
    st.fallbackSelection = open.fallbackSelection;
    this.#book = new DecksBook(st, { queueRebuild, rebuild, isActive: alive });
    this.#actions = new DecksActions(host, st, this.#book, {
      rebuild,
      focusKey: (key) => {
        if (visit.alive) this.#pendingFocus = key;
      },
      tabsShown: () => this.#build !== null && !this.#build.wide,
      isActive: alive,
      later: (fn) => void visit.setTimeout(fn, 0),
    });
    this.#glyphs = new ControlGlyphs(
      {
        now: () => performance.now(),
        nextFrame: (fn) => void visitFrame(visit, fn),
        cancelFrame: () => undefined,
        onEnd: (fn) => visit.add(fn),
        offEnd: () => undefined,
      },
      rebuild,
    );
    this.#measure();
    const resize = new ResizeObserver(() => this.#measure());
    resize.observe(this);
    visit.add(() => resize.disconnect());
    // The screen's own fade: a camera fade-out (goToScreen) is mirrored over the page for the same length and colour.
    const camera = scene.cameras.main;
    const fadeOut = (_c: unknown, _e: unknown, duration: number, r: number, g: number, b: number): void =>
      this.#fade?.out(duration, { r, g, b });
    camera.on("camerafadeoutstart", fadeOut);
    visit.add(() => camera.off("camerafadeoutstart", fadeOut));
    // The saves, kept so that a pack loading after them can count its precons' games (a reload on this page).
    let saves: readonly SaveMeta[] | null = null;
    const foldHistory = (): void => {
      if (!saves) return;
      const precons = new Set(currentStarterDecks().map((deck) => deck.id as string));
      const isLive = liveDecksOf(st.savedDecks ?? [], [...precons]);
      const stored = readDeckAssignments();
      st.history = resultsHistoryOf(saves, (id) => precons.has(id), {
        assigned: resolveDeckAssignments(stored, isLive),
        carries: carriesOf(st.savedDecks ?? [], stored, isLive),
      });
    };
    // Each read is numbered: one asked for again makes an older one still running stale.
    const folds = latestOnly();
    const deckReads = latestOnly();
    const saveReads = latestOnly();
    const readInsights = (listed: readonly SaveMeta[]): void => {
      const isLatest = folds.next();
      visit.then(
        loadDeckInsights(listed),
        (insights) => {
          if (!alive() || !isLatest()) return;
          st.insights = insights;
          queueRebuild();
        },
        () => undefined,
      );
    };
    const readDecks = (): void => {
      const isLatest = deckReads.next();
      visit.then(deckStorage().list(), (decks) => {
        if (!alive() || !isLatest()) return;
        st.savedDecks = decks;
        // The saves may have been read first: games moved to a deck are counted once the decks are known (#1827).
        foldHistory();
        queueRebuild();
      });
    };
    const readSaves = (): void => {
      const isLatest = saveReads.next();
      visit.then(
        appSession().store.listSaves(),
        (listed) => {
          if (!alive() || !isLatest()) return;
          saves = listed;
          foldHistory();
          queueRebuild();
          readInsights(listed);
        },
        () => undefined,
      );
    };
    // A pack loaded or removed can change which deck moved games count in (#1827).
    const recount = (): void => {
      if (!alive()) return;
      foldHistory();
      if (saves) readInsights(saves);
      rebuild();
    };
    visit.add(onLoadedPacksChange(recount));
    // A sync brings in games and decks too: both are read again before they are counted.
    visit.add(
      onSyncApplied(() => {
        if (!alive()) return;
        readDecks();
        readSaves();
      }),
    );
    visit.add(onArtChange(() => alive() && rebuild()));
    visit.add(onLanguageChange(() => alive() && rebuild()));
    visit.listen(window, PAGE_LIVE_EVENT, () => this.requestUpdate());
    // Real DOM focus on a stop (a screen reader, a key) moves the route there too.
    visit.add(bindStopFocus(this, (key) => void this.#focus.focus(key)));
    // A press-and-hold on a card picture opens Inspect.
    visit.listen(this, "mc-card-inspect", (event) => {
      const { cardId, face } = (event as CustomEvent<{ cardId: string; face?: unknown }>).detail;
      host.launch(SCENES.inspect, { card: { cardId, face: face ?? { kind: "hero" } } });
    });
    rebuild();
    readDecks();
    // A community deck is offered only when its hero and cards are open; the wins that decide that load here.
    visit.then(refreshUnlocks(), (changed) => {
      if (changed && alive()) queueRebuild();
    });
    readSaves();
    // The screen shows at once on the void's fade (a Phaser screen fades in the same way).
    this.ready = true;
    this.#fade?.in();
  }

  #measure(): void {
    const { clientWidth: width, clientHeight: height } = this;
    if (width !== this.size.width || height !== this.size.height) this.size = { width, height };
  }

  /** Draws again, now. */
  #rebuild(): void {
    this.#store?.changed();
  }

  protected override render(): TemplateResult | typeof nothing {
    const store = this.#store;
    const book = this.#book;
    const glyphs = this.#glyphs;
    const actions = this.#actions;
    if (!store || !book || !glyphs || !actions || this.size.width === 0) return nothing;
    // Tracked: the page draws again when the store says something changed.
    void store.revision;
    const st = store.st;
    st.pictures.begin();
    actions.refreshSheet();
    const built = buildDecksPage({ st, book, glyphs, width: this.size.width, height: this.size.height });
    this.#build = built;
    return html`<mc-decks-page
      style="position:absolute;inset:0"
      .model=${built.page}
      @mc-decks=${(event: CustomEvent<DecksEvent>) => actions.handle(event.detail)}
    ></mc-decks-page>`;
  }

  protected override updated(): void {
    const page = this.querySelector<McDecksPage>("mc-decks-page");
    const store = this.#store;
    const build = this.#build;
    const actions = this.#actions;
    const host = this.#host;
    // Nothing drawn (a zero-width pass): the last page's stops, which press its actions, go with it.
    if (!page) return this.#dropStops();
    if (!store || !build || !actions || !host) return;
    // A page drawn nothing (a zero-width pass) and then again is a new element: its image retry is wired as the first was.
    if (this.#watched !== page) {
      this.#watched = page;
      store.st.pictures.watch(page);
    }
    const turn = ++this.#wiring;
    const visit = this.visit;
    // After the page's own parts have rendered: the stops are read off its `data-stop` controls.
    void settleElements(page, () => turn === this.#wiring && visit.alive && page.isConnected).then((settled) => {
      // Under an overlay the page is inert and none of its controls is a stop: keep the stops it had until it is live again.
      if (!settled || turn !== this.#wiring || pageHeld(this)) return;
      const st = store.st;
      st.pictures.end();
      this.#stops = decksStopsOf({ page, build, st, actions });
      const byKey = new Map(this.#stops.stops.map((stop) => [stop.id, stop]));
      this.#handlers = decksFocusHandlers(this.#stops.order, {
        host,
        page: () => page,
        st: () => st,
        build: () => this.#build,
        actions: () => actions,
        stops: () => byKey,
        rebuild: () => this.#rebuild(),
        activateKey: (key) => byKey.get(key)?.activate?.(),
        hasStop: (key) => byKey.has(key),
      });
      this.#focus.set(this.#stops.stops, this.#handlers);
      const key = this.#pendingFocus;
      if (key !== null) {
        this.#pendingFocus = null;
        this.#focus.focus(key);
      }
      if (__MC_TEST_HOOKS__)
        installFocusHooks(SCENES.decks, {
          focused: () => this.#focus.focused,
          routes: () => [...(this.#stops?.boxes() ?? new Map())].map(([key, rect]) => ({ key, rect })),
          reveal: (key) => revealStopIn(this.#stops?.stops ?? [], key),
        });
      installDecksDebug({
        boxes: () => this.#stops?.boxes() ?? new Map(),
        build: () => this.#build,
        status: () => st.status,
        hoverShown: () => (window as unknown as { __mcPageHover?: () => string | null }).__mcPageHover?.() ?? null,
        selectedId: () => st.selectedDeckId,
      });
    });
  }
}

if (!customElements.get("mc-decks-route")) customElements.define("mc-decks-route", McDecksRoute);

declare global {
  interface HTMLElementTagNameMap {
    "mc-decks-route": McDecksRoute;
  }
}
