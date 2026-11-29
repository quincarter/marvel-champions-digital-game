/**
 * The one small host every campaign screen's scene owns: what a screen element needs from the canvas around it, composed from the
 * pieces that already exist rather than written again in each scene.
 *
 * - **Mounting** (`dom/element-region.ts`): the page element in a panel region over the canvas, with the card hover popover
 *   drawn in the canvas (its box a hole in the panel) and the cards' hover events read from the page.
 * - **Rendering** (`dom/scene-render.ts`): one render turn per draw. The page's model is set, the tree settles, and only the
 *   latest turn of an open visit wires what reads the drawn page (the focus stops, the picture holds).
 * - **Art** (`dom/picture-leases.ts`): one lease set per visit, bracketing every draw and given back at the end.
 * - **Focus** (`scenes/focus-route.ts`): the route, built once per visit; its stops are read from the page after each draw and
 *   whenever a section says it changed its own controls (`<event>-rendered`), and a native focus (a screen reader, Tab) moves it.
 * - **Lifetime**: `signal` is this visit's AbortSignal. It aborts when the scene shuts down or the screen hands over to another,
 *   so an async load that returns late checks `host.signal.aborted` (or passes the signal on) and does nothing; a scene object is
 *   reused across visits, so `alive` alone is not a visit.
 *
 * A screen keeps its own model, actions and navigation: the host only owns the shared plumbing. Phaser is touched here and
 * nowhere else in the screens' wiring (the resize, the art and language changes, the shutdown), so a later router can give the
 * same page element another host without the screens changing: they talk to `draw()`, `signal`, `route`, `own()` and `close()`.
 *
 *   #host = new CampaignHost(this, { tag: "mc-x-page", paint: (page) => (page.model = modelOf(this.#state)), ... });
 *   create(): this.#host.open(); this.#host.element.addEventListener(X_EVENT, ...); this.#host.draw();
 */
import Phaser from "phaser";
import { CardEvents } from "../../../dom/card-events.js";
import { domFocusRing } from "../../../dom/dom-ring.js";
import { mountElement, type MountedElement } from "../../../dom/element-region.js";
import { bindStopFocus, collectStops, focusStopsOf } from "../../../dom/element-stops.js";
import { PictureLeases } from "../../../dom/picture-leases.js";
import { SceneRender } from "../../../dom/scene-render.js";
import { onArtChange, onLanguageChange } from "../../../language-change.js";
import { campaignFrame } from "../../../ui/campaign-chrome.js";
import { HoverPreview, resetHoverCards, screenHoverArea } from "../../../ui/card-hover-preview.js";
import { FocusRoute, type FocusRouteOptions, type FocusStop } from "../../focus-route.js";

export interface CampaignHostOptions<K extends keyof HTMLElementTagNameMap> {
  /** The page element's tag. */
  readonly tag: K;
  /** Whether there is anything to draw yet (the screen's state is loaded); no draw happens before it. */
  readonly ready?: () => boolean;
  /** Sets the page's model from the screen's state: called on every draw, with the visit's picture leases. */
  readonly paint: (page: HTMLElementTagNameMap[K], leases: PictureLeases) => void;
  /** The route's own options (B, paging, the primary button); the host adds the DOM ring. */
  readonly route?: () => FocusRouteOptions;
  /** Which stops the focus walks and in what order, from the page's keys in page order (default: all of them). */
  readonly arrange?: (keys: readonly string[]) => readonly string[];
  /** The event a section raises when its own state changed its controls (default: none). */
  readonly renderedEvent?: string;
  /** Whether the card hover popover must stay out of the way (a modal chooser over the page). */
  readonly hoverBlocked?: () => boolean;
  /** Draw again on the screen's resize, an art change and a language change (default true). */
  readonly redraw?: boolean;
}

export class CampaignHost<K extends keyof HTMLElementTagNameMap> {
  readonly #scene: Phaser.Scene;
  readonly #options: CampaignHostOptions<K>;
  readonly #turns: SceneRender;
  readonly #own: (() => void)[] = [];
  #alive = false;
  #visit = new AbortController();
  #leases = new PictureLeases();
  #page: MountedElement<HTMLElementTagNameMap[K]> | null = null;
  #route: FocusRoute | null = null;
  #stops = new Map<string, FocusStop>();
  #cards: CardEvents | null = null;
  #hover: HoverPreview | null = null;
  /** Bumped on every draw: a page that finished rendering for an older draw does not hand the route its stops. */
  #version = 0;

  constructor(scene: Phaser.Scene, options: CampaignHostOptions<K>) {
    this.#scene = scene;
    this.#options = options;
    this.#turns = new SceneRender(() => this.#alive);
  }

  /** The visit is open: its page is mounted and it listens for the screen's changes. */
  get alive(): boolean {
    return this.#alive && this.#scene.sys.isActive();
  }

  /** This visit's lifetime: aborted when the scene shuts down or hands over. Check it after every await. */
  get signal(): AbortSignal {
    return this.#visit.signal;
  }

  /** The picture holds of this visit (hand them to the model; the host brackets each draw with `begin` and `end`). */
  get leases(): PictureLeases {
    return this.#leases;
  }

  get element(): HTMLElementTagNameMap[K] {
    return this.#need().element;
  }

  get region(): MountedElement<HTMLElementTagNameMap[K]>["region"] {
    return this.#need().region;
  }

  /** The focus route, built once per visit. */
  get route(): FocusRoute {
    return (this.#route ??= new FocusRoute(this.#scene, { ring: domFocusRing, ...this.#options.route?.() }));
  }

  /** The stops of the page as last read, by key. */
  get stops(): ReadonlyMap<string, FocusStop> {
    return this.#stops;
  }

  /** The page's control that holds the route's focus, or null: what a scroll or a page key should act around. */
  focusedElement(): Element | null {
    const key = this.#route?.focused ?? null;
    const page = this.#page?.element;
    if (key === null || !page) return null;
    return collectStops(page).find((stop) => stop.key === key)?.element ?? null;
  }

  /** Runs `cleanup` when the visit closes (a listener, a hint binding): the host keeps no list of what a screen adds. */
  own(cleanup: () => void): void {
    this.#own.push(cleanup);
  }

  /**
   * Starts a visit: mounts the page, wires hover, focus and art, and listens for the screen's size, art and language. Call from
   * the scene's `create`. The visit closes by itself when the scene shuts down.
   */
  open(): void {
    this.#alive = true;
    this.#turns.reopen();
    this.#visit = new AbortController();
    this.#leases = new PictureLeases();
    this.#route = null;
    this.#stops = new Map();
    resetHoverCards(this.#scene);
    if (this.#options.redraw !== false) {
      const redraw = (): void => {
        if (this.#scene.sys.isActive()) this.draw();
      };
      this.#scene.scale.on("resize", this.draw, this);
      this.own(() => this.#scene.scale.off("resize", this.draw, this));
      this.own(onArtChange(redraw));
      this.own(onLanguageChange(redraw));
    }
    this.#scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.close());
    this.#mount();
  }

  #need(): MountedElement<HTMLElementTagNameMap[K]> {
    if (!this.#page) throw new Error("CampaignHost: the page is not mounted (open() first, and not after close())");
    return this.#page;
  }

  #mount(): void {
    const { width, height } = this.#scene.scale.gameSize;
    const mounted = mountElement(this.#scene, this.#options.tag, { x: 0, y: 0, width, height });
    this.#page = mounted;
    const { element, region } = mounted;
    // A pack picture blob URL went stale before its lazy image loaded: the leases read it again, once (mc-image-error).
    this.#leases.watch(element);
    const rendered = this.#options.renderedEvent;
    if (rendered) {
      element.addEventListener(rendered, () => {
        void this.#turns.after(element, () => this.syncStops());
      });
    }
    // A native button took focus (a screen reader, Tab): the route follows. A pointer press is the screen's own tap.
    let pressing = false;
    element.addEventListener(
      "pointerdown",
      () => {
        pressing = true;
        setTimeout(() => (pressing = false), 0);
      },
      true,
    );
    this.own(
      bindStopFocus(element, (key) => {
        if (!pressing) this.route.focusKey(key);
      }),
    );
    // The hover popover is drawn in the canvas, so its box is left out of the panel; a picture raises the events.
    const hover = new HoverPreview(this.#scene, {
      cardIds: () => this.#cards?.hovered() ?? new Map(),
      area: (pointer) =>
        screenHoverArea(this.#scene, pointer, { blocked: () => this.#options.hoverBlocked?.() ?? false }),
    });
    this.#hover = hover;
    region.forwardMouseMoves(() => hover.suppress());
    region.setHoles(() => {
      const popover = hover.shownRect;
      return popover ? [popover] : [];
    });
    // Hover only: a picture opens Inspect by its own press and hold, so the hold `watchCard` also raises is not opened twice.
    this.#cards = new CardEvents(region);
  }

  /**
   * Draws the page: the screen paints its model, the page settles, and only the latest draw of an open visit gives the route its
   * stops and gives back the picture holds the new draw did not take.
   */
  draw = (): void => {
    const page = this.#page;
    if (!this.alive || !page || this.#options.ready?.() === false) return;
    const version = ++this.#version;
    this.#leases.begin();
    resetHoverCards(this.#scene);
    const { width, height } = campaignFrame(this.#scene);
    page.region.setRect({ x: 0, y: 0, width, height });
    this.#options.paint(page.element, this.#leases);
    // One turn per draw: a newer draw or the visit ending cancels this one's wait.
    this.#turns.render(
      page.element,
      () => {
        this.#leases.end();
        if (version === this.#version) this.syncStops();
      },
      () => this.#leases.end(),
    );
    this.#hover?.onDraw();
  };

  /** Reads the page's stops again and hands the route them, in the order the screen arranges. */
  syncStops(): void {
    const page = this.#page;
    if (!page) return;
    const all = focusStopsOf(page.element, (target) => page.region.rectOf(target));
    const keys = this.#options.arrange ? this.#options.arrange([...all.keys()]) : [...all.keys()];
    this.#stops = new Map(keys.map((key) => [key, all.get(key)!]));
    this.route.set([...keys], this.#stops);
  }

  /** Waits for the page to settle (a turn of the current draw), then runs `fn`: only if it is still current and open. */
  after(fn: () => void): Promise<boolean> {
    const page = this.#page;
    return page ? this.#turns.after(page.element, fn) : Promise.resolve(false);
  }

  /**
   * The screen is about to hand over to another (a `goToScreen`): redraws stop, so nothing draws under the fade, and the visit's
   * signal aborts, so a load still in flight does nothing when it returns.
   */
  leave(): void {
    this.#visit.abort();
    this.#scene.scale.off("resize", this.draw, this);
  }

  /** Ends the visit: the wait in flight, the signal, every cleanup and the page's wiring. Safe to call twice. */
  close(): void {
    this.#alive = false;
    this.#visit.abort();
    this.#turns.close();
    for (const cleanup of this.#own.splice(0)) cleanup();
    this.#hover?.destroy();
    this.#hover = null;
    this.#cards?.destroy();
    this.#cards = null;
    this.#leases.dispose();
    this.#page = null;
    this.#route = null;
  }
}
