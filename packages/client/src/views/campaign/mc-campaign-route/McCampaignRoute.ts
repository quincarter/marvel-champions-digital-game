import { SignalWatcher } from "@lit-labs/signals";
import { html, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import "@mc/ui";
import { PictureLeases } from "../../../dom/picture-leases.js";
import { SceneRender } from "../../../dom/scene-render.js";
import { onArtChange, onLanguageChange } from "../../../language-change.js";
import { appRouter } from "../../../router/app-router.js";
import { McRoutePage } from "../../../router/route-page.js";
import type { RouteVisit } from "../../../router/route-visit.js";
import { followStopFocus } from "../../../router/visit-stop-focus.js";
import { BriefingHints } from "../../../scenes/campaign/briefing/hints.js";
import type { CampaignRouteStart, CampaignScreenView } from "../../../scenes/campaign/shared/campaign-screen-host.js";
import type { SceneVisit, SceneVisitSlot } from "../../../scenes/scene-visit.js";
import { installFocusHooks, revealStopIn, viewportBox } from "../../../services/focus/focus-hooks.js";
import type { FocusHandlers } from "../../../services/focus/focus-service.js";
import { FocusStopsController } from "../../../services/focus/focus-stops.js";
import { HOVER_LARGE_ATTRIBUTE } from "../../../services/hover/hover-service.js";
import { PAGE_LIVE_EVENT, pageHeld } from "../../../services/overlay-layer.js";
import { hostOfScene, visitScreenHost, type ScreenHost } from "../../../services/screen-host.js";
import { RevisionStore } from "../../../shared/stores/revision-store.js";
import { campaignFrameOf } from "../../../view/campaign-frame.js";
import { PageFade } from "../../../ui/page-fade.js";
import { campaignFocusHandlers, campaignStopsOf, type CampaignStops } from "./campaign-route-focus.js";
import { RoutedCampaignHost } from "./campaign-route-host.js";

/** What one campaign screen's route says about itself. */
export interface CampaignRouteConfig<K extends keyof HTMLElementTagNameMap, D> {
  /** The scene identity the page stands for (`data-scene`, the focus hooks). */
  readonly sceneKey: string;
  /** The scene's visits: the page starts when its scene hands it the visit. */
  readonly visits: SceneVisitSlot<D>;
  /** The page element the screen's model is set on. */
  readonly tag: K;
  /** The ground behind the page, as the scene's camera painted it. */
  readonly background: string;
  /** Starts the screen for one visit: its events, loads and navigation, and what it paints. */
  readonly start: (start: CampaignRouteStart<K, D>) => CampaignScreenView<K>;
}

/** A leaving page takes no pointer or key press: they are stopped before they reach a control. */
const HELD_WHILE_LEAVING = [
  "pointerdown",
  "pointerup",
  "mousedown",
  "mouseup",
  "click",
  "touchstart",
  "keydown",
  "keyup",
] as const;

const NO_STOPS: CampaignStops = { byKey: new Map(), stops: [], order: [] };

/** What one visit started: dropped together when the page goes. */
interface Visit<K extends keyof HTMLElementTagNameMap> {
  readonly route: RouteVisit;
  readonly page: HTMLElementTagNameMap[K];
  readonly host: RoutedCampaignHost<K>;
  readonly screen: ScreenHost;
  readonly view: CampaignScreenView<K>;
  readonly store: RevisionStore<object>;
  readonly leases: PictureLeases;
  readonly turns: SceneRender;
}

/**
 * # Campaign route
 * A campaign screen as a routed page of the `mc-app` shell. One subclass per screen names its scene, its page element and
 * its screen module (`campaign`); this base does what every campaign page shares, the way the scene-side campaign host
 * did over the canvas before the screens were routed:
 *
 * - **Visit.** Each connect is a new visit: `ready` goes false, and the page starts only when its scene hands it the visit
 *   (`visits.when`, owned by the visit, so a page removed or put back in the same tick starts nothing for the old one).
 * - **Drawing.** A `RevisionStore` is the screen's "something changed": `host.draw()` bumps it, the render paints the
 *   screen's model on the page element at the page's own size (`campaignFrameOf`), and one render turn per draw
 *   (`SceneRender`) settles the page, gives back the picture holds the new draw did not take, and reads its stops.
 * - **Focus.** The stops go to the page focus service with the screen's own rules (`campaign-route-focus.ts`); a native
 *   focus (a screen reader, Tab) moves it; nothing reaches the page while it leaves or an overlay over it owns the input.
 * - **Hover.** The pictures' card hover goes to the shell's popover, at any size (`data-hover-large`), and stays out of
 *   the way while the screen says so (a modal chooser).
 * - **Lifetime.** Every listener, observer and timer belongs to the visit; the camera's fade-out is mirrored over the page.
 */
export abstract class McCampaignRoute<K extends keyof HTMLElementTagNameMap, D> extends SignalWatcher(McRoutePage) {
  static override properties: PropertyDeclarations = { size: { state: true }, ready: { state: true } };

  declare size: { width: number; height: number };
  declare ready: boolean;

  protected abstract readonly campaign: CampaignRouteConfig<K, D>;

  // No page drawn (not started, a zero-size pass): no stops and no handlers are published.
  readonly #focus = new FocusStopsController(this, () =>
    this.#stops ? { stops: this.#stops.stops, handlers: this.#handlers } : null,
  );
  #visit: Visit<K> | null = null;
  #stops: CampaignStops | null = null;
  #handlers: FocusHandlers = {};
  #fade: PageFade | null = null;
  /** The last render painted the page (it was ready and not leaving): its turn settles and reads the stops. */
  #painted = false;

  constructor() {
    super();
    this.size = { width: 0, height: 0 };
    this.ready = false;
  }

  protected override createRenderRoot(): HTMLElement {
    return this;
  }

  /** The visit's screen host (tests and subclasses). */
  protected get screenHost(): ScreenHost | null {
    return this.#visit?.screen ?? null;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    const { sceneKey, background, visits } = this.campaign;
    Object.assign(this.style, { position: "absolute", inset: "0", display: "block", overflow: "hidden", background });
    this.dataset.scene = sceneKey;
    // Its pictures are art, not the card: a hover shows the card however large the picture is drawn, as before.
    this.setAttribute(HOVER_LARGE_ATTRIBUTE, "");
    // Each connect is a new visit: nothing shows until its own screen starts.
    this.ready = false;
    this.#fade = new PageFade(this);
    const visit = this.visit;
    visit.then(visits.when(visit.signal), (screen) => this.#start(screen, visit));
  }

  override disconnectedCallback(): void {
    // Ends the visit: its host's signal, loads, timers, listeners and turns stop; its screen host neither leaves nor launches.
    super.disconnectedCallback();
    this.#dropStops();
    this.#visit = null;
    this.#painted = false;
    this.#fade?.destroy();
    this.#fade = null;
  }

  #dropStops(): void {
    this.#stops = null;
    this.#handlers = {};
    this.#focus.clear();
  }

  #start(screen: SceneVisit<D>, visit: RouteVisit): void {
    // Nothing is allocated for a visit that is already over (left, or restarted in the same tick).
    if (!visit.alive || !this.isConnected || this.visit !== visit) return;
    const { scene, data } = screen;
    const { tag, start } = this.campaign;
    const screenHost = visitScreenHost(hostOfScene(scene), visit);
    const page = document.createElement(tag);
    Object.assign(page.style, { position: "absolute", inset: "0" });
    const leases = new PictureLeases();
    // A pack picture blob URL went stale before its lazy image loaded: the leases read it again, once (mc-image-error).
    leases.watch(page);
    visit.add(() => leases.dispose());
    const store = new RevisionStore<object>({});
    let view: CampaignScreenView<K> | null = null;
    const focus = this.#focus;
    const host = new RoutedCampaignHost<K>({
      visit,
      sceneUp: () => screenHost.alive(),
      element: page,
      leases,
      frame: () => campaignFrameOf(this.size),
      ready: () => view?.ready?.() !== false,
      redraw: () => store.changed(),
      settled: (fn) => this.#settled(visit, fn),
      focus: {
        focus: (key) => void focus.focus(key),
        get focused() {
          return focus.focused;
        },
      },
      stops: () => (this.#visit?.route === visit ? (this.#stops ?? NO_STOPS) : NO_STOPS).byKey,
      onLeaving: () => focus.refreshRing(),
    });
    const turns = new SceneRender(() => visit.alive && !host.leaving);
    visit.add(() => turns.close());
    const hints = new BriefingHints(
      {
        now: () => performance.now(),
        nextFrame: (fn) => void requestAnimationFrame(() => fn()),
        cancelFrame: () => undefined,
        onEnd: (fn) => void visit.add(fn),
        offEnd: () => undefined,
      },
      () => host.draw(),
    );
    visit.add(() => hints.dispose());
    view = start({ scene, data, host, screen: screenHost, hints });
    this.#visit = { route: visit, page, host, screen: screenHost, view, store, leases, turns };
    this.#wire(visit, scene, page, host, view);
    this.ready = true;
    this.#fade?.in();
    store.changed();
  }

  #wire(
    visit: RouteVisit,
    scene: SceneVisit<D>["scene"],
    page: HTMLElement,
    host: RoutedCampaignHost<K>,
    view: CampaignScreenView<K>,
  ): void {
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
    visit.add(onLanguageChange(() => host.draw()));
    visit.add(onArtChange(() => host.draw()));
    visit.listen(window, PAGE_LIVE_EVENT, () => this.requestUpdate());
    const rendered = view.renderedEvent;
    if (rendered) visit.listen(page, rendered, () => void this.#visit?.turns.after(page, () => this.#syncStops()));
    for (const type of HELD_WHILE_LEAVING)
      visit.listen(
        this,
        type,
        (event) => {
          if (!host.leaving) return;
          event.stopPropagation();
          event.preventDefault();
        },
        { capture: true },
      );
    // A modal chooser over the page keeps the card popover out of its way: the hover never reaches the shell.
    visit.listen(this, "mc-card-hover", (event) => {
      if (view.hoverBlocked?.()) event.stopPropagation();
    });
    // A stop's native focus (a screen reader, Tab) moves the page's focus there too.
    followStopFocus(visit, this, (key) => {
      if (!host.leaving) this.#focus.focus(key);
    });
  }

  #measure(): void {
    const { clientWidth: width, clientHeight: height } = this;
    if (width !== this.size.width || height !== this.size.height) this.size = { width, height };
  }

  /** Waits for the draw asked for (the route's update) and the page's settle, then reads the stops and runs `fn`. */
  async #settled(visit: RouteVisit, fn: () => void): Promise<boolean> {
    await this.updateComplete;
    const current = this.#visit;
    if (!visit.alive || current?.route !== visit) return false;
    return current.turns.after(current.page, () => {
      this.#syncStops();
      fn();
    });
  }

  protected override render(): TemplateResult | typeof nothing {
    this.#painted = false;
    const current = this.#visit;
    if (!current || this.size.width === 0) return nothing;
    const { store, view, host, page, leases } = current;
    // Tracked: the page draws again when the screen says something changed.
    void store.revision;
    if (!host.leaving && host.alive && view.ready?.() !== false) {
      leases.begin();
      view.paint(page, leases, campaignFrameOf(this.size));
      this.#painted = true;
    }
    return html`${page}`;
  }

  protected override updated(): void {
    const current = this.#visit;
    if (!current) return this.#dropStops();
    const { turns, page, leases } = current;
    if (!this.#painted) {
      // A zero-size pass took the page out: no stop or handler stays published, and the turn still settling (and anything
      // it would read) is ended, so a late completion cannot register the detached elements again. A wider pass rebuilds.
      if (this.size.width === 0) {
        turns.cancel();
        leases.end();
        this.#dropStops();
      }
      return;
    }
    // One turn per draw: a newer draw or the visit ending cancels this one's wait.
    turns.render(
      page,
      () => {
        leases.end();
        this.#syncStops();
      },
      () => leases.end(),
    );
  }

  /** Reads the page's stops again and hands them to the focus service, in the order the screen arranges. */
  #syncStops(): void {
    const current = this.#visit;
    if (!current || current.host.leaving || !current.route.alive || this.size.width === 0) return;
    // Under an overlay the page is inert and none of its controls is a stop: keep the stops it had until it is live again.
    if (pageHeld(this)) return;
    const { view, page, screen, host } = current;
    const stops = campaignStopsOf(page, view.arrange?.bind(view));
    this.#stops = stops;
    this.#handlers = campaignFocusHandlers(view.focus(), stops.order, {
      leaving: () => host.leaving,
      runningKeys: () => screen.runningKeys(),
      screenKey: () => appRouter().current.scene,
    });
    this.#focus.set(stops.stops, this.#handlers);
    if (__MC_TEST_HOOKS__)
      installFocusHooks(this.campaign.sceneKey, {
        focused: () => this.#focus.focused,
        routes: () => (this.#stops?.stops ?? []).map((stop) => ({ key: stop.id, rect: viewportBox(stop.element) })),
        // A spec scrolls a stop into view the way the focus does (a row in a scrolling list).
        reveal: (key) => {
          const stop = this.#stops?.byKey.get(key);
          if (stop?.ensureVisible) stop.ensureVisible();
          else revealStopIn(this.#stops?.stops ?? [], key);
        },
      });
  }
}
