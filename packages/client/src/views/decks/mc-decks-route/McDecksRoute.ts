import { SignalWatcher } from "@lit-labs/signals";
import { html, LitElement, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import "../mc-decks-page/mc-decks-page.js";
import type { McDecksPage } from "../mc-decks-page/McDecksPage.js";
import type { DecksEvent } from "../../../components/decks/decks.types.js";
import { poolSourceOf, poolSpecOf } from "../../../content/pool-spec.js";
import { artLanguageNow } from "../../../art/art-source.js";
import { ControlGlyphs } from "../../../dom/control-glyphs.js";
import { bindStopFocus } from "../../../dom/element-stops.js";
import { settleElements } from "../../../dom/element-settle.js";
import { onArtChange, onLanguageChange } from "../../../language-change.js";
import { onLoadedPacksChange } from "../../../packs/pack-registry.js";
import { refreshUnlocks } from "../../../progression/progression.js";
import { DecksActions } from "../../../scenes/decks/decks-actions.js";
import { DecksBook } from "../../../scenes/decks/decks-book.js";
import { installDecksDebug } from "../../../scenes/decks/decks-debug.js";
import { buildDecksPage, type PageBuild } from "../../../scenes/decks/decks-page-model.js";
import { poolDocumentSpec, poolDocuments } from "../../../scenes/decks/decks-pool-model.js";
import { whenDecksVisit, type DecksVisit } from "../../../scenes/decks.js";
import { SCENES } from "../../../scenes/keys.js";
import { PAGE_LIVE_EVENT } from "../../../services/overlay-layer.js";
import { FocusStopsController } from "../../../services/focus/focus-stops.js";
import type { FocusHandlers } from "../../../services/focus/focus-service.js";
import { hostOfScene, type ScreenHost } from "../../../services/screen-host.js";
import { appSession, deckStorage } from "../../../session.js";
import { DecksStore } from "../../../shared/stores/decks.store.js";
import { PageFade } from "../../../ui/page-fade.js";
import { CardPoolSearch } from "../../../view/card-pool-search.js";
import { freshDeckVisit, readLastDeckList } from "../../../view/deck-list-open.js";
import { DeckSearchClient, POOL_WORKER_IDLE_MS } from "../../../view/deck-search-client.js";
import { PoolClient } from "../../../view/pool-client.js";
import { loadDeckInsights } from "../../../view/player-stats-client.js";
import { resultsHistoryOf } from "../../../view/results-history.js";
import { installFocusHooks } from "../../../services/focus/focus-hooks.js";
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
export class McDecksRoute extends SignalWatcher(LitElement) {
  static override properties: PropertyDeclarations = { size: { state: true }, ready: { state: true } };

  declare size: { width: number; height: number };
  declare ready: boolean;

  readonly #focus = new FocusStopsController(this, () => ({
    stops: this.#stops?.stops ?? [],
    handlers: this.#handlers,
  }));
  #visit: DecksVisit | null = null;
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
  #rebuildTimer: ReturnType<typeof setTimeout> | null = null;
  #end: (() => void)[] = [];
  #resize: ResizeObserver | null = null;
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
    this.#fade = new PageFade(this);
    void whenDecksVisit().then((visit) => {
      if (this.isConnected) this.#start(visit);
    });
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    for (const fn of this.#end.splice(0).reverse()) fn();
    if (this.#rebuildTimer !== null) clearTimeout(this.#rebuildTimer);
    this.#rebuildTimer = null;
    const st = this.#store?.st;
    if (st) {
      st.deckSearch.destroy();
      st.poolClient?.destroy();
      st.poolSearch.destroy();
      st.pictures.dispose();
    }
    this.#glyphs?.dispose();
    this.#visit = null;
    this.#store = null;
    this.#fade?.destroy();
    this.#fade = null;
  }

  #start(visit: DecksVisit): void {
    this.#visit = visit;
    const scene = visit.scene;
    const host = hostOfScene(scene);
    this.#host = host;
    const alive = (): boolean => this.isConnected && this.#visit === visit && scene.sys.isActive();
    const store = new DecksStore();
    this.#store = store;
    const st = store.st;
    st.data = visit.data;
    // Title only sends a message here when a deck could not be seated.
    st.status = visit.data.message ? { text: visit.data.message, tone: "error" } : null;
    st.selectedDeckId = visit.data.focusDeckId ?? null;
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
          this.#rebuild();
        },
      },
      poolWorker,
    );
    st.poolClient = new PoolClient(
      poolWorker,
      { spec: () => poolSpecOf(false), source: () => poolSourceOf(() => false) },
      () => {
        if (alive()) this.#queueRebuild();
      },
    );
    st.poolClient.start();
    // A deck asked for by id (just saved, or sent here) is looked for in every list, so it is never filtered away.
    const settings = appSession().settings;
    const open = freshDeckVisit(
      visit.data.focusDeckId,
      settings.deckListOnOpen,
      readLastDeckList(),
      settings.showPreconDecks,
    );
    st.deckList = open.deckList;
    st.focusPinned = open.focusPinned;
    st.fallbackSelection = open.fallbackSelection;
    this.#book = new DecksBook(st, {
      queueRebuild: () => this.#queueRebuild(),
      rebuild: () => this.#rebuild(),
      isActive: alive,
    });
    this.#actions = new DecksActions(host, st, this.#book, {
      rebuild: () => this.#rebuild(),
      focusKey: (key) => {
        this.#pendingFocus = key;
      },
      tabsShown: () => this.#build !== null && !this.#build.wide,
      isActive: alive,
    });
    this.#glyphs = new ControlGlyphs(
      {
        now: () => performance.now(),
        nextFrame: (fn) => void requestAnimationFrame(() => fn()),
        cancelFrame: () => undefined,
        onEnd: (fn) => void this.#end.push(fn),
        offEnd: () => undefined,
      },
      () => this.#rebuild(),
    );
    this.#measure();
    this.#resize = new ResizeObserver(() => this.#measure());
    this.#resize.observe(this);
    this.#end.push(() => this.#resize?.disconnect());
    // The screen's own fade: a camera fade-out (goToScreen) is mirrored over the page for the same length and colour.
    const camera = scene.cameras.main;
    const fadeOut = (_c: unknown, _e: unknown, duration: number, r: number, g: number, b: number): void =>
      this.#fade?.out(duration, { r, g, b });
    camera.on("camerafadeoutstart", fadeOut);
    this.#end.push(() => camera.off("camerafadeoutstart", fadeOut));
    this.#end.push(onLoadedPacksChange(() => alive() && this.#rebuild()));
    this.#end.push(onArtChange(() => alive() && this.#rebuild()));
    this.#end.push(onLanguageChange(() => alive() && this.#rebuild()));
    const live = (): void => this.requestUpdate();
    window.addEventListener(PAGE_LIVE_EVENT, live);
    this.#end.push(() => window.removeEventListener(PAGE_LIVE_EVENT, live));
    // Real DOM focus on a stop (a screen reader, a key) moves the route there too.
    this.#end.push(bindStopFocus(this, (key) => void this.#focus.focus(key)));
    // A press-and-hold on a card picture opens Inspect.
    const inspect = (event: Event): void => {
      const { cardId, face } = (event as CustomEvent<{ cardId: string; face?: unknown }>).detail;
      host.launch(SCENES.inspect, { card: { cardId, face: face ?? { kind: "hero" } } });
    };
    this.addEventListener("mc-card-inspect", inspect);
    this.#end.push(() => this.removeEventListener("mc-card-inspect", inspect));
    this.#rebuild();
    void deckStorage()
      .list()
      .then((decks) => {
        if (!alive()) return;
        st.savedDecks = decks;
        this.#queueRebuild();
      });
    // A community deck is offered only when its hero and cards are open; the wins that decide that load here.
    void refreshUnlocks().then((changed) => {
      if (changed && alive()) this.#queueRebuild();
    });
    void appSession()
      .store.listSaves()
      .then((saves) => {
        if (!alive()) return;
        st.history = resultsHistoryOf(saves);
        this.#queueRebuild();
        return loadDeckInsights(saves).then((insights) => {
          if (!alive()) return;
          st.insights = insights;
          this.#queueRebuild();
        });
      })
      .catch(() => undefined);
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

  /** One redraw for the loads that finish together (saved decks, unlocks, saves, a worker statuses): each used to redraw the whole screen on its own (#226). */
  #queueRebuild(): void {
    if (this.#rebuildTimer !== null) return;
    this.#rebuildTimer = setTimeout(() => {
      this.#rebuildTimer = null;
      if (this.isConnected) this.#rebuild();
    }, REBUILD_COALESCE_MS);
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
    if (!page || !store || !build || !actions || !host) return;
    // A page drawn nothing (a zero-width pass) and then again is a new element: its image retry is wired as the first was.
    if (this.#watched !== page) {
      this.#watched = page;
      store.st.pictures.watch(page);
    }
    const turn = ++this.#wiring;
    // After the page's own parts have rendered: the stops are read off its `data-stop` controls.
    void settleElements(page, () => turn === this.#wiring && this.isConnected).then((settled) => {
      // Under an overlay the page is inert and none of its controls is a stop: keep the stops it had until it is live again.
      if (!settled || this.closest("[inert]")) return;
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
