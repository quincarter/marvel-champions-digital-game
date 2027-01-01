import { SignalWatcher } from "@lit-labs/signals";
import { html, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import "@mc/ui";
import "../mc-extras-page/mc-extras-page.js";
import type { McExtrasPage } from "../mc-extras-page/mc-extras-page.js";
import { musicVolume, type VolumeSurface } from "../../../audio/music-volume.js";
import type { ExtrasEventDetail } from "../../../components/extras/shared/extras-events.types.js";
import { ControlGlyphs } from "../../../dom/control-glyphs.js";
import { settleElements } from "../../../dom/element-settle.js";
import { onLoadedPacksChange } from "../../../packs/pack-registry.js";
import { onArtChange, onLanguageChange } from "../../../language-change.js";
import { extras, refreshUnlocks } from "../../../progression/progression.js";
import { McRoutePage } from "../../../router/route-page.js";
import type { RouteVisit } from "../../../router/route-visit.js";
import { followStopFocus } from "../../../router/visit-stop-focus.js";
import { extrasVisits, PROMO_CHANGED, type ExtrasSceneData } from "../../../scenes/extras.js";
import { ExtrasFlow } from "../../../scenes/extras/flow.js";
import { SCENES } from "../../../scenes/keys.js";
import type { SceneVisit } from "../../../scenes/scene-visit.js";
import { installFocusHooks, viewportBox } from "../../../services/focus/focus-hooks.js";
import type { FocusHandlers } from "../../../services/focus/focus-service.js";
import { FocusStopsController } from "../../../services/focus/focus-stops.js";
import { HOVER_LARGE_ATTRIBUTE, setHoverSource } from "../../../services/hover/hover-service.js";
import { PAGE_LIVE_EVENT, pageHeld } from "../../../services/overlay-layer.js";
import { hostOfScene, visitScreenHost } from "../../../services/screen-host.js";
import { appSession } from "../../../session.js";
import { ExtrasState, ExtrasStore } from "../../../shared/stores/extras.store.js";
import { motion } from "../../../tokens.js";
import { PageFade } from "../../../ui/page-fade.js";
import { DrawWaiters } from "../../../view/draw-waiters.js";
import { extrasFocusHandlers, extrasStopKey, extrasStopsOf, type ExtrasStops } from "./extras-route-focus.js";

/** How far into the song it is, for the Music tab's bar. */
const progressNow = () => appSession().music?.progress() ?? null;

/**
 * # Extras route
 * Extras as a routed page: a signal watcher over `ExtrasStore` that draws `mc-extras-page` (the top bar, the two doors, the
 * tab rail and the tab's shelf, or the Music tab's player over its songs) and hands every `mc-extras` press to `ExtrasFlow`.
 * The page focus service carries its controller behaviour (`extras-route-focus.ts`); the shell's `HoverService` hears the
 * promo pictures' card hover, showing that promo set's own picture, and a hold on one opens the card's Inspect. A new song,
 * the music volume moving or the viewer picking a promo (`PROMO_CHANGED`) draws the page again. `scenes/extras.ts` is only
 * the scene identity.
 *
 * @element mc-extras-route
 */
export class McExtrasRoute extends SignalWatcher(McRoutePage) {
  static override properties: PropertyDeclarations = { size: { state: true }, ready: { state: true } };

  declare size: { width: number; height: number };
  declare ready: boolean;

  // No page drawn (a zero-size pass, or not started): no stops and no handlers are published.
  readonly #focus = new FocusStopsController(this, () =>
    this.#stops ? { stops: this.#stops.stops, handlers: this.#handlers } : null,
  );
  #store: ExtrasStore | null = null;
  #flow: ExtrasFlow | null = null;
  #host: ReturnType<typeof visitScreenHost> | null = null;
  #glyphs: ControlGlyphs | null = null;
  #volume: VolumeSurface | null = null;
  #fade: PageFade | null = null;
  #draws = new DrawWaiters();
  #stops: ExtrasStops | null = null;
  #handlers: FocusHandlers = {};
  #listened = new WeakSet<HTMLElement>();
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
    this.dataset.scene = SCENES.extras;
    // The promo tiles' hover showed the card however large the tile is drawn, as the scene's popover did.
    this.setAttribute(HOVER_LARGE_ATTRIBUTE, "");
    // Each connect is a new visit: nothing shows until its own screen starts.
    this.ready = false;
    this.#fade = new PageFade(this);
    this.#draws = new DrawWaiters();
    this.#listened = new WeakSet();
    const visit = this.visit;
    // A page that went before the scene came up stops waiting (the signal); the owned continuation drops a hand-off that
    // lands after the page left (or restarted) in the same tick.
    visit.then(extrasVisits.when(visit.signal), (screen) => this.#start(screen, visit));
  }

  override disconnectedCallback(): void {
    // Ends this visit: its timers, listeners and awaits stop, and its screen host neither leaves nor launches.
    super.disconnectedCallback();
    this.#dropStops();
    this.#draws.gone();
    this.#glyphs?.dispose();
    this.#glyphs = null;
    this.#volume = null;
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

  #page(): McExtrasPage | null {
    return this.querySelector<McExtrasPage>("mc-extras-page");
  }

  #start(screen: SceneVisit<ExtrasSceneData>, visit: RouteVisit): void {
    // Nothing is allocated for a visit that is already over (left, or restarted in the same tick).
    if (!visit.alive || !this.isConnected || this.visit !== visit) return;
    const { scene, data } = screen;
    const host = visitScreenHost(hostOfScene(scene), visit);
    this.#host = host;
    const store = new ExtrasStore(new ExtrasState(data.tab));
    this.#store = store;
    // Once Back, a door or a tile has taken the screen, it is not drawn again.
    const changed = (): void => {
      if (visit.alive && !store.st.leaving) store.changed();
    };
    // The Music tab's slider shows the one shared volume, and moves with it.
    const volume = musicVolume.subscribe(changed);
    this.#volume = volume;
    visit.add(() => volume.close());
    const draws = this.#draws;
    const flow = new ExtrasFlow({
      host,
      store,
      focus: { focusKey: (key) => void this.#focus.focus(key) },
      afterDraw: () => draws.next(() => visit.alive),
      volume: () => this.#volume,
      volumeNow: () => musicVolume.value,
    });
    this.#flow = flow;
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
    // A mod campaign's picture may be read only now.
    visit.add(onArtChange(changed));
    // A pack that finishes loading while Extras is open appears on the Mod settings tab.
    visit.add(onLoadedPacksChange(changed));
    // A new song (the shuffle moving on, or Next) redraws the Music tab's player and its playing row.
    const offTrack = appSession().music?.onTrackStart(changed);
    if (offTrack) visit.add(offTrack);
    // The viewer picked or dropped a promo: the shelf says so.
    scene.events.on(PROMO_CHANGED, changed);
    visit.add(() => scene.events.off(PROMO_CHANGED, changed));
    // The viewer this visit opened goes with it (registered after the host, so it runs while the host still owns it).
    visit.add(() => host.stopOwn(SCENES.extrasViewer));
    visit.listen(window, PAGE_LIVE_EVENT, () => this.requestUpdate());
    visit.listen(this, "mc-extras", (event) => flow.heard((event as CustomEvent<ExtrasEventDetail>).detail));
    // A hold or right-click on a promo picture: the card's own Inspect.
    visit.listen(this, "mc-card-inspect", (event) => {
      const { cardId, face } = (event as CustomEvent<{ cardId: string; face?: unknown }>).detail;
      flow.inspect(cardId, face);
    });
    // The promo tiles are card pictures: the hover popover shows the hovered promo set's own picture.
    visit.listen(this, "mc-card-hover", (event) => {
      const target = event.composedPath()[0];
      flow.hovering(target instanceof HTMLElement ? target.dataset.promoSet || null : null);
    });
    visit.listen(this, "mc-card-hover-end", () => flow.hovering(null));
    visit.add(
      setHoverSource(this, () => {
        const art = flow.hoverArt();
        return art ? { art } : undefined;
      }),
    );
    // A stop's native focus (a screen reader, Tab) moves the page's focus there too.
    followStopFocus(visit, this, (key) => void this.#focus.focus(extrasStopKey(key)));
    this.ready = true;
    this.#enter(visit, changed);
  }

  /**
   * The shelf as the saves have it now: the page stays on the void until the read is in (at most
   * `motion.screenHoldMaxMs`), then fades in whole rather than being seen filling in. It draws again only when the read
   * changed something the shelf shows (an unlock, or Extras progress, which makes a new `extras()`): a second draw of the
   * whole screen was a second long frame on every visit (issue #722).
   */
  #enter(visit: RouteVisit, changed: () => void): void {
    const shown = extras();
    let entered = false;
    const enter = (): void => {
      if (entered) return;
      entered = true;
      this.#fade?.in();
    };
    if (appSession().settings.reducedMotion) enter();
    else visit.setTimeout(enter, motion.screenHoldMaxMs);
    visit.then(
      refreshUnlocks().catch(() => false),
      (read) => {
        if (read || extras() !== shown) changed();
        enter();
      },
    );
  }

  #measure(): void {
    // Once the screen is on its way out, it no longer lays itself out again.
    if (this.#store?.st.leaving) return;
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
    const model = flow.build(this.size, glyphs);
    return html`<mc-extras-page
      style="position:absolute;inset:0"
      .progress=${progressNow}
      .model=${model}
    ></mc-extras-page>`;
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
      // A tab opens where it was left; a redraw of the same tab keeps the scroll the page already has.
      const scroller = page.scroller;
      flow.placeScroll(scroller);
      if (scroller && !this.#listened.has(scroller)) {
        this.#listened.add(scroller);
        visit.listen(scroller, "scroll", () => flow.scrolled(scroller.scrollTop), { passive: true });
      }
      // Under an overlay the page is inert and none of its controls is a stop: keep the stops it had until it is live again.
      if (pageHeld(this)) return;
      const stops = extrasStopsOf(page);
      this.#stops = stops;
      this.#handlers = extrasFocusHandlers(stops.order, { host, flow, scroller: () => page.scroller });
      this.#focus.set(stops.stops, this.#handlers);
      this.#draws.drawn();
      if (__MC_TEST_HOOKS__)
        installFocusHooks(SCENES.extras, {
          focused: () => this.#focus.focused,
          routes: () => (this.#stops?.stops ?? []).map((stop) => ({ key: stop.id, rect: viewportBox(stop.element) })),
        });
    });
  }
}

if (!customElements.get("mc-extras-route")) customElements.define("mc-extras-route", McExtrasRoute);

declare global {
  interface HTMLElementTagNameMap {
    "mc-extras-route": McExtrasRoute;
  }
}
