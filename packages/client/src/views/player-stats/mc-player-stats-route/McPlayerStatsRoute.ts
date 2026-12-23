import { onLoadedPacksChange } from "../../../packs/pack-registry.js";
import { SignalWatcher } from "@lit-labs/signals";
import { html, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import "@mc/ui";
import "../mc-player-stats-page/mc-player-stats-page.js";
import type { McPlayerStatsPage } from "../mc-player-stats-page/mc-player-stats-page.js";
import {
  STATS_MORE_CHANGED,
  STATS_RENDERED,
  type StatsEventDetail,
} from "../../../components/player-stats/shared/stats-events.types.js";
import { ControlGlyphs } from "../../../dom/control-glyphs.js";
import { deepActiveElement } from "../../../dom/element-stops.js";
import { settleElements } from "../../../dom/element-settle.js";
import { PictureLeases } from "../../../dom/picture-leases.js";
import { onLanguageChange } from "../../../language-change.js";
import { McRoutePage } from "../../../router/route-page.js";
import type { RouteVisit } from "../../../router/route-visit.js";
import { followStopFocus } from "../../../router/visit-stop-focus.js";
import { currentKeyboardHand } from "../../../scenes/board/input.js";
import { SCENES } from "../../../scenes/keys.js";
import { playerStatsVisits, type PlayerStatsData } from "../../../scenes/player-stats.js";
import { pickStatsArt } from "../../../scenes/player-stats-art.js";
import { installStatsDebug } from "../../../scenes/player-stats-debug.js";
import { watchStatsArt } from "../../../scenes/player-stats-looks.js";
import { readStatsDecks } from "../../../scenes/player-stats/deck-showcase.js";
import { PlayerStatsFlow } from "../../../scenes/player-stats/flow.js";
import { readPlayerStats } from "../../../scenes/player-stats/read.js";
import type { SceneVisit } from "../../../scenes/scene-visit.js";
import { installFocusHooks, viewportBox } from "../../../services/focus/focus-hooks.js";
import type { FocusHandlers } from "../../../services/focus/focus-service.js";
import { FocusStopsController } from "../../../services/focus/focus-stops.js";
import { HOVER_LARGE_ATTRIBUTE } from "../../../services/hover/hover-service.js";
import { PAGE_LIVE_EVENT, pageHeld } from "../../../services/overlay-layer.js";
import { hostOfScene, visitScreenHost, type ScreenHost } from "../../../services/screen-host.js";
import { PlayerStatsState, PlayerStatsStore } from "../../../shared/stores/player-stats.store.js";
import { onSyncApplied } from "../../../sync/sync-events.js";
import { watchSyncChip, type SyncChipWatch } from "../../../sync/sync-chip-watch.js";
import { PageFade } from "../../../ui/page-fade.js";
import { DrawWaiters } from "../../../view/draw-waiters.js";
import { isTextEntry } from "../../../view/keyboard-intent.js";
import {
  playerStatsFocusHandlers,
  playerStatsStopsOf,
  statsKeyOf,
  type PlayerStatsStops,
} from "./player-stats-route-focus.js";
import { StatsBackdropDom } from "./stats-backdrop.js";

/** The shell's card popover, read for the e2e hook: its box while it shows. */
const popoverBox = (): { x: number; y: number; width: number; height: number } | null => {
  const popover = document.querySelector<HTMLElement>(".mc-hover-popover");
  return popover && popover.style.display !== "none" ? viewportBox(popover) : null;
};

/**
 * # Your stats route
 * Your stats as a routed page (the screen, from the Title, Decks & Collection or the Trophy Room): a signal watcher over
 * `PlayerStatsStore` that draws the wallpaper (`stats-backdrop.ts`) and `mc-player-stats-page` over it, and hands every
 * `mc-player-stats` press to `PlayerStatsFlow`. The page focus service carries its controller behaviour
 * (`player-stats-route-focus.ts`); the shell's `HoverService` hears the pictures' card hover, and a hold on a picture opens
 * the card's Inspect sheet. `scenes/player-stats.ts` is only the scene identity; the overlay over Settings or Pause is
 * still mounted by the scene (`scenes/player-stats/overlay.ts`).
 *
 * @element mc-player-stats-route
 */
export class McPlayerStatsRoute extends SignalWatcher(McRoutePage) {
  static override properties: PropertyDeclarations = { size: { state: true }, ready: { state: true } };

  declare size: { width: number; height: number };
  declare ready: boolean;

  // No page drawn (a zero-size pass, or not started): no stops and no handlers are published.
  readonly #focus = new FocusStopsController(this, () =>
    this.#stops ? { stops: this.#stops.stops, handlers: this.#handlers } : null,
  );
  #store: PlayerStatsStore | null = null;
  #flow: PlayerStatsFlow | null = null;
  #host: ScreenHost | null = null;
  #glyphs: ControlGlyphs | null = null;
  #leases: PictureLeases | null = null;
  #sync: SyncChipWatch | null = null;
  #backdrop: StatsBackdropDom | null = null;
  #fade: PageFade | null = null;
  #draws = new DrawWaiters();
  #stops: PlayerStatsStops | null = null;
  #handlers: FocusHandlers = {};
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
    this.dataset.scene = SCENES.playerStats;
    // Its pictures are art as often as cards (a villain, a hero's tile): a hover shows the card however large it is drawn.
    this.setAttribute(HOVER_LARGE_ATTRIBUTE, "");
    // Each connect is a new visit: nothing shows until its own screen starts.
    this.ready = false;
    this.#fade = new PageFade(this);
    this.#draws = new DrawWaiters();
    const visit = this.visit;
    // A page that went before the scene came up stops waiting (the signal); the owned continuation drops a hand-off that
    // lands after the page left (or restarted) in the same tick.
    visit.then(playerStatsVisits.when(visit.signal), (screen) => this.#start(screen, visit));
  }

  override disconnectedCallback(): void {
    // Ends this visit: its timers, listeners and awaits stop, and its screen host neither leaves nor launches.
    super.disconnectedCallback();
    this.#dropStops();
    this.#draws.gone();
    this.#glyphs?.dispose();
    this.#glyphs = null;
    this.#leases?.dispose();
    this.#leases = null;
    this.#sync?.stop();
    this.#sync = null;
    this.#backdrop = null;
    this.#flow = null;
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

  #page(): McPlayerStatsPage | null {
    return this.querySelector<McPlayerStatsPage>("mc-player-stats-page");
  }

  #start(screen: SceneVisit<PlayerStatsData>, visit: RouteVisit): void {
    // Nothing is allocated for a visit that is already over (left, or restarted in the same tick).
    if (!visit.alive || !this.isConnected || this.visit !== visit) return;
    const { scene, data } = screen;
    const host = visitScreenHost(hostOfScene(scene), visit);
    this.#host = host;
    const store = new PlayerStatsStore(new PlayerStatsState(data));
    this.#store = store;
    const changed = (): void => {
      if (visit.alive) store.changed();
    };
    const sync = watchSyncChip(changed);
    this.#sync = sync;
    visit.add(() => sync.stop());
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
    const draws = this.#draws;
    const flow = new PlayerStatsFlow({
      host,
      store,
      focus: {
        focused: () => this.#focus.focused,
        focusKey: (key) => void this.#focus.focus(key),
        has: (key) => this.#stops?.stops.some((stop) => stop.id === key) ?? false,
      },
      afterDraw: () => draws.next(() => visit.alive),
      alive: () => visit.alive,
      read: readPlayerStats,
      decks: readStatsDecks,
      byKeys: () => {
        const mode = glyphs.snapshot?.state.mode;
        return mode === "keyboard" || mode === "pad";
      },
      page: () => this.#page(),
      close: () => undefined,
      syncNow: () => sync.syncNow(),
    });
    this.#flow = flow;
    const leases = new PictureLeases();
    this.#leases = leases;
    // A pack scan that fails to load reads its file again (`mc-image-error` from a picture with a retry key).
    leases.watch(this);
    this.#measure();
    const resize = new ResizeObserver(() => this.#measure());
    resize.observe(this);
    visit.add(() => resize.disconnect());
    // This visit's wallpaper, never the last visit's while there is a choice.
    this.#backdrop = new StatsBackdropDom(
      pickStatsArt(this.size.width > 0 ? this.size : { width: window.innerWidth, height: window.innerHeight }),
      (target, type, fn) => void visit.listen(target, type, fn),
      () => this.requestUpdate(),
    );
    // The screen's own fade: a camera fade-out (goToScreen) is mirrored over the page for the same length and colour.
    const camera = scene.cameras.main;
    const fadeOut = (_c: unknown, _e: unknown, duration: number, r: number, g: number, b: number): void =>
      this.#fade?.out(duration, { r, g, b });
    camera.on("camerafadeoutstart", fadeOut);
    visit.add(() => camera.off("camerafadeoutstart", fadeOut));
    // Pictures arrive after the first draw, and older games being filled in (#529) move the Overview's note.
    for (const off of watchStatsArt(scene, { redraw: changed, reload: () => void flow.load() }, (fn) =>
      visit.setTimeout(fn, 0),
    ))
      visit.add(off);
    // Installed packs load on their own (a reload on this page can come first): their precons have Showcase buttons too.
    visit.add(onLoadedPacksChange(() => void flow.load()));
    // A sync that brings in games from another device counts them at once.
    visit.add(onSyncApplied(() => void flow.load()));
    // A language change redraws the page's own words, and reads the saves again: the lists the worker builds (its
    // translated card and set names) are worded in the language it was asked in (`loadPlayerStats`).
    visit.add(
      onLanguageChange(() => {
        changed();
        void flow.load();
      }),
    );
    visit.listen(window, PAGE_LIVE_EVENT, () => this.requestUpdate());
    visit.listen(this, "mc-player-stats", (event) => flow.heard((event as CustomEvent<StatsEventDetail>).detail));
    // A part drew on its own (a list's rows): its stops may have changed.
    visit.listen(this, STATS_RENDERED, () => this.#wire());
    // A "Show more" popup opened or closed (#1135): the flow builds only that strip's list and moves the ring.
    visit.listen(this, STATS_MORE_CHANGED, (event) => {
      const { id, previous } = (event as CustomEvent<{ id: string | null; previous: string | null }>).detail;
      flow.moreChanged(id, previous);
    });
    // A hold or right-click on a card picture: the card's own Inspect sheet.
    visit.listen(this, "mc-card-inspect", (event) => {
      const { cardId, face } = (event as CustomEvent<{ cardId: string; face?: unknown }>).detail;
      flow.inspectHeld(cardId, face);
    });
    // Inspect opened from here closes with the visit.
    visit.add(() => host.stopOwn(SCENES.inspect));
    // The keyboard's You / Everyone switch, and its Peek key as the zone key (`statsKeyOf`), ahead of the focus service.
    visit.listen(window, "keydown", (event) => this.#key(event as KeyboardEvent), { capture: true });
    // A stop's native focus (a screen reader, Tab) moves the page's focus there too.
    followStopFocus(visit, this, (key) => void this.#focus.focus(key));
    this.ready = true;
    this.#fade?.in();
    visit.then(flow.load(true), () => undefined);
  }

  #key(event: KeyboardEvent): void {
    if (event.defaultPrevented || !this.#stops || this.#handlers.blocked?.()) return;
    const origin = (event.composedPath?.()[0] ?? event.target) as Element | null;
    if (isTextEntry(origin) || isTextEntry(deepActiveElement())) return;
    const key = statsKeyOf(event, currentKeyboardHand());
    if (key === null) return;
    event.preventDefault();
    if (key === "source") this.#flow?.toggleSource();
    else this.#flow?.stepTab(key === "tab-previous" ? -1 : 1);
  }

  #measure(): void {
    const { clientWidth: width, clientHeight: height } = this;
    if (width !== this.size.width || height !== this.size.height) this.size = { width, height };
  }

  protected override render(): TemplateResult | typeof nothing {
    const store = this.#store;
    const flow = this.#flow;
    const glyphs = this.#glyphs;
    const leases = this.#leases;
    if (!store || !flow || !glyphs || !leases || this.size.width === 0) return nothing;
    // Tracked: the page draws again when the store says something changed.
    void store.revision;
    glyphs.reset();
    const build = flow.build(this.size, { leases, glyphs, sync: this.#sync?.chip() ?? null });
    return html`${this.#backdrop?.render() ?? nothing}
      <mc-player-stats-page
        style="position:absolute;inset:0"
        .mode=${build.mode}
        .model=${build.model}
      ></mc-player-stats-page>`;
  }

  protected override updated(): void {
    if (!this.#page()) return this.#dropStops();
    this.#glyphs?.settled();
    this.#wire();
  }

  /** Once the page and its parts have settled: gives back the last pass's pictures, then reads the stops. */
  #wire(): void {
    const page = this.#page();
    const flow = this.#flow;
    const host = this.#host;
    if (!page || !flow || !host) return;
    const turn = ++this.#wiring;
    const visit = this.visit;
    void settleElements(page, () => turn === this.#wiring && visit.alive && page.isConnected).then((settled) => {
      if (!settled || turn !== this.#wiring || !visit.alive) return;
      // The new pictures are mounted: the ones the last pass held are given back now.
      this.#leases?.end();
      // Under an overlay the page is inert and none of its controls is a stop: keep the stops it had until it is live again.
      if (pageHeld(this)) return;
      const stops = playerStatsStopsOf(page);
      this.#stops = stops;
      this.#handlers = playerStatsFocusHandlers(stops.order, { host, flow, page: () => this.#page() });
      this.#focus.set(stops.stops, this.#handlers);
      this.#draws.drawn();
      if (__MC_TEST_HOOKS__) this.#installHooks();
    });
  }

  #installHooks(): void {
    // Inside the method too: a class method is never dropped from a build, so its body must fold away on its own.
    if (!__MC_TEST_HOOKS__) return;
    installFocusHooks(SCENES.playerStats, {
      focused: () => this.#focus.focused,
      routes: () =>
        (this.#stops?.stops ?? []).map((stop) => ({ key: stop.id, rect: stop.box?.() ?? viewportBox(stop.element) })),
    });
    installStatsDebug({
      page: () => this.#page(),
      boxOf: viewportBox,
      hoverShown: () => (window as unknown as { __mcPageHover?: () => string | null }).__mcPageHover?.() ?? null,
      hoverRect: popoverBox,
      backdrop: () => this.#backdrop?.drawn ?? null,
    });
  }
}

if (!customElements.get("mc-player-stats-route")) customElements.define("mc-player-stats-route", McPlayerStatsRoute);

declare global {
  interface HTMLElementTagNameMap {
    "mc-player-stats-route": McPlayerStatsRoute;
  }
}
