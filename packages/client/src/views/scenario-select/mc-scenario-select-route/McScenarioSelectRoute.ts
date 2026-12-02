import { SignalWatcher } from "@lit-labs/signals";
import { html, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import "@mc/ui";
import "../mc-scenario-select-page/mc-scenario-select-page.js";
import type { McScenarioSelectPage } from "../mc-scenario-select-page/mc-scenario-select-page.js";
import type { ScenarioSelectDetail } from "../../../components/scenario-select/scenario-select.types.js";
import { refreshPackArt } from "../../../art/pack-art.js";
import { settleElements } from "../../../dom/element-settle.js";
import { onArtChange, onLanguageChange } from "../../../language-change.js";
import { onLoadedPacksChange } from "../../../packs/pack-registry.js";
import { refreshUnlocks } from "../../../progression/progression.js";
import { McRoutePage } from "../../../router/route-page.js";
import type { RouteVisit } from "../../../router/route-visit.js";
import { followStopFocus } from "../../../router/visit-stop-focus.js";
import { SCENES } from "../../../scenes/keys.js";
import { PadFilters, type FiltersMemory } from "../../../scenes/pad-filters.js";
import { scenarioSelectVisits, type ScenarioSelectData } from "../../../scenes/scenario-select.js";
import { installDebugHook } from "../../../scenes/scenario-select/debug-hook.js";
import { ScenarioSelectFlow } from "../../../scenes/scenario-select/flow.js";
import { ScenarioFocus } from "../../../scenes/scenario-select/focus.js";
import { ScenarioHints } from "../../../scenes/scenario-select/hints.js";
import type { SceneVisit } from "../../../scenes/scene-visit.js";
import { DrawWaiters } from "../../../view/draw-waiters.js";
import { installFocusHooks, revealStopIn, viewportBox } from "../../../services/focus/focus-hooks.js";
import type { FocusHandlers, FocusStop } from "../../../services/focus/focus-service.js";
import { FocusStopsController } from "../../../services/focus/focus-stops.js";
import { HOVER_LARGE_ATTRIBUTE, pageHoverPopover } from "../../../services/hover/hover-service.js";
import { PAGE_LIVE_EVENT, pageHeld } from "../../../services/overlay-layer.js";
import { hostOfScene, visitScreenHost, type ScreenHost } from "../../../services/screen-host.js";
import { appSession } from "../../../session.js";
import { ScenarioSelectState, ScenarioSelectStore } from "../../../shared/stores/scenario-select.store.js";
import { PageFade } from "../../../ui/page-fade.js";
import { SCENARIO_FILTERS_BREAKPOINT } from "../../../view/filters-layout.js";
import { resultsHistoryOf } from "../../../view/results-history.js";
import { scenarioFocusHandlers, scenarioStopsOf, type ScenarioStops } from "./scenario-route-focus.js";

/** Whether the product chips were left open, kept across visits (the Filters toggle, #1096). */
const filtersMemory: FiltersMemory = { opened: false };
/** Where the shelves were scrolled, kept across visits: a trip to Take your seats and back returns to the same place. */
let scrollMemory: { readonly top: number; readonly rows: Readonly<Record<string, number>> } = { top: 0, rows: {} };

/**
 * # Choose a scenario route
 * Scenario select as a routed page: a signal watcher over `ScenarioSelectStore` that draws `mc-scenario-select-page` (the pack
 * shelves, the filters, the picked scenario's stages and the actions) and hands every press to `ScenarioSelectFlow`. The page
 * focus service carries its controller behaviour (`scenario-route-focus.ts`), and the shell's `HoverService` hears the tiles'
 * card hover. `scenes/scenario-select.ts` is only the scene identity: presses leave and launch overlays through the scene
 * (`ScreenHost`, bound to this visit), so the fades, the platform Back and the scene-keyed machinery keep working unchanged.
 *
 * @element mc-scenario-select-route
 */
export class McScenarioSelectRoute extends SignalWatcher(McRoutePage) {
  static override properties: PropertyDeclarations = { size: { state: true }, ready: { state: true } };

  declare size: { width: number; height: number };
  declare ready: boolean;

  // No page drawn (a zero-size pass, or not started): no stops and no handlers are published.
  readonly #focus = new FocusStopsController(this, () =>
    this.#stops ? { stops: this.#stops.stops, handlers: this.#handlers } : null,
  );
  #host: ScreenHost | null = null;
  #store: ScenarioSelectStore | null = null;
  #flow: ScenarioSelectFlow | null = null;
  #scenarioFocus: ScenarioFocus | null = null;
  #padFilters: PadFilters | null = null;
  #fade: PageFade | null = null;
  #stops: ScenarioStops | null = null;
  #handlers: FocusHandlers = {};
  /** Moves asked for after a change, waiting for the draw that shows it. */
  readonly #drawWaiters = new DrawWaiters();
  #arrived = false;
  #restored = false;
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
    this.dataset.scene = SCENES.scenarioSelect;
    // Its pictures are art (or set tiles), not the card: a hover shows the card however large the picture is drawn.
    this.setAttribute(HOVER_LARGE_ATTRIBUTE, "");
    // Each connect is a new visit: nothing shows until its own screen starts.
    this.ready = false;
    this.#fade = new PageFade(this);
    const visit = this.visit;
    // A page that went before the scene came up stops waiting (the signal); the owned continuation drops a hand-off that
    // lands after the page left (or restarted) in the same tick.
    visit.then(scenarioSelectVisits.when(visit.signal), (screen) => this.#start(screen, visit));
  }

  override disconnectedCallback(): void {
    // Ends this visit: its timers, listeners and awaits stop, and its screen host neither leaves nor launches any more.
    super.disconnectedCallback();
    this.#dropStops();
    this.#drawWaiters.gone();
    this.#flow?.destroy();
    this.#flow = null;
    this.#host = null;
    this.#store = null;
    this.#scenarioFocus = null;
    this.#padFilters = null;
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

  #page(): McScenarioSelectPage | null {
    return this.querySelector<McScenarioSelectPage>("mc-scenario-select-page");
  }

  #start(screen: SceneVisit<ScenarioSelectData>, visit: RouteVisit): void {
    // Nothing is allocated for a visit that is already over (left, or restarted in the same tick).
    if (!visit.alive || !this.isConnected || this.visit !== visit) return;
    const { scene, data } = screen;
    this.#arrived = false;
    this.#restored = false;
    // Everything this visit starts answers to it: a load or a press finishing after the player left touches nothing.
    const host = visitScreenHost(hostOfScene(scene), visit);
    this.#host = host;
    const store = new ScenarioSelectStore(new ScenarioSelectState(data.draft, data.seedDecks ?? []));
    this.#store = store;
    const changed = (): void => {
      if (visit.alive) store.changed();
    };
    const hints = new ScenarioHints(
      {
        now: () => performance.now(),
        nextFrame: (fn) => void requestAnimationFrame(() => fn()),
        cancelFrame: () => undefined,
        onEnd: (fn) => visit.add(fn),
        offEnd: () => undefined,
      },
      changed,
    );
    const padFilters = new PadFilters(host, changed, SCENARIO_FILTERS_BREAKPOINT, filtersMemory);
    this.#padFilters = padFilters;
    const focusCtl = this.#focus;
    const target = {
      get focused(): string | null {
        return focusCtl.focused;
      },
      // A move that lands after the visit ended (a draw wait settling as the page leaves) goes nowhere.
      focusKey: (key: string): void => visit.run(() => void focusCtl.focus(key)),
    };
    // Every wait settles: true once the next draw has settled, false once this visit ended before it.
    const afterDraw = (): Promise<boolean> => this.#drawWaiters.next(() => visit.alive);
    visit.add(() => this.#drawWaiters.gone());
    const hasStop = (key: string): boolean => this.#stops?.stops.some((stop) => stop.id === key) ?? false;
    const focus = new ScenarioFocus({
      target,
      padFilters: () => padFilters,
      chipsFolded: () => store.st.chipsFolded,
      changed,
      afterDraw,
      roster: () => this.#page()?.roster ?? null,
      rowOfKey: () => store.st.rowOfKey,
      hasStop,
    });
    this.#scenarioFocus = focus;
    const flow = new ScenarioSelectFlow({
      host,
      store,
      hints,
      padFilters,
      focus,
      target,
      page: () => this.#page(),
      afterDraw,
      hasStop,
    });
    this.#flow = flow;
    flow.search.setDocuments();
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
    // The shelves' scroll is kept for the way back, read while the page is still drawn (the scene shuts down first).
    const keepScroll = (): void => {
      const rows = this.#page()?.roster?.readScroll();
      if (rows) scrollMemory = rows;
    };
    scene.events.once("shutdown", keepScroll);
    visit.add(() => scene.events.off("shutdown", keepScroll));
    // Packs load a moment after boot and change in the Mod Store: their scenarios appear (or go) under this screen.
    visit.add(
      onLoadedPacksChange(() => {
        flow.search.setDocuments();
        changed();
      }),
    );
    // A pack picture that resolves later draws in place of the plain ground; a language switch (#390) rereads the screen.
    visit.add(onArtChange(changed));
    visit.add(onLanguageChange(changed));
    visit.listen(window, PAGE_LIVE_EVENT, () => this.requestUpdate());
    // A pack picture's blob URL went stale before its lazy image loaded: read it again, once.
    visit.listen(this, "mc-image-error", (event) => {
      const { key, src } = (event as CustomEvent<{ key?: string; src?: string | null }>).detail;
      if (key) refreshPackArt(key, src ?? undefined);
    });
    // A native button took focus (a screen reader, Tab): the route follows. A pointer press is the screen's own tap.
    followStopFocus(visit, this, (key) => void focusCtl.focus(key));

    // Inspect's "Play this villain".
    const choose = (rowId: string): void => flow.chooseFromInspect(rowId);
    scene.game.events.on("mc-choice-toggle", choose);
    visit.add(() => scene.game.events.off("mc-choice-toggle", choose));
    if (__MC_TEST_HOOKS__)
      installDebugHook({
        tiles: flow.tiles,
        selectedId: () => (store.st.picked ? (store.st.draft.scenarioId as string) : null),
        folded: () => store.st.folded,
        drilledPack: () => store.st.drill.packId,
        listRect: () => {
          const roster = this.#page()?.roster;
          return roster ? viewportBox(roster) : { x: 0, y: 0, width: 0, height: 0 };
        },
        recordText: () => store.st.recordText,
        hoverKey: () => (window as unknown as { __mcPageHover?: () => string | null }).__mcPageHover?.() ?? null,
        hoverPopover: () => pageHoverPopover(),
        boxes: () => new Map((this.#stops?.stops ?? []).map((stop) => [stop.id, viewportBox(stop.element)])),
      });
    if (store.st.draft.scenarioFilter.text.trim() !== "") flow.requestSearch(store.st.draft.scenarioFilter.text);
    this.ready = true;
    this.#fade?.in();
    visit.then(refreshUnlocks(), (didChange) => {
      if (didChange) changed();
    });
    visit.then(appSession().store.listSaves(), (saves) => {
      store.st.history = new Map(resultsHistoryOf(saves).scenarios.map((r) => [r.scenarioId, r]));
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
    const model = flow.model(this.size.width, this.size.height);
    return html`<mc-scenario-select-page
      style="position:absolute;inset:0"
      .model=${model}
      @mc-scenario-select=${(event: CustomEvent<ScenarioSelectDetail>) => flow.heard(event.detail)}
    ></mc-scenario-select-page>`;
  }

  protected override updated(): void {
    const page = this.#page();
    // Nothing drawn (a zero-width pass): the last page's stops, which press its actions, go with it.
    if (!page) return this.#dropStops();
    const flow = this.#flow;
    const host = this.#host;
    const store = this.#store;
    const focus = this.#scenarioFocus;
    const padFilters = this.#padFilters;
    if (!flow || !host || !store || !focus || !padFilters) return;
    const turn = ++this.#wiring;
    const visit = this.visit;
    // After the page's own parts have rendered: the stops are read off its `data-stop` controls.
    void settleElements(page, () => turn === this.#wiring && visit.alive && page.isConnected).then((settled) => {
      // Under an overlay the page is inert and none of its controls is a stop: keep the stops it had until it is live again.
      if (!settled || turn !== this.#wiring || !visit.alive || pageHeld(this)) return;
      if (!this.#restored && page.roster) {
        this.#restored = true;
        page.roster.restoreScroll(scrollMemory);
      }
      const padMode = (): boolean => padFilters.padMode;
      const stops = scenarioStopsOf(page, { padMode, focus });
      this.#stops = stops;
      const order = stops.stops.map((stop) => stop.id);
      focus.setOrder(order);
      this.#handlers = scenarioFocusHandlers(order, {
        host,
        focus,
        padMode,
        focused: () => this.#focus.focused,
        canContinue: () => store.st.canContinue,
        drilledPack: () => store.st.drill.packId,
        drillOut: () => flow.drillOut(),
        back: () => flow.back(),
        inspectFocused: () => {
          const key = this.#focus.focused;
          if (key !== null) stops.inspects.get(key)?.();
        },
        scroller: () => page.roster?.scroller ?? null,
      });
      this.#focus.set(stops.stops, this.#handlers);
      flow.drawn();
      if (!this.#arrived) {
        this.#arrived = true;
        flow.arrived();
      }
      this.#drawWaiters.drawn();
      if (__MC_TEST_HOOKS__)
        installFocusHooks(SCENES.scenarioSelect, {
          focused: () => this.#focus.focused,
          routes: () =>
            (this.#stops?.stops ?? []).map((stop: FocusStop) => ({ key: stop.id, rect: viewportBox(stop.element) })),
          reveal: (key) => revealStopIn(this.#stops?.stops ?? [], key),
        });
    });
  }
}

if (!customElements.get("mc-scenario-select-route"))
  customElements.define("mc-scenario-select-route", McScenarioSelectRoute);

declare global {
  interface HTMLElementTagNameMap {
    "mc-scenario-select-route": McScenarioSelectRoute;
  }
}
