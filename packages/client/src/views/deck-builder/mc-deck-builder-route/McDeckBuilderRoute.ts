import { SignalWatcher } from "@lit-labs/signals";
import { html, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import "@mc/ui";
import "../mc-deck-builder-page/mc-deck-builder-page.js";
import type { McDeckBuilderPage } from "../mc-deck-builder-page/mc-deck-builder-page.js";
import type { AnyCard } from "@mc/content";
import { artLanguageNow } from "../../../art/art-source.js";
import { campaignPool } from "../../../content/campaign-pool.js";
import { BUILDER_EVENT, BUILDER_RENDERED } from "../../../components/deck-builder/shared/deck-builder-events.types.js";
import { ControlGlyphs } from "../../../dom/control-glyphs.js";
import { bindStopFocus } from "../../../dom/element-stops.js";
import { settleElements } from "../../../dom/element-settle.js";
import { visitFrame } from "../../../dom/visit-frame.js";
import { PictureLeases } from "../../../dom/picture-leases.js";
import { onArtChange, onLanguageChange } from "../../../language-change.js";
import { onLoadedPacksChange } from "../../../packs/pack-registry.js";
import { onSyncApplied } from "../../../sync/sync-events.js";
import { latestOnly } from "../../../view/latest-only.js";
import { deckBuilderView, rememberDeckBuilderView } from "../../../platform/deck-builder-view.js";
import { isStartAbandoned } from "../../../router/cancelled-starts.js";
import { McRoutePage } from "../../../router/route-page.js";
import { pageFailed, pageReady } from "../../../router/start-acks.js";
import type { RouteVisit } from "../../../router/route-visit.js";
import { BuilderActions } from "../../../scenes/deck-builder/builder-actions.js";
import type { BuilderHost } from "../../../scenes/deck-builder/builder-host.js";
import { pageModel } from "../../../scenes/deck-builder/builder-model.js";
import { newBuilderDeck } from "../../../scenes/deck-builder/builder-start.js";
import { BuilderPictures } from "../../../scenes/deck-builder/builder-pictures.js";
import { buildStops, type StopsResult } from "../../../scenes/deck-builder/builder-stops.js";
import type { ModelEnv } from "../../../scenes/deck-builder/model-env.js";
import {
  identities,
  poolDocumentSpec,
  poolDocuments,
  setCampaignMode,
  withLockedPacks,
} from "../../../scenes/deck-builder/pool-data.js";
import { myPacksPref } from "../../../progression/my-packs.js";
import {
  whenDeckBuilderVisit,
  type DeckBuilderSceneData,
  type DeckBuilderVisit,
} from "../../../scenes/deck-builder.js";
import { SCENES } from "../../../scenes/keys.js";
import { appSession, deckStorage } from "../../../session.js";
import { cardSizeFactor } from "../../../settings.js";
import { installFocusHooks, revealStopIn } from "../../../services/focus/focus-hooks.js";
import { FocusStopsController } from "../../../services/focus/focus-stops.js";
import type { FocusHandlers } from "../../../services/focus/focus-service.js";
import { PAGE_LIVE_EVENT, pageHeld } from "../../../services/overlay-layer.js";
import { hostOfScene, visitScreenHost, type ScreenHost } from "../../../services/screen-host.js";
import { DeckBuilderStore } from "../../../shared/stores/deck-builder.store.js";
import { surface } from "../../../tokens.js";
import { cssOf } from "../../../ui/theme.js";
import { isDesktopType } from "../../../ui/desktop-type.js";
import { PageFade } from "../../../ui/page-fade.js";
import { editableDeckOf, identityOptions } from "../../../view/deck-builder-model.js";
import { deckBuilderRowSizes } from "../../../view/deck-builder-rows.js";
import { startTab } from "../../../view/deck-builder-tabs.js";
import { CardPoolSearch } from "../../../view/card-pool-search.js";
import { DeckSearchClient, POOL_WORKER_IDLE_MS } from "../../../view/deck-search-client.js";
import { formFactorFor } from "../../../view/layout.js";
import { historyKeyOf } from "../../../view/deck-history.js";
import { readDeckHistory } from "../../../view/deck-history-now.js";
import { lineageOf } from "../../../view/deck-lineage.js";
import { loadDeckInsights } from "../../../view/player-stats-client.js";
import { t } from "../../../i18n/translate.js";
import { BuilderScrolls } from "./builder-scrolls.js";
import { builderFocusHandlers, builderOverlayUp } from "./deck-builder-route-focus.js";

/** Below this, the three-column desktop split doesn't have room to breathe and the page stacks into one column instead. */
const WIDE_MIN_WIDTH = 1000;
/** Under this height the narrow layout folds the pool's filters behind the Filters chip, as a phone does. */
const FOLD_FILTERS_BELOW_HEIGHT = 700;

/** Leaves the builder for where it would have returned (a campaign's screen, the opener's, or Decks). */
function leaveFor(screen: ScreenHost, data: DeckBuilderSceneData): void {
  const back = data.campaign?.returnTo ?? data.returnTo;
  screen.leave(back?.key ?? SCENES.decks, back?.data ?? {});
}

/**
 * # Deck builder route
 * The deck builder as a routed page: a signal watcher over `DeckBuilderStore` (the builder's state with one revision signal)
 * that draws `mc-deck-builder-page` from the same engine view models the scene used (`scenes/deck-builder/builder-model.ts`),
 * and wires the page focus service (its stops: `builder-stops.ts`), the card hover (the shell's `HoverService` hears the
 * page's `mc-card-hover` events), Inspect and the workers. `scenes/deck-builder.ts` is now only the scene identity; presses
 * leave and launch the sheets through the scene (`ScreenHost`), so the fades, the platform Back and the scene-keyed
 * machinery keep working unchanged. `BuilderState` and the pool worker contracts (`PoolClient`: request generations, input
 * snapshots, pending rules, the verdict grace; the synchronous Add / Remove refusals) are untouched: this page only
 * constructs and destroys the clients, as the scene did.
 *
 * The sheets stay overlay scenes (Inspect, the search cheat sheet, the pack and wave picker, the aspect lesson).
 *
 * @element mc-deck-builder-route
 */
export class McDeckBuilderRoute extends SignalWatcher(McRoutePage) {
  static override properties: PropertyDeclarations = { size: { state: true }, ready: { state: true } };

  declare size: { width: number; height: number };
  declare ready: boolean;

  // No page drawn (a zero-size pass, or not started): no stops and no handlers are published.
  readonly #focus = new FocusStopsController(this, () =>
    this.#stops ? { stops: this.#stops.stops, handlers: this.#handlers } : null,
  );
  #host: ScreenHost | null = null;
  #store: DeckBuilderStore | null = null;
  #actions: BuilderActions | null = null;
  #glyphs: ControlGlyphs | null = null;
  #fade: PageFade | null = null;
  #pictures: BuilderPictures | null = null;
  #leases = new PictureLeases();
  #rows = deckBuilderRowSizes(1);
  /** The cards the pool lists now, and the focus stops as last read. */
  #pool: readonly AnyCard[] = [];
  #stops: StopsResult | null = null;
  #handlers: FocusHandlers = {};
  #pendingFocus: string | null = null;
  #wiring = 0;
  /** The page element whose events are wired now. */
  #watched: McDeckBuilderPage | null = null;
  #settling = false;
  #windowKey = "";
  #syncQueued = false;
  readonly #scrolls = new BuilderScrolls();
  /**
   * The start whose answer is still owed (`router/start-acks.ts`): ready once the editor has first rendered and settled, failed
   * if that render or its children's updates fail first. A zero-width pass draws nothing and answers nothing.
   */
  #readyOwed: DeckBuilderSceneData | null = null;
  /**
   * The editor takes no input: from the moment it is built until its readiness is acknowledged, and for good once that fails
   * (while it leaves). The element is `inert` (no press, no focus, no keys), it publishes no focus stops (no pad), and the
   * page's action events are dropped, so nothing can save a deck or toggle a reward while its opener may still roll back.
   */
  #gated = false;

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
    Object.assign(this.style, {
      position: "absolute",
      inset: "0",
      display: "block",
      overflow: "hidden",
      background: cssOf(surface.paper.hex),
    });
    this.dataset.scene = SCENES.deckBuilder;
    // Each connect is a new visit: the last one disposed its leases and wired the page it drew to itself, so this one makes
    // its own leases and wires the page again (the element mc-app reuses keeps the page it drew).
    this.#leases = new PictureLeases();
    this.#watched = null;
    this.#settling = false;
    this.ready = false;
    this.#gate(false);
    this.#fade = new PageFade(this);
    const visit = this.visit;
    // The owned continuation: a hand-off that lands after the page left (or restarted) is dropped in the same tick.
    visit.then(whenDeckBuilderVisit(), (screen) => this.#start(screen, visit));
  }

  override disconnectedCallback(): void {
    // Ends this visit: its timers, listeners and awaits stop, and its screen host neither leaves nor launches any more.
    super.disconnectedCallback();
    // A visit that ends before its editor was presented is a start that failed.
    const owed = this.#readyOwed;
    this.#readyOwed = null;
    if (owed) pageFailed(owed);
    this.#dropStops();
    this.#syncQueued = false;
    this.#actions?.dispose();
    const st = this.#store?.st;
    if (st) {
      st.poolClient?.destroy();
      st.poolClient = null;
      st.poolSearch?.destroy();
      st.poolSearch = null;
      st.heroSearch?.destroy();
      st.heroSearch = null;
    }
    this.#glyphs?.dispose();
    this.#leases.dispose();
    this.#host = null;
    this.#store = null;
    this.#actions = null;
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

  /**
   * Builds the editor for the visit the scene handed over, and tells whoever opened it (`router/start-acks.ts`) once it is
   * usable, or that it failed. A start its opener gave up on (`router/cancelled-starts.ts`) never builds: the screen leaves
   * for where it would have returned, so it cannot edit over state the opener already rolled back.
   */
  #start(handed: DeckBuilderVisit, visit: RouteVisit): void {
    const { scene, data } = handed;
    if (isStartAbandoned(data)) {
      if (visit.alive && this.visit === visit) leaveFor(visitScreenHost(hostOfScene(scene), visit), data);
      return;
    }
    let built: boolean;
    try {
      built = this.#build(handed, visit);
    } catch (error) {
      pageFailed(data);
      throw error;
    }
    // Built is not yet presented: the answer waits for the first render that draws the editor and settles (`updated`).
    if (built) {
      this.#gate(true);
      this.#readyOwed = data;
    }
  }

  /** Takes input away from the editor, or gives it back (`#gated`). */
  #gate(on: boolean): void {
    this.#gated = on;
    this.inert = on;
  }

  /** The actions, only while the editor takes input. */
  #liveActions(): BuilderActions | null {
    return this.#gated ? null : this.#actions;
  }

  /**
   * Answers the owed start once its first real render settled (`ok`) or failed. A start given up on meanwhile, or one whose
   * render failed, does not stay up over state its opener rolled back: the screen leaves for where it would have returned.
   */
  #answer(ok: boolean): void {
    const owed = this.#readyOwed;
    if (!owed) return;
    this.#readyOwed = null;
    if (ok && !isStartAbandoned(owed)) {
      pageReady(owed);
      // Input only now: its stops are read again, as the gate kept them from being published.
      this.#gate(false);
      this.#queueStops();
      return;
    }
    // Stays inert while it leaves and its opener recovers.
    pageFailed(owed);
    if (this.#host) leaveFor(this.#host, owed);
  }

  /** The editor itself: false when the visit was already over and nothing was built. */
  #build({ scene, data }: DeckBuilderVisit, visit: RouteVisit): boolean {
    // Nothing is allocated (a store, picture leases, search workers, a ResizeObserver) for a visit that is already over.
    if (!visit.alive || !this.isConnected || this.visit !== visit) return false;
    // Everything this visit starts answers to it: a save, delete or freeze finishing after the player left touches nothing.
    const screen = visitScreenHost(hostOfScene(scene), visit);
    this.#host = screen;
    const alive = (): boolean => screen.alive();
    const compose = (): void => {
      if (visit.alive) this.#compose();
    };
    const store = new DeckBuilderStore();
    this.#store = store;
    const state = store.st;
    this.#pictures = new BuilderPictures(this.#leases);
    this.#rows = deckBuilderRowSizes(cardSizeFactor(appSession().settings.cardSize));
    const host = this.#makeHost(store, screen, visit);
    this.#actions = new BuilderActions(host);
    state.campaign = data.campaign ?? null;
    state.returnTo = data.returnTo ?? null;
    state.savedDeckId = state.campaign ? null : (data.savedDeckId ?? null);
    setCampaignMode(state.campaign !== null, state.campaign?.context.campaignId);
    const given = data.deck ?? null;
    // A precon is never edited in place (issue #217): the builder edits the player's own copy of it.
    state.deck =
      given && !state.campaign ? editableDeckOf(given, `deck-${crypto.randomUUID()}`, new Date().toISOString()) : given;
    state.savedDeck = state.campaign ? (data.savedDeck ?? given) : null;
    state.beforeLoad = state.campaign ? (data.beforeLoad ?? null) : null;
    state.loadedFrom = state.campaign ? (data.loadedFrom ?? null) : null;
    // Take your seats' Tinkerer (#1558): a new deck for the rolled hero, on the rolled aspects, past the hero picker.
    const start = !state.deck && !state.campaign ? (data.start ?? null) : null;
    const started = start ? identities().find((i) => (i.id as string) === start.identityCardId) : undefined;
    if (start && started) state.deck = newBuilderDeck(started, null, start.aspects);
    // One worker holds the pool and the search documents: the search ranks in it and the page's lists come from it.
    const searchClient = new DeckSearchClient(undefined, POOL_WORKER_IDLE_MS);
    state.poolSearch = new CardPoolSearch(
      {
        alive,
        language: () => artLanguageNow(),
        documents: poolDocuments,
        documentSpec: poolDocumentSpec,
        onChange: () => {
          if (!visit.alive) return;
          // A pack loaded or removed may change what is locked (#1302).
          state.filter = withLockedPacks(state.filter);
          this.#resetPool();
          this.#compose();
        },
      },
      searchClient,
    );
    state.onAnswer = () => {
      if (alive()) compose();
    };
    state.poolClient = state.makeClient(searchClient);
    state.poolClient.start();
    state.heroSearch = new DeckSearchClient();
    // A campaign seat's hero may come from a pack the run carries but that is no longer installed (#978).
    const heroes = state.campaign ? identityOptions(campaignPool()) : identities();
    const deck = state.deck;
    state.identity = deck ? (heroes.find((i) => i.id === deck.identityCardId) ?? null) : null;
    // The sort, kept filters and card/list view the player last left (issue #531).
    const view = deckBuilderView();
    // The shared "My packs" switch (#1302) hides what is locked now: the unlocks may have changed since the last visit.
    state.filter = withLockedPacks({ ...view.filter, hideLocked: myPacksPref() });
    state.sort = view.sort;
    state.poolView = view.poolView;
    state.deckSort = view.deckSort;
    state.status = given && deck !== given ? t("deckBuilder.editingCopy") : null;
    // Whether this deck is already stored decides "unsaved changes" and Delete; a deck handed over unsaved (a copy) is not.
    if (given && deck === given && !state.campaign) {
      const id = given.id;
      visit.then(deckStorage().get(id), (stored) => {
        if (!alive() || state.deck?.id !== id) return;
        state.savedDeck = stored;
        compose();
      });
    }
    // A campaign seat's Load a deck lists the player's saved decks (issue #1150).
    if (state.campaign)
      visit.then(
        deckStorage().list(),
        (decks) => {
          if (!alive()) return;
          state.loadDecks = decks;
          state.loadDecksFailed = false;
          compose();
        },
        () => {
          // Not "no saved decks": Load a deck stays live and reads storage again when pressed.
          if (!alive()) return;
          state.loadDecks = [];
          state.loadDecksFailed = true;
          compose();
        },
      );
    state.railTab = data.railTab === "games" ? "games" : "deck";
    state.tab = data.tab ?? startTab(data.railTab);
    this.#glyphs = new ControlGlyphs(
      {
        now: () => performance.now(),
        nextFrame: (fn) => void visitFrame(visit, fn),
        cancelFrame: () => undefined,
        onEnd: (fn) => visit.add(fn),
        offEnd: () => undefined,
      },
      compose,
    );
    // A fold asked for again makes an older one still running stale.
    const folds = latestOnly();
    const readInsights = (): void => {
      const isLatest = folds.next();
      visit.then(
        appSession()
          .store.listSaves()
          .then((saves) => loadDeckInsights(saves)),
        (insights) => {
          if (!alive() || !isLatest()) return;
          state.insights = insights;
          if (host.showsGames()) compose();
        },
        () => undefined,
      );
    };
    readInsights();
    host.readRecordFacts();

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
    // Installed packs load after boot; a picture whose source changed (the card language, a pack's art arriving) is a new URL.
    // The games' insights too: which deck moved games count in follows the packs and what a sync brings (#1827).
    const recount = (): void => {
      if (!alive()) return;
      readInsights();
      host.readRecordFacts();
      compose();
    };
    visit.add(onLoadedPacksChange(recount));
    visit.add(onSyncApplied(recount));
    visit.add(onArtChange(() => alive() && compose()));
    visit.add(
      onLanguageChange(() => {
        if (!alive()) return;
        compose();
        // The name of the deck a copy came from is worded as it is read.
        host.readRecordFacts();
      }),
    );
    // After an overlay closes the page is live again and reads its stops again.
    visit.listen(window, PAGE_LIVE_EVENT, () => this.#queueStops());
    // Real DOM focus on a stop (a screen reader, a key) moves the route there too.
    visit.add(bindStopFocus(this, (key) => void this.#focus.focus(key)));
    // A press-and-hold on a card picture opens Inspect.
    visit.listen(this, "mc-card-inspect", (event) => {
      const { cardId, face } = (event as CustomEvent<{ cardId: string; face?: { kind: string } }>).detail;
      host.inspect(cardId, face ?? null);
    });
    compose();
    // The screen shows at once on the void's fade (a Phaser screen fades in the same way).
    this.ready = true;
    this.#fade?.in();
    return true;
  }

  /** What the builder's actions ask of this visit's page: once the visit ends, a redraw or a focus move does nothing. */
  #makeHost(store: DeckBuilderStore, screen: ScreenHost, visit: RouteVisit): BuilderHost {
    const state = store.st;
    const factReads = latestOnly();
    const compose = (): void => {
      if (visit.alive) this.#compose();
    };
    return {
      state,
      screen,
      compose,
      resetPool: () => {
        if (visit.alive) this.#resetPool();
      },
      resetScrolls: () => {
        if (visit.alive) this.#scrolls.resetAll();
      },
      focusKey: (key) => {
        // A key or pad press keeps the ring where it was; a mouse press leaves it off.
        if (visit.alive) this.#pendingFocus = key;
      },
      isWide: () => this.#layout() === "wide",
      overlayUp: () => builderOverlayUp(screen),
      // A hold that also taps would open it twice.
      inspect: (cardId, face) => {
        if (screen.isActive(SCENES.inspect)) return;
        const copies = state.deck?.cards.find((line) => (line.cardId as string) === cardId)?.quantity ?? 0;
        screen.launch(SCENES.inspect, {
          card: { cardId, face: face ?? { kind: "front" } },
          about: true,
          ...(state.deck ? { deckCopies: copies } : {}),
        });
      },
      setDeck: (deck) => {
        state.deck = deck;
        if (state.leaveArmed || state.deleteArmed) {
          state.leaveArmed = false;
          state.deleteArmed = false;
          state.status = null;
        }
        compose();
      },
      readRecordFacts: () => {
        const copy = state.deck;
        if (state.campaign || !copy || !lineageOf(copy)) return;
        const isLatest = factReads.next();
        state.recordFactsRead = readDeckHistory(historyKeyOf(copy), copy).then(
          ({ history, parentName }) => {
            if (!visit.alive || !isLatest() || state.deck?.id !== copy.id) return;
            state.recordFacts = {
              started: history.started,
              carried: history.carried.games,
              parentName: parentName ?? "",
              parentNewestStart: history.parentNewestStart,
            };
            compose();
          },
          () => undefined,
        );
      },
      showsGames: () => (this.#layout() === "wide" ? state.railTab === "games" : state.tab === "games"),
      rememberView: () =>
        rememberDeckBuilderView({
          sort: state.sort,
          filter: state.filter,
          poolView: state.poolView,
          deckSort: state.deckSort,
        }),
    };
  }

  #measure(): void {
    const { clientWidth: width, clientHeight: height } = this;
    if (width !== this.size.width || height !== this.size.height) this.size = { width, height };
  }

  #layout(): ModelEnv["layout"] {
    const { width, height } = this.size;
    const form = formFactorFor(width, height);
    return form === "phone" ? "phone" : width >= WIDE_MIN_WIDTH ? "wide" : "narrow";
  }

  #env(): ModelEnv {
    const { width, height } = this.size;
    const pictures = this.#pictures!;
    const glyphs = this.#glyphs!;
    return {
      layout: this.#layout(),
      width,
      height,
      folded: formFactorFor(width, height) !== "desktop" || height < FOLD_FILTERS_BELOW_HEIGHT,
      desktop: isDesktopType(),
      cardScale: cardSizeFactor(appSession().settings.cardSize),
      rows: this.#rows,
      scan: pictures.scan,
      heroPicture: pictures.hero,
      glyph: (key, ids, ground, height) => glyphs.glyph(key, ids, ground, height),
    };
  }

  /** Draws again, now. */
  #compose(): void {
    this.#store?.changed();
  }

  /** The pool and hero lists go back to their top (a new search, filter or sort). */
  #resetPool(): void {
    this.#scrolls.resetPool();
  }

  protected override render(): TemplateResult | typeof nothing {
    const store = this.#store;
    const glyphs = this.#glyphs;
    if (!store || !glyphs || !this.#pictures || this.size.width === 0) return nothing;
    // Tracked: the page draws again when the store says something changed.
    void store.revision;
    this.#scrolls.remember(this.querySelector<McDeckBuilderPage>("mc-deck-builder-page"));
    this.#leases.begin();
    glyphs.reset();
    const env = this.#env();
    let built: ReturnType<typeof pageModel>;
    try {
      built = pageModel(store.st, env);
    } catch (error) {
      // Reported, and the start fails (the screen leaves): nothing half-drawn stays up.
      console.error("[mc] the deck builder could not draw:", error);
      this.#answer(false);
      return nothing;
    }
    const { model, pool } = built;
    this.#pool = pool;
    glyphs.settled();
    this.#settling = true;
    return html`<mc-deck-builder-page
      style="position:absolute;inset:0"
      .layout=${env.layout}
      .model=${model}
    ></mc-deck-builder-page>`;
  }

  protected override updated(): void {
    const page = this.querySelector<McDeckBuilderPage>("mc-deck-builder-page");
    // Nothing drawn (a zero-width pass): the last page's stops, which press its actions, go with it.
    if (!page) return this.#dropStops();
    if (!this.#store) return;
    // A page drawn nothing (a zero-width pass) and then again is a new element: it is wired as the first was.
    if (this.#watched !== page) {
      this.#watched = page;
      this.#wire(page);
    }
    const turn = ++this.#wiring;
    const visit = this.visit;
    // After the page's own parts have rendered: the lists go back where they were left and the stops are read.
    void settleElements(page, () => turn === this.#wiring && visit.alive && page.isConnected).then((settled) => {
      if (turn !== this.#wiring) return;
      this.#settling = false;
      // Not settled while still this visit's current page: a child's update rejected or it timed out (`settleElements`).
      if (!settled) {
        if (visit.alive && page.isConnected) this.#answer(false);
        return;
      }
      this.#leases.end();
      this.#scrolls.restore(page.scrollers());
      this.#queueStops();
      this.#answer(true);
    });
  }

  /** What the page says and what hovers over it, once per visit: the listeners go with the visit that wired them. */
  #wire(page: McDeckBuilderPage): void {
    this.#windowKey = "";
    const visit = this.visit;
    const on = <K extends keyof HTMLElementEventMap>(type: K, fn: (event: HTMLElementEventMap[K]) => void): void => {
      page.addEventListener(type, fn);
      visit.add(() => page.removeEventListener(type, fn));
    };
    on(BUILDER_EVENT, (event) => this.#liveActions()?.handle(event.detail));
    visit.listen(page, BUILDER_RENDERED, () => this.#queueStops());
    on("mc-window", (event) => {
      const key = `${event.detail.start}-${event.detail.end}`;
      if (key === this.#windowKey) return;
      this.#windowKey = key;
      // A window the draw in flight made is already what it drew; a scroll that moves it builds the new rows (and their pictures).
      if (!this.#settling) this.#compose();
    });
    // A pack scan that fails to load reads its file again (`mc-image-error` from a picture with a retry key).
    this.#leases.watch(page);
  }

  // ---- Focus stops --------------------------------------------------------------------------------------------------------

  /** Reads the page's stops a frame after it drew, once its parts (the pool list waits for its width) have too. */
  #queueStops(): void {
    if (this.#syncQueued) return;
    this.#syncQueued = true;
    visitFrame(this.visit, () => {
      this.#syncQueued = false;
      if (this.isConnected) this.#syncStops();
    });
  }

  #syncStops(): void {
    const page = this.querySelector<McDeckBuilderPage>("mc-deck-builder-page");
    const store = this.#store;
    const host = this.#host;
    if (!page) return this.#dropStops();
    // Under an overlay the page is inert and none of its controls is a stop: keep the stops it had until it is live again.
    // An editor whose readiness is not acknowledged takes no input, the pad's included (`#gated`).
    if (!store || !host || pageHeld(this) || this.#gated) return;
    const built = buildStops(page, store.st, this.#pool, this.#layout() === "wide", {
      add: (cardId) => this.#liveActions()?.handle({ type: "add", cardId }),
      open: (cardId) => this.#liveActions()?.handle({ type: "open", cardId }),
    });
    this.#stops = built;
    const byKey = new Map(built.stops.map((stop) => [stop.id, stop]));
    this.#handlers = builderFocusHandlers(built.order, {
      host,
      page: () => page,
      actions: () => this.#liveActions(),
      stops: () => byKey,
    });
    this.#focus.set(built.stops, this.#handlers);
    const key = this.#pendingFocus;
    if (key !== null) {
      this.#pendingFocus = null;
      this.#focus.focus(key);
    }
    if (__MC_TEST_HOOKS__)
      installFocusHooks(SCENES.deckBuilder, {
        focused: () => this.#focus.focused,
        routes: () => [...(this.#stops?.boxes() ?? new Map())].map(([id, rect]) => ({ key: id, rect })),
        reveal: (key) => revealStopIn(this.#stops?.stops ?? [], key),
      });
  }
}

if (!customElements.get("mc-deck-builder-route")) customElements.define("mc-deck-builder-route", McDeckBuilderRoute);

declare global {
  interface HTMLElementTagNameMap {
    "mc-deck-builder-route": McDeckBuilderRoute;
  }
}
