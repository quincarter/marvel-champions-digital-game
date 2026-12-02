import { SignalWatcher } from "@lit-labs/signals";
import { html, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import "@mc/ui";
import "../mc-table-setup-page/mc-table-setup-page.js";
import type { McTableSetupPage } from "../mc-table-setup-page/mc-table-setup-page.js";
import { PackLeases, refreshPackArt } from "../../../art/pack-art.js";
import type { SetupEventDetail } from "../../../components/table-setup/shared/setup-events.types.js";
import { ControlGlyphs } from "../../../dom/control-glyphs.js";
import { settleElements } from "../../../dom/element-settle.js";
import { onArtChange, onLanguageChange } from "../../../language-change.js";
import { onLoadedPacksChange } from "../../../packs/pack-registry.js";
import { McRoutePage } from "../../../router/route-page.js";
import type { RouteVisit } from "../../../router/route-visit.js";
import { followStopFocus } from "../../../router/visit-stop-focus.js";
import { SCENES } from "../../../scenes/keys.js";
import type { SceneVisit } from "../../../scenes/scene-visit.js";
import { SET_CARDS_ACTION_EVENT } from "../../../scenes/set-cards-events.js";
import { tableSetupVisits, type TableSetupData } from "../../../scenes/table-setup.js";
import { clearDevHook, installDevHook } from "../../../scenes/table-setup/dev-hook.js";
import { TableSetupFlow } from "../../../scenes/table-setup/flow.js";
import { loadSetupNames } from "../../../scenes/table-setup/text/lt.js";
import { zoomPinOf } from "../../../scenes/table-setup/zoom.js";
import { installFocusHooks, revealStopIn, viewportBox } from "../../../services/focus/focus-hooks.js";
import type { FocusHandlers } from "../../../services/focus/focus-service.js";
import { FocusStopsController } from "../../../services/focus/focus-stops.js";
import { HOVER_LARGE_ATTRIBUTE, hoverServiceOf } from "../../../services/hover/hover-service.js";
import { PAGE_LIVE_EVENT, pageHeld } from "../../../services/overlay-layer.js";
import { hostOfScene, visitScreenHost, type ScreenHost } from "../../../services/screen-host.js";
import { appSession, deckStorage } from "../../../session.js";
import { cardHoverFactor } from "../../../settings.js";
import { TableSetupState, TableSetupStore } from "../../../shared/stores/table-setup.store.js";
import { PageFade } from "../../../ui/page-fade.js";
import { SeatableStatuses } from "../../../view/seatable-statuses.js";
import { tableSetupFocusHandlers, tableSetupStopsOf, type TableSetupStops } from "./table-setup-route-focus.js";

/**
 * # Set up the table route
 * Table setup as a routed page: a signal watcher over `TableSetupStore` that draws `mc-table-setup-page` (difficulty, the
 * modular sets, seating, the encounter deck, the summary and "Deal it out") and hands every `mc-setup` press to
 * `TableSetupFlow`. The page focus service carries its controller behaviour (`table-setup-route-focus.ts`, hold Y to zoom
 * through the shell's `HoverService`), which also hears the pictures' card hover. The decks' statuses come from the pool
 * worker. `scenes/table-setup.ts` is only the scene identity; the setup deal after "Deal it out" stays a Phaser scene.
 *
 * @element mc-table-setup-route
 */
export class McTableSetupRoute extends SignalWatcher(McRoutePage) {
  static override properties: PropertyDeclarations = { size: { state: true }, ready: { state: true } };

  declare size: { width: number; height: number };
  declare ready: boolean;

  // No page drawn (a zero-size pass, or not started): no stops and no handlers are published.
  readonly #focus = new FocusStopsController(this, () =>
    this.#stops ? { stops: this.#stops.stops, handlers: this.#handlers } : null,
  );
  #host: ScreenHost | null = null;
  #store: TableSetupStore | null = null;
  #flow: TableSetupFlow | null = null;
  #glyphs: ControlGlyphs | null = null;
  #leases: PackLeases | null = null;
  #statuses: SeatableStatuses | null = null;
  #fade: PageFade | null = null;
  #stops: TableSetupStops | null = null;
  #handlers: FocusHandlers = {};
  #zooming = false;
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
    this.dataset.scene = SCENES.setup;
    // Its pictures are art (or set tiles), not the card: a hover shows the card however large the picture is drawn.
    this.setAttribute(HOVER_LARGE_ATTRIBUTE, "");
    // Each connect is a new visit: nothing shows until its own screen starts.
    this.ready = false;
    this.#fade = new PageFade(this);
    const visit = this.visit;
    // A page that went before the scene came up stops waiting (the signal); the owned continuation drops a hand-off that
    // lands after the page left (or restarted) in the same tick.
    visit.then(tableSetupVisits.when(visit.signal), (screen) => this.#start(screen, visit));
  }

  override disconnectedCallback(): void {
    // Ends this visit: its timers, listeners, worker and awaits stop, and its screen host neither leaves nor launches.
    super.disconnectedCallback();
    this.#setZoom(false);
    this.#dropStops();
    this.#statuses?.destroy();
    this.#statuses = null;
    this.#glyphs?.dispose();
    this.#glyphs = null;
    this.#leases?.dispose();
    this.#leases = null;
    this.#flow = null;
    this.#host = null;
    this.#store = null;
    this.#fade?.destroy();
    this.#fade = null;
    if (__MC_TEST_HOOKS__) clearDevHook();
  }

  #dropStops(): void {
    this.#wiring++;
    this.#stops = null;
    this.#handlers = {};
    this.#focus.clear();
  }

  #page(): McTableSetupPage | null {
    return this.querySelector<McTableSetupPage>("mc-table-setup-page");
  }

  /** Hold Y: the focused modular tile's picture enlarged beside it, following the focus while held. */
  #setZoom(zooming: boolean): void {
    if (zooming === this.#zooming) return;
    this.#zooming = zooming;
    const hover = hoverServiceOf(this);
    if (!zooming) return hover?.unpin();
    hover?.pin(() => {
      const page = this.#page();
      return page ? zoomPinOf(page, this.#focus.focused) : null;
    });
  }

  #start(screen: SceneVisit<TableSetupData>, visit: RouteVisit): void {
    // Nothing is allocated for a visit that is already over (left, or restarted in the same tick).
    if (!visit.alive || !this.isConnected || this.visit !== visit) return;
    const { scene, data } = screen;
    this.#zooming = false;
    const host = visitScreenHost(hostOfScene(scene), visit);
    this.#host = host;
    const alive = (): boolean => host.alive();
    const store = new TableSetupStore(new TableSetupState(data.draft));
    this.#store = store;
    const st = store.st;
    const changed = (): void => {
      if (visit.alive) store.changed();
    };
    this.#statuses = new SeatableStatuses(alive, changed);
    this.#leases = new PackLeases();
    this.#glyphs = new ControlGlyphs(
      {
        now: () => performance.now(),
        nextFrame: (fn) => void requestAnimationFrame(() => fn()),
        cancelFrame: () => undefined,
        onEnd: (fn) => visit.add(fn),
        offEnd: () => undefined,
      },
      changed,
    );
    // An overlay over the screen (a set's cards, Inspect) is drawn above everything else, and only while this visit lasts.
    const open = (key: string, payload: object): void => {
      if (!host.alive()) return;
      host.launch(key, payload);
      scene.scene.bringToTop(key);
    };
    const flow = new TableSetupFlow({
      host,
      signal: visit.signal,
      store,
      leases: this.#leases,
      glyphs: this.#glyphs,
      statuses: this.#statuses,
      open,
    });
    this.#flow = flow;
    this.#measure();
    const resize = new ResizeObserver(() => this.#measure());
    resize.observe(this);
    visit.add(() => resize.disconnect());
    const camera = scene.cameras.main;
    const fadeOut = (_c: unknown, _e: unknown, duration: number, r: number, g: number, b: number): void =>
      this.#fade?.out(duration, { r, g, b });
    camera.on("camerafadeoutstart", fadeOut);
    visit.add(() => camera.off("camerafadeoutstart", fadeOut));
    visit.add(onLoadedPacksChange(changed));
    visit.add(onArtChange(changed));
    visit.add(onLanguageChange(changed));
    visit.listen(window, PAGE_LIVE_EVENT, () => this.requestUpdate());
    visit.listen(this, "mc-setup", (event) => flow.heard((event as CustomEvent<SetupEventDetail>).detail));
    visit.listen(this, "mc-image-error", (event) => {
      const { key, src } = (event as CustomEvent<{ key?: string; src?: string | null }>).detail;
      if (key !== undefined) refreshPackArt(key, src ?? undefined);
    });
    // A hold or right-click on a card picture: the card's own Inspect sheet.
    visit.listen(this, "mc-card-inspect", (event) => {
      const { cardId, face } = (event as CustomEvent<{ cardId: string; face?: unknown }>).detail;
      flow.inspect(cardId, face);
    });
    // A tile's native focus (a screen reader, Tab) moves the page's focus there too.
    followStopFocus(visit, this, (key) => void this.#focus.focus(key));
    // The set sheet's "Add this set" / "Remove this set".
    const setAction = (setId: string): void => flow.setCardsAction(setId);
    scene.game.events.on(SET_CARDS_ACTION_EVENT, setAction);
    visit.add(() => scene.game.events.off(SET_CARDS_ACTION_EVENT, setAction));
    this.ready = true;
    this.#fade?.in();
    // The Spanish set and product names are a data module: the screen draws again once they are in.
    visit.then(loadSetupNames(), (ok) => {
      if (ok) changed();
    });
    visit.then(deckStorage().list(), (decks) => {
      st.saved = decks;
      changed();
    });
  }

  #measure(): void {
    const { clientWidth: width, clientHeight: height } = this;
    if (width !== this.size.width || height !== this.size.height) this.size = { width, height };
  }

  protected override render(): TemplateResult | typeof nothing {
    const store = this.#store;
    const flow = this.#flow;
    if (!store || !flow || this.size.width === 0) return nothing;
    // Tracked: the page draws again when the store says something changed.
    void store.revision;
    const input = flow.input(this.size.width);
    return html`<mc-table-setup-page
      style="position:absolute;inset:0"
      .mode=${flow.modeOf(this.size.width)}
      .input=${input}
    ></mc-table-setup-page>`;
  }

  protected override updated(): void {
    const page = this.#page();
    if (!page) return this.#dropStops();
    const flow = this.#flow;
    const host = this.#host;
    const store = this.#store;
    if (!flow || !host || !store) return;
    const turn = ++this.#wiring;
    const visit = this.visit;
    void settleElements(page, () => turn === this.#wiring && visit.alive && page.isConnected).then((settled) => {
      if (!settled || turn !== this.#wiring || !visit.alive || pageHeld(this)) return;
      const stops = tableSetupStopsOf(page);
      this.#stops = stops;
      const keys = new Set(stops.order);
      this.#handlers = tableSetupFocusHandlers(stops.order, {
        host,
        back: () => flow.back(),
        canDeal: () => flow.canDeal,
        hasStop: (key) => keys.has(key),
        zoom: (zooming) => this.#setZoom(zooming),
        zoomEnabled: () => cardHoverFactor(appSession().settings.cardHoverScale) !== null,
        focusChanged: () => {
          if (this.#zooming) hoverServiceOf(this)?.refreshPin();
        },
      });
      this.#focus.set(stops.stops, this.#handlers);
      if (this.#zooming) hoverServiceOf(this)?.refreshPin();
      const model = store.st.model;
      if (__MC_TEST_HOOKS__ && model) {
        const boxes = (): ReadonlyMap<string, ReturnType<typeof viewportBox>> =>
          new Map((this.#stops?.stops ?? []).map((stop) => [stop.id, viewportBox(stop.element)]));
        installFocusHooks(SCENES.setup, {
          focused: () => this.#focus.focused,
          routes: () => [...boxes()].map(([key, rect]) => ({ key, rect })),
          reveal: (key) => revealStopIn(this.#stops?.stops ?? [], key),
        });
        installDevHook({
          model,
          boxes,
          reveal: (key) => {
            const stop = this.#stops?.stops.find((s) => s.id === key);
            if (stop?.ensureVisible) stop.ensureVisible();
            else revealStopIn(this.#stops?.stops ?? [], key);
          },
          viewport: () => (page.scroller ? viewportBox(page.scroller) : null),
          watchable: () => store.st.watchable,
          hover: () => (window as unknown as { __mcPageHover?: () => string | null }).__mcPageHover?.() ?? null,
          token: () => {
            const probe = page.tokenProbe();
            if (!probe) return null;
            const drawn = viewportBox(probe.drawn);
            const at = viewportBox(probe.at);
            return {
              index: probe.index,
              x: drawn.x + drawn.width / 2,
              y: drawn.y + drawn.height / 2,
              at: { x: at.x + at.width / 2, y: at.y + at.height / 2 },
              flying: probe.flying,
            };
          },
        });
      }
    });
  }
}

if (!customElements.get("mc-table-setup-route")) customElements.define("mc-table-setup-route", McTableSetupRoute);

declare global {
  interface HTMLElementTagNameMap {
    "mc-table-setup-route": McTableSetupRoute;
  }
}
