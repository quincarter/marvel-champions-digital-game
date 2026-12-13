import { SignalWatcher } from "@lit-labs/signals";
import { html, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import "@mc/ui";
import "../mc-trophy-room-page/mc-trophy-room-page.js";
import type { McTrophyRoomPage } from "../mc-trophy-room-page/McTrophyRoomPage.js";
import { artLanguageNow } from "../../../art/art-source.js";
import type { TrophyRoomEventDetail } from "../../../components/trophy-room/shared/trophy-room-events.types.js";
import { ControlGlyphs } from "../../../dom/control-glyphs.js";
import { settleElements } from "../../../dom/element-settle.js";
import { ScrollMemory } from "../../../dom/scroll-memory.js";
import { onLanguageChange } from "../../../language-change.js";
import { onProgressRead, refreshUnlocks } from "../../../progression/progression.js";
import { McRoutePage } from "../../../router/route-page.js";
import type { RouteVisit } from "../../../router/route-visit.js";
import { followStopFocus } from "../../../router/visit-stop-focus.js";
import { SCENES } from "../../../scenes/keys.js";
import type { SceneVisit } from "../../../scenes/scene-visit.js";
import { trophyRoomVisits, type TrophyRoomData } from "../../../scenes/trophy-room.js";
import { TrophyRoomFlow } from "../../../scenes/trophy-room/flow.js";
import { TrophySearch } from "../../../scenes/trophy-room/trophy-search.js";
import { installFocusHooks, viewportBox } from "../../../services/focus/focus-hooks.js";
import type { FocusHandlers } from "../../../services/focus/focus-service.js";
import { FocusStopsController } from "../../../services/focus/focus-stops.js";
import { PAGE_LIVE_EVENT, pageHeld } from "../../../services/overlay-layer.js";
import { hostOfScene, visitScreenHost } from "../../../services/screen-host.js";
import { TrophyRoomStore } from "../../../shared/stores/trophy-room.store.js";
import { PageFade } from "../../../ui/page-fade.js";
import { cardNamesReady, loadCardNames } from "../../../view/card-names.js";
import { cardTextReady, loadCardText } from "../../../view/card-text.js";
import { DrawWaiters } from "../../../view/draw-waiters.js";
import {
  revealTrophyStop,
  trophyRoomFocusHandlers,
  trophyRoomStopsOf,
  trophyRouteStops,
  type TrophyRoomStops,
} from "./trophy-room-route-focus.js";

/** Where the list was left: kept across redraws and visits, as the scene kept it. */
const scrollMemory = new ScrollMemory();
/** The key a search's results keep their place under in that memory (`mc-trophy-list`'s, apart from the families'). */
const SEARCH_PLACE = "search";

/**
 * # Trophy Room route
 * The Trophy Room as a routed page: a signal watcher over `TrophyRoomStore` that draws `mc-trophy-room-page` (the rank
 * header, the filters, the families and their achievements, and an achievement's sheet) and hands every
 * `mc-trophy-room` press to `TrophyRoomFlow`. The page focus service carries its controller behaviour
 * (`trophy-room-route-focus.ts`). `scenes/trophy-room.ts` is only the scene identity.
 *
 * @element mc-trophy-room-route
 */
export class McTrophyRoomRoute extends SignalWatcher(McRoutePage) {
  static override properties: PropertyDeclarations = { size: { state: true }, ready: { state: true } };

  declare size: { width: number; height: number };
  declare ready: boolean;

  // No page drawn (a zero-size pass, or not started): no stops and no handlers are published.
  readonly #focus = new FocusStopsController(this, () =>
    this.#stops ? { stops: this.#stops.stops, handlers: this.#handlers } : null,
  );
  #store: TrophyRoomStore | null = null;
  #flow: TrophyRoomFlow | null = null;
  #host: ReturnType<typeof visitScreenHost> | null = null;
  #glyphs: ControlGlyphs | null = null;
  #fade: PageFade | null = null;
  #draws = new DrawWaiters();
  #stops: TrophyRoomStops | null = null;
  #handlers: FocusHandlers = {};
  /** The sheet was up at the last wiring: Close takes the focus once, as the sheet opens. */
  #sheetWired = false;
  #wiring = 0;
  /** The list drawn last shows a search's results (not the families). */
  #drawnSearch = false;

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
    this.dataset.scene = SCENES.trophyRoom;
    // Each connect is a new visit: nothing shows until its own screen starts.
    this.ready = false;
    this.#fade = new PageFade(this);
    this.#draws = new DrawWaiters();
    const visit = this.visit;
    // A page that went before the scene came up stops waiting (the signal); the owned continuation drops a hand-off that
    // lands after the page left (or restarted) in the same tick.
    visit.then(trophyRoomVisits.when(visit.signal), (screen) => this.#start(screen, visit));
  }

  override disconnectedCallback(): void {
    // Ends this visit: its timers, listeners and awaits stop, and its screen host neither leaves nor launches.
    super.disconnectedCallback();
    this.#dropStops();
    this.#draws.gone();
    this.#glyphs?.dispose();
    this.#glyphs = null;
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
    this.#sheetWired = false;
    this.#focus.clear();
  }

  #page(): McTrophyRoomPage | null {
    return this.querySelector<McTrophyRoomPage>("mc-trophy-room-page");
  }

  #start(screen: SceneVisit<TrophyRoomData>, visit: RouteVisit): void {
    // Nothing is allocated for a visit that is already over (left, or restarted in the same tick).
    if (!visit.alive || !this.isConnected || this.visit !== visit) return;
    const { scene } = screen;
    const host = visitScreenHost(hostOfScene(scene), visit);
    this.#host = host;
    const store = new TrophyRoomStore();
    this.#store = store;
    // The search is new at each visit: results scrolled in an earlier one are not put back.
    scrollMemory.reset(SEARCH_PLACE);
    this.#drawnSearch = false;
    const changed = (): void => {
      if (visit.alive) store.changed();
    };
    const draws = this.#draws;
    // The search ranks in a worker; it ends with the visit, and an answer after that draws nothing.
    const search = new TrophySearch(changed, () => visit.alive);
    visit.add(() => search.destroy());
    this.#flow = new TrophyRoomFlow({
      host,
      store,
      search,
      focus: { focused: () => this.#focus.focused, focusKey: (key) => void this.#focus.focus(key) },
      afterDraw: () => draws.next(() => visit.alive),
      resetScroll: () => {
        // The results have their own place; the families' (`list`) stays as it was.
        scrollMemory.reset(SEARCH_PLACE);
        const page = this.#page();
        const list = page?.listScroller;
        // The list's own box moves only while it shows results: the families' box is not the results' to move (its
        // place would be overwritten); a list drawn for the new search starts at the top by its reset place.
        if (list && this.#drawnSearch) list.scrollTop = 0;
        // The page body too, while it is the one that scrolls.
        const body = page?.activeScroller;
        if (body && body !== list) body.scrollTop = 0;
      },
    });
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
    visit.add(onLanguageChange(changed));
    // A sync that brings in games from another device reads progress again (`sync/sync-wiring.ts`): show what it earned.
    visit.add(
      onProgressRead((progress) => {
        if (progress) changed();
      }),
    );
    visit.listen(window, PAGE_LIVE_EVENT, () => this.requestUpdate());
    visit.listen(this, "mc-trophy-room", (event) =>
      this.#flow?.heard((event as CustomEvent<TrophyRoomEventDetail>).detail),
    );
    // A stop's native focus (a screen reader, Tab) moves the page's focus there too.
    followStopFocus(visit, this, (key) => void this.#focus.focus(key));
    this.ready = true;
    this.#fade?.in();
    // The words measured before the fonts were in: lay the bar out again once they are.
    if (typeof document !== "undefined" && document.fonts?.ready) visit.then(document.fonts.ready, changed);
    // Proper names inside the achievements come from the language's card tables: draw again once they are in.
    const lang = artLanguageNow();
    if (!cardNamesReady(lang) || !cardTextReady(lang))
      visit.then(Promise.all([loadCardNames(lang), loadCardText(lang)]), changed);
    // Saves may have changed since Boot read them (a game just won): read again, then draw once more.
    visit.then(
      refreshUnlocks().catch(() => false),
      changed,
    );
  }

  #measure(): void {
    const { clientWidth: width, clientHeight: height } = this;
    if (width !== this.size.width || height !== this.size.height) this.size = { width, height };
  }

  protected override render(): TemplateResult | typeof nothing {
    const store = this.#store;
    const flow = this.#flow;
    const glyphs = this.#glyphs;
    if (!store || !flow || !glyphs || this.size.width === 0) return nothing;
    // Tracked: the page draws again when the store says something changed.
    void store.revision;
    glyphs.reset();
    const build = flow.build(this.size, glyphs);
    this.#drawnSearch = build.model.list?.searching === true;
    return html`<mc-trophy-room-page
      style="position:absolute;inset:0"
      .scrollMemory=${scrollMemory}
      .model=${build.model}
    ></mc-trophy-room-page>`;
  }

  protected override updated(): void {
    const page = this.#page();
    if (!page) return this.#dropStops();
    const flow = this.#flow;
    const host = this.#host;
    const store = this.#store;
    if (!flow || !host || !store) return;
    this.#glyphs?.settled();
    const turn = ++this.#wiring;
    const visit = this.visit;
    void settleElements(page, () => turn === this.#wiring && visit.alive && page.isConnected).then((settled) => {
      // Under an overlay the page is inert and none of its controls is a stop: keep the stops it had until it is live again.
      if (!settled || turn !== this.#wiring || !visit.alive || pageHeld(this)) return;
      const st = store.st;
      const sheetOpen = st.open !== null;
      const stops = trophyRoomStopsOf(page, st.rows, st.filtersOpen, sheetOpen);
      this.#stops = stops;
      this.#handlers = trophyRoomFocusHandlers(stops.order, { host, flow, scroller: () => page.activeScroller });
      this.#focus.set(stops.stops, this.#handlers);
      // The sheet's Close takes the focus as the sheet opens.
      if (sheetOpen && !this.#sheetWired) this.#focus.focus("close");
      this.#sheetWired = sheetOpen;
      this.#draws.drawn();
      if (__MC_TEST_HOOKS__)
        installFocusHooks(SCENES.trophyRoom, {
          focused: () => this.#focus.focused,
          routes: () =>
            (this.#stops ? trophyRouteStops(this.#stops) : []).map((stop) => ({
              key: stop.id,
              rect: viewportBox(stop.element),
            })),
          reveal: (key) => {
            if (this.#stops) revealTrophyStop(this.#stops, key);
          },
        });
    });
  }
}

if (!customElements.get("mc-trophy-room-route")) customElements.define("mc-trophy-room-route", McTrophyRoomRoute);

declare global {
  interface HTMLElementTagNameMap {
    "mc-trophy-room-route": McTrophyRoomRoute;
  }
}
