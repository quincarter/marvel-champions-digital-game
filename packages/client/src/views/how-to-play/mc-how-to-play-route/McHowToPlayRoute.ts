import { SignalWatcher } from "@lit-labs/signals";
import { html, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import "@mc/ui";
import "../mc-how-to-play-page/mc-how-to-play-page.js";
import type { McHowToPlayPage } from "../mc-how-to-play-page/mc-how-to-play-page.js";
import type { LearnEventDetail } from "../../../components/learn/shared/learn-events.types.js";
import { ControlGlyphs } from "../../../dom/control-glyphs.js";
import { settleElements } from "../../../dom/element-settle.js";
import { onGuidePrefsChange } from "../../../guide/guide-store.js";
import { onLanguageChange } from "../../../language-change.js";
import { McRoutePage } from "../../../router/route-page.js";
import type { RouteVisit } from "../../../router/route-visit.js";
import { followStopFocus } from "../../../router/visit-stop-focus.js";
import { howToPlayVisits, type HowToPlayData } from "../../../scenes/how-to-play.js";
import { HowToPlayFlow } from "../../../scenes/how-to-play/flow.js";
import { SCENES } from "../../../scenes/keys.js";
import type { SceneVisit } from "../../../scenes/scene-visit.js";
import { installFocusHooks, viewportBox, type Box } from "../../../services/focus/focus-hooks.js";
import type { FocusHandlers } from "../../../services/focus/focus-service.js";
import { FocusStopsController } from "../../../services/focus/focus-stops.js";
import { PAGE_LIVE_EVENT, pageHeld } from "../../../services/overlay-layer.js";
import { hostOfScene, visitScreenHost } from "../../../services/screen-host.js";
import { HowToPlayStore } from "../../../shared/stores/how-to-play.store.js";
import { PageFade } from "../../../ui/page-fade.js";
import { howToPlayFocusHandlers, howToPlayStopsOf, type HowToPlayStops } from "./how-to-play-route-focus.js";

/** Where the body was scrolled to: kept across visits (coming back from a lesson page), as the scene kept it. */
let lastScrollTop = 0;

/**
 * # How to play route
 * The learning hub as a routed page: a signal watcher over `HowToPlayStore` that draws `mc-how-to-play-page` (the lessons,
 * the aspects, the Rules reference, the box pages and Continue learning) and hands every `mc-learn` press to
 * `HowToPlayFlow`. The page focus service carries its controller behaviour (`how-to-play-route-focus.ts`).
 * `scenes/how-to-play.ts` is only the scene identity.
 *
 * @element mc-how-to-play-route
 */
export class McHowToPlayRoute extends SignalWatcher(McRoutePage) {
  static override properties: PropertyDeclarations = { size: { state: true }, ready: { state: true } };

  declare size: { width: number; height: number };
  declare ready: boolean;

  // No page drawn (a zero-size pass, or not started): no stops and no handlers are published.
  readonly #focus = new FocusStopsController(this, () =>
    this.#stops ? { stops: this.#stops.stops, handlers: this.#handlers } : null,
  );
  #store: HowToPlayStore | null = null;
  #flow: HowToPlayFlow | null = null;
  #host: ReturnType<typeof visitScreenHost> | null = null;
  #glyphs: ControlGlyphs | null = null;
  #fade: PageFade | null = null;
  #stops: HowToPlayStops | null = null;
  #handlers: FocusHandlers = {};
  /** The body's scroller this visit follows (its scroll position is kept for the next visit). */
  #scroller: HTMLElement | null = null;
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
    this.dataset.scene = SCENES.howToPlay;
    // Each connect is a new visit: nothing shows until its own screen starts.
    this.ready = false;
    this.#fade = new PageFade(this);
    this.#scroller = null;
    const visit = this.visit;
    // A page that went before the scene came up stops waiting (the signal); the owned continuation drops a hand-off that
    // lands after the page left (or restarted) in the same tick.
    visit.then(howToPlayVisits.when(visit.signal), (screen) => this.#start(screen, visit));
  }

  override disconnectedCallback(): void {
    // Ends this visit: its timers, listeners and awaits stop, and its screen host neither leaves nor launches.
    super.disconnectedCallback();
    this.#dropStops();
    this.#glyphs?.dispose();
    this.#glyphs = null;
    this.#flow = null;
    this.#host = null;
    this.#store = null;
    this.#scroller = null;
    this.#fade?.destroy();
    this.#fade = null;
  }

  #dropStops(): void {
    this.#wiring++;
    this.#stops = null;
    this.#handlers = {};
    this.#focus.clear();
  }

  #page(): McHowToPlayPage | null {
    return this.querySelector<McHowToPlayPage>("mc-how-to-play-page");
  }

  #start(screen: SceneVisit<HowToPlayData>, visit: RouteVisit): void {
    // Nothing is allocated for a visit that is already over (left, or restarted in the same tick).
    if (!visit.alive || !this.isConnected || this.visit !== visit) return;
    const { scene } = screen;
    const host = visitScreenHost(hostOfScene(scene), visit);
    this.#host = host;
    const store = new HowToPlayStore();
    this.#store = store;
    const changed = (): void => {
      if (visit.alive) store.changed();
    };
    this.#flow = new HowToPlayFlow({ host, store, signal: visit.signal });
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
    // A lesson finished, or the level changed: the ticks, the NEXT stamp and Continue learning follow.
    visit.add(onGuidePrefsChange(changed));
    visit.listen(window, PAGE_LIVE_EVENT, () => this.requestUpdate());
    visit.listen(this, "mc-learn", (event) => this.#flow?.heard((event as CustomEvent<LearnEventDetail>).detail));
    // A stop's native focus (a screen reader, Tab) moves the page's focus there too.
    followStopFocus(visit, this, (key) => void this.#focus.focus(key));
    this.ready = true;
    this.#fade?.in();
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
    return html`<mc-how-to-play-page
      style="position:absolute;inset:0"
      .mode=${build.mode}
      .model=${build.model}
    ></mc-how-to-play-page>`;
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
      if (!settled || turn !== this.#wiring || !visit.alive) return;
      this.#followScroll(page, visit);
      // Under an overlay the page is inert and none of its controls is a stop: keep the stops it had until it is live again.
      if (pageHeld(this)) return;
      const modules = store.st.modules;
      if (!modules) return;
      const stops = howToPlayStopsOf(page, modules);
      this.#stops = stops;
      this.#handlers = howToPlayFocusHandlers(stops.order, {
        host,
        flow,
        scroller: () => page.scroller,
        height: () => this.size.height,
      });
      this.#focus.set(stops.stops, this.#handlers);
      if (__MC_TEST_HOOKS__) this.#installHooks(page);
    });
  }

  /** The first settled draw reads the body from where the last visit left it, and every scroll after is remembered. */
  #followScroll(page: McHowToPlayPage, visit: RouteVisit): void {
    const scroller = page.scroller;
    if (!scroller || scroller === this.#scroller) return;
    const first = this.#scroller === null;
    this.#scroller = scroller;
    if (first) scroller.scrollTop = lastScrollTop;
    visit.listen(scroller, "scroll", () => {
      if (this.#scroller === scroller) lastScrollTop = scroller.scrollTop;
    });
  }

  /** Dev e2e hooks (never referenced by product code): the focus state, and each row's box on screen right now. */
  #installHooks(page: McHowToPlayPage): void {
    const stops = (): readonly { id: string; element: HTMLElement }[] => this.#stops?.stops ?? [];
    const boxOf = (key: string): Box => {
      const element = stops().find((stop) => stop.id === key)?.element;
      return element ? viewportBox(element) : { x: 0, y: 0, width: 0, height: 0 };
    };
    installFocusHooks(SCENES.howToPlay, {
      focused: () => this.#focus.focused,
      routes: () => stops().map((stop) => ({ key: stop.id, rect: viewportBox(stop.element) })),
    });
    const modules = this.#store?.st.modules;
    if (!modules) return;
    (window as unknown as { __mcHowToPlayDebug?: unknown }).__mcHowToPlayDebug = {
      viewport: () => {
        const scroller = page.scroller;
        return scroller ? viewportBox(scroller) : { x: 0, y: 0, width: this.size.width, height: this.size.height };
      },
      lessons: () => modules.lessons.map((l) => ({ id: l.id, ...boxOf(`lesson:${l.id}`) })),
      aspects: () => modules.aspects.map((a) => ({ id: a.aspect, ...boxOf(`aspect:${a.aspect}`) })),
      reference: () => boxOf("reference"),
      boxes: () => modules.boxes.map((bx) => ({ id: bx.id, title: bx.title, ...boxOf(`box:${bx.id}`) })),
    };
  }
}

if (!customElements.get("mc-how-to-play-route")) customElements.define("mc-how-to-play-route", McHowToPlayRoute);

declare global {
  interface HTMLElementTagNameMap {
    "mc-how-to-play-route": McHowToPlayRoute;
  }
}
