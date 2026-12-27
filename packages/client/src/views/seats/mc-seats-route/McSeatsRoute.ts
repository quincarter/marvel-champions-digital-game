import type { McSearchField } from "@mc/ui";
import { SignalWatcher } from "@lit-labs/signals";
import { html, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import "@mc/ui";
import "../mc-seats-page/mc-seats-page.js";
import type { McSeatsFilters } from "../../../components/seats/mc-seats-filters/McSeatsFilters.js";
import type { McSeatsRoster } from "../../../components/seats/mc-seats-roster/McSeatsRoster.js";
import type { SeatsPageModel } from "../../../components/seats/seats.types.js";
import { ControlGlyphs } from "../../../dom/control-glyphs.js";
import { settleElements } from "../../../dom/element-settle.js";
import { onArtChange, onLanguageChange } from "../../../language-change.js";
import { onLoadedPacksChange } from "../../../packs/pack-registry.js";
import { padInputTracked } from "../../../platform/input-device.js";
import { refreshUnlocks } from "../../../progression/progression.js";
import { McRoutePage } from "../../../router/route-page.js";
import type { RouteVisit } from "../../../router/route-visit.js";
import { followStopFocus } from "../../../router/visit-stop-focus.js";
import { SCENES } from "../../../scenes/keys.js";
import type { SceneVisit } from "../../../scenes/scene-visit.js";
import { DrawWaiters } from "../../../view/draw-waiters.js";
import { seatsVisits, type SeatsData } from "../../../scenes/seats.js";
import { installSeatsDebug } from "../../../scenes/seats/seats-debug.js";
import { tipZoneOf, watchTipLeave, wirePage } from "../../../scenes/seats/seats-listeners.js";
import { SeatsScreen } from "../../../scenes/seats/seats-screen.js";
import { SeatsSearch } from "../../../scenes/seats/seats-search.js";
import { installFocusHooks, revealStopIn, viewportBox } from "../../../services/focus/focus-hooks.js";
import type { FocusHandlers, FocusStop } from "../../../services/focus/focus-service.js";
import { FocusStopsController } from "../../../services/focus/focus-stops.js";
import { HOVER_LARGE_ATTRIBUTE, pageHoverPopover } from "../../../services/hover/hover-service.js";
import { PAGE_LIVE_EVENT, pageHeld } from "../../../services/overlay-layer.js";
import { hostOfScene, visitScreenHost, type ScreenHost } from "../../../services/screen-host.js";
import { deckStorage } from "../../../session.js";
import { SeatsStore } from "../../../shared/stores/seats.store.js";
import { PageFade } from "../../../ui/page-fade.js";
import { SeatableStatuses } from "../../../view/seatable-statuses.js";
import type { McSeatsPage } from "../mc-seats-page/McSeatsPage.js";
import { seatsFocusHandlers, seatsStopsOf, sheetStopsOf, tinkererStopsOf } from "./seats-route-focus.js";

/** Where the roster was scrolled when the screen was left, so a trip to Deck check and back returns to the same place. */
let rememberedScroll: ReturnType<McSeatsRoster["readScroll"]> | null = null;

/**
 * # Take your seats route
 * Take your seats as a routed page: a signal watcher over `SeatsStore` that draws `mc-seats-page` (the seats, the team bubble,
 * the filters, the hero roster, the detail panel and the footer) from `SeatsScreen`, hands every press to `SeatsActions`, and
 * wires the page focus service (`seats-route-focus.ts`); the shell's `HoverService` hears the tiles' card hover. The decks'
 * statuses come from the pool worker (`SeatableStatuses`). `scenes/seats.ts` is only the scene identity: presses leave and
 * launch overlays through the scene (`ScreenHost`, bound to this visit).
 *
 * @element mc-seats-route
 */
export class McSeatsRoute extends SignalWatcher(McRoutePage) {
  static override properties: PropertyDeclarations = { size: { state: true }, ready: { state: true } };

  declare size: { width: number; height: number };
  declare ready: boolean;

  // No page drawn (a zero-size pass, or not started): no stops and no handlers are published.
  readonly #focus = new FocusStopsController(this, () =>
    this.#stops ? { stops: this.#stops, handlers: this.#handlers } : null,
  );
  #host: ScreenHost | null = null;
  #store: SeatsStore | null = null;
  #screen: SeatsScreen | null = null;
  #glyphs: ControlGlyphs | null = null;
  #statuses: SeatableStatuses | null = null;
  #fade: PageFade | null = null;
  #stops: readonly FocusStop[] | null = null;
  #handlers: FocusHandlers = {};
  readonly #drawWaiters = new DrawWaiters();
  /** The store revision and size the last full model was built for: a render with only the light one changed patches it. */
  #built = "";
  #model: SeatsPageModel | null = null;
  /** The stop that had focus when the Pick a deck sheet took the stops; it gets focus back when the sheet closes. */
  #heldFocus: string | null = null;
  #arrived = false;
  #wiring = 0;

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
    this.dataset.scene = SCENES.seats;
    // Its pictures are art (or set tiles), not the card: a hover shows the card however large the picture is drawn.
    this.setAttribute(HOVER_LARGE_ATTRIBUTE, "");
    // Each connect is a new visit: nothing shows until its own screen starts.
    this.ready = false;
    this.#fade = new PageFade(this);
    const visit = this.visit;
    // A page that went before the scene came up stops waiting (the signal); the owned continuation drops a hand-off that
    // lands after the page left (or restarted) in the same tick.
    visit.then(seatsVisits.when(visit.signal), (screen) => this.#start(screen, visit));
  }

  override disconnectedCallback(): void {
    // Ends this visit: its timers, listeners, workers and awaits stop, and its screen host neither leaves nor launches.
    super.disconnectedCallback();
    this.#dropStops();
    this.#drawWaiters.gone();
    this.#store?.st.search?.destroy();
    this.#statuses?.destroy();
    this.#statuses = null;
    this.#glyphs?.dispose();
    this.#glyphs = null;
    this.#screen?.destroy();
    this.#screen = null;
    this.#host = null;
    this.#store = null;
    this.#fade?.destroy();
    this.#fade = null;
  }

  #dropStops(): void {
    this.#wiring++;
    this.#stops = null;
    this.#handlers = {};
    this.#focus.clear();
  }

  #page(): McSeatsPage | null {
    return this.querySelector<McSeatsPage>("mc-seats-page");
  }

  #roster(): McSeatsRoster | null {
    return this.#page()?.section<McSeatsRoster>("mc-seats-roster") ?? null;
  }

  #searchField(): McSearchField | null {
    return this.#page()?.section<McSeatsFilters>("mc-seats-filters")?.searchField ?? null;
  }

  #start(screen: SceneVisit<SeatsData>, visit: RouteVisit): void {
    // Nothing is allocated for a visit that is already over (left, or restarted in the same tick).
    if (!visit.alive || !this.isConnected || this.visit !== visit) return;
    const { scene, data } = screen;
    this.#arrived = false;
    this.#built = "";
    this.#heldFocus = null;
    const host = visitScreenHost(hostOfScene(scene), visit);
    this.#host = host;
    const alive = (): boolean => host.alive();
    const store = new SeatsStore();
    this.#store = store;
    const st = store.st;
    const changed = (): void => {
      if (visit.alive) store.changed();
    };
    st.search = new SeatsSearch(changed, alive);
    // Each deck's status is judged in the pool worker; its verdicts redraw the screen once they arrive.
    this.#statuses = new SeatableStatuses(alive, () => {
      st.book.statusesChanged();
      changed();
    });
    st.book.statuses = this.#statuses;
    visit.add(() => this.#drawWaiters.gone());
    const glyphs = new ControlGlyphs(
      {
        now: () => performance.now(),
        nextFrame: (fn) => void requestAnimationFrame(() => fn()),
        cancelFrame: () => undefined,
        onEnd: (fn) => visit.add(fn),
        offEnd: () => undefined,
      },
      changed,
    );
    this.#glyphs = glyphs;
    const focusCtl = this.#focus;
    const target = {
      get focused(): string | null {
        return focusCtl.focused;
      },
      // A move that lands after the visit ended (a draw wait settling as the page leaves) goes nowhere.
      focusKey: (key: string): void => visit.run(() => void focusCtl.focus(key)),
    };
    const seats = new SeatsScreen(
      {
        host,
        store,
        glyphs,
        target,
        // Every wait settles: true once the next draw has settled, false once this visit ended before it.
        afterDraw: () => this.#drawWaiters.next(() => visit.alive),
        size: () => this.size,
        typed: () => this.#searchField()?.text ?? null,
        focusSearch: () =>
          visit.run(() => {
            focusCtl.focus("hero-search");
            this.#searchField()?.focusInput();
          }),
        scroller: () => this.#roster()?.scroller ?? null,
        pageShelf: (shelfId, direction) => this.#roster()?.pageShelf(shelfId, direction) ?? null,
      },
      data,
    );
    this.#screen = seats;
    this.#measure();
    const resize = new ResizeObserver(() => this.#measure());
    resize.observe(this);
    visit.add(() => resize.disconnect());
    const camera = scene.cameras.main;
    const fadeOut = (_c: unknown, _e: unknown, duration: number, r: number, g: number, b: number): void =>
      this.#fade?.out(duration, { r, g, b });
    camera.on("camerafadeoutstart", fadeOut);
    visit.add(() => camera.off("camerafadeoutstart", fadeOut));
    // Where the roster was scrolled, for the way back from Deck check: read while the page is still drawn.
    const keepScroll = (): void => {
      rememberedScroll = this.#roster()?.readScroll() ?? null;
    };
    scene.events.once("shutdown", keepScroll);
    visit.add(() => scene.events.off("shutdown", keepScroll));
    wirePage(this, (target, type, fn) => visit.listen(target, type, fn), {
      seats: (detail) => !seats.leaving && seats.actions.onSeats(detail),
      typing: () => undefined,
      hover: (id) => seats.hover(id),
    });
    visit.add(
      watchTipLeave(
        () => {
          const page = this.#page();
          return page && st.tipAspect ? tipZoneOf(page, st.tipAspect) : null;
        },
        () => {
          st.tipAspect = null;
          changed();
        },
      ),
    );
    visit.add(onLoadedPacksChange(changed));
    visit.add(onArtChange(changed));
    visit.add(onLanguageChange(changed));
    visit.listen(window, PAGE_LIVE_EVENT, () => this.requestUpdate());
    // A native button took focus (a screen reader, Tab): the route follows. A pointer press is the screen's own tap.
    followStopFocus(visit, this, (key) => void focusCtl.focus(key));
    // A press-and-hold on a card picture opens Inspect (a hero tile's hold is its own `mc-seats` inspect).
    visit.listen(this, "mc-card-inspect", (event) => {
      const { cardId, face } = (event as CustomEvent<{ cardId: string; face?: unknown }>).detail;
      host.launch(SCENES.inspect, { card: { cardId, face: face ?? { kind: "hero" } } });
    });
    // Inspect's "Take this seat" / "Pick a deck".
    const choose = (rowId: string): void => seats.actions.onInspectChoose(rowId);
    scene.game.events.on("mc-choice-toggle", choose);
    visit.add(() => scene.game.events.off("mc-choice-toggle", choose));
    if (__MC_TEST_HOOKS__)
      installSeatsDebug({
        draft: () => st.draft,
        book: st.book,
        drill: () => st.drill,
        folded: () => st.folded,
        boxes: () => new Map((this.#stops ?? []).map((stop) => [stop.id, viewportBox(stop.element)])),
        roster: () => this.#roster(),
        insights: () => seats.build?.insights ?? st.book.insightsNow(),
        hover: (id) => seats.hover(id),
        decksOpen: () => st.decksKey !== null,
        tinkerer: () => st.tinkerer,
        hoverPopover: () => pageHoverPopover(),
      });
    this.ready = true;
    this.#fade?.in();
    visit.then(refreshUnlocks(), (didChange) => {
      if (didChange) changed();
    });
    visit.then(deckStorage().list(), (decks) => seats.decksLoaded(decks, data.promptConflicts ?? false));
  }

  #measure(): void {
    const { clientWidth: width, clientHeight: height } = this;
    if (width !== this.size.width || height !== this.size.height) this.size = { width, height };
  }

  protected override render(): TemplateResult | typeof nothing {
    const store = this.#store;
    const seats = this.#screen;
    if (!store || !seats || this.size.width === 0) return nothing;
    // Tracked: a store change builds the page again; a hover or focus move only patches what follows them.
    const revision = store.revision;
    void store.lightRevision;
    const key = `${revision}|${this.size.width}x${this.size.height}`;
    if (key !== this.#built || !this.#model) {
      this.#built = key;
      this.#model = seats.fullModel(this.size.width, this.size.height);
    } else this.#model = seats.lightModel() ?? this.#model;
    return html`<mc-seats-page style="position:absolute;inset:0" .model=${this.#model}></mc-seats-page>`;
  }

  protected override updated(): void {
    const page = this.#page();
    if (!page) return this.#dropStops();
    const seats = this.#screen;
    const host = this.#host;
    const store = this.#store;
    if (!seats || !host || !store) return;
    const turn = ++this.#wiring;
    const visit = this.visit;
    void settleElements(page, () => turn === this.#wiring && visit.alive && page.isConnected).then((settled) => {
      if (!settled || turn !== this.#wiring || !visit.alive || pageHeld(this)) return;
      seats.leases.end();
      // Back from Deck check (or Table setup): the roster is where it was left.
      if (rememberedScroll) {
        this.#roster()?.restoreScroll(rememberedScroll);
        rememberedScroll = null;
      }
      this.#wire(page, seats, host, store);
      // Arriving by pad at blank seats, focus is on the topmost hero rather than Back; a mouse or touch player gets no
      // ring (it would read as a preselection), and a return trip keeps its own place.
      if (!this.#arrived) {
        this.#arrived = true;
        const first = seats.build?.firstTileKey ?? null;
        if (store.st.draft.seats.length === 0 && padInputTracked() && first !== null) void this.#focus.focus(first);
      }
      this.#drawWaiters.drawn();
    });
  }

  /** The stops from the settled page (or from the Pick a deck sheet while it is up), and the focus asked for by the change. */
  #wire(page: McSeatsPage, seats: SeatsScreen, host: ScreenHost, store: SeatsStore): void {
    const st = store.st;
    const padMode = (): boolean => seats.areas.pad.padMode;
    const inspectHero = (key: string): void => seats.actions.onSeats({ type: "hero", key, via: "inspect" });
    const decksSheet = st.decksKey !== null ? page.section("mc-hero-decks-sheet") : null;
    const tinkererSheet = !decksSheet && st.tinkerer !== null ? page.section("mc-tinkerer-sheet") : null;
    const sheet = decksSheet ?? tinkererSheet;
    let order: readonly string[];
    if (sheet) {
      this.#heldFocus ??= this.#focus.focused;
      const read = decksSheet ? sheetStopsOf(decksSheet) : tinkererStopsOf(sheet);
      this.#stops = read.stops;
      order = read.order;
    } else {
      this.#stops = seatsStopsOf(page, {
        padMode,
        toggleFilters: () => seats.toggleFilters(),
        jump: () => seats.jumpAreas(false),
        inspectHero,
      });
      order = seats.orderOf();
    }
    const keys = new Set(this.#stops.map((stop) => stop.id));
    this.#handlers = seatsFocusHandlers(order, {
      host,
      padMode,
      focused: () => this.#focus.focused,
      hasStop: (key) => keys.has(key),
      cancel: () => seats.cancel(),
      pageRow: (direction) => seats.pageRow(direction),
      stepSeat: (direction) => seats.actions.stepSeat(direction),
      clearSeat: (focused) => seats.actions.clearSeatByPad(focused),
      inspectHero,
      toggleFilters: () => seats.toggleFilters(),
      focusChanged: (key) => seats.focusChanged(key),
      scroller: () => this.#roster()?.scroller ?? null,
    });
    this.#focus.set(this.#stops, this.#handlers);
    // The Tinkerer sheet opened under a pad or keyboard: focus starts on its first choice rather than nowhere.
    const focusedNow = this.#focus.focused;
    if (tinkererSheet && padInputTracked() && (focusedNow === null || !order.includes(focusedNow)))
      void this.#focus.focus(order[0] ?? "tinkerer-close");
    if (!sheet) {
      // A focus intent from the press that caused this build (the team bubble shut under focus): applied on the new stops.
      const pending = st.pendingFocus;
      st.pendingFocus = null;
      if (pending !== null && order.includes(pending)) void this.#focus.focus(pending);
      if (this.#heldFocus !== null) {
        if (order.includes(this.#heldFocus)) void this.#focus.focus(this.#heldFocus);
        this.#heldFocus = null;
      }
    }
    if (__MC_TEST_HOOKS__)
      installFocusHooks(SCENES.seats, {
        focused: () => this.#focus.focused,
        routes: () => (this.#stops ?? []).map((stop) => ({ key: stop.id, rect: viewportBox(stop.element) })),
        reveal: (key) => revealStopIn(this.#stops ?? [], key),
      });
  }
}

if (!customElements.get("mc-seats-route")) customElements.define("mc-seats-route", McSeatsRoute);

declare global {
  interface HTMLElementTagNameMap {
    "mc-seats-route": McSeatsRoute;
  }
}
