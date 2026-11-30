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
 * - **Lifetime**: `signal` is this visit's AbortSignal. It aborts when the scene shuts down or a hand-over to another screen is
 *   accepted, so an async load that returns late checks `host.signal.aborted` (or passes the signal on) and does nothing; a scene
 *   object is reused across visits, so `alive` alone is not a visit.
 * - **Leaving**: "a hand-over was asked for" is not "the visit ended". `navigate(go)` marks the host leaving at once (input, draws,
 *   the stops' wiring and pending render callbacks stop, the last frame and its picture holds stay mounted until shutdown), runs
 *   the transition, and only when it is accepted aborts the visit's signal. If the transition throws, rejects or is ignored
 *   (`goToScreen` answers false), the screen is given back: input works and it draws again.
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

/** What a visit-scoped load came to: its value, "stale" (a newer request of the same key, or the visit ended), or its error. */
export type LoadOutcome<T> =
  | { readonly status: "ok"; readonly value: T }
  | { readonly status: "stale" }
  | { readonly status: "error"; readonly error: unknown };

/**
 * What a screen's flow holds of ONE visit: its signal, and a draw, a load and a navigation that act only while that visit is
 * still the host's current one. A scene object is reused, so a callback from visit A that fires after visit B opened must never
 * draw, load for or navigate B: it holds the scope of A, whose methods then do nothing (`stale` / `false`).
 */
export interface VisitScope {
  readonly signal: AbortSignal;
  draw(): void;
  load<T>(key: string, run: (signal: AbortSignal) => Promise<T>): Promise<LoadOutcome<T>>;
  navigate(go: () => boolean | void | Promise<boolean | void>): Promise<boolean>;
}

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
  readonly #requests = new Map<string, { readonly id: number; readonly control: AbortController }>();
  #requestId = 0;
  /** Which visit this is: bumped by every `open()`; an asynchronous result checks the one it started under. */
  #visitId = 0;
  #alive = false;
  /** A hand-over was asked for and has not been refused: the screen takes no input and draws nothing new. */
  #leaving = false;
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
    this.#turns = new SceneRender(() => this.#alive && !this.#leaving);
  }

  /** The visit is open: its page is mounted and it listens for the screen's changes. */
  get alive(): boolean {
    return this.#alive && this.#scene.sys.isActive();
  }

  /** A hand-over to another screen is under way: the screen takes no input and draws nothing new. */
  get leaving(): boolean {
    return this.#leaving;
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
    if (this.#route) return this.#route;
    const options = this.#options.route?.() ?? {};
    // Nothing the route does (a press, B, a page key) reaches the screen once it is leaving.
    const blocked = options.blocked;
    return (this.#route = new FocusRoute(this.#scene, {
      ring: domFocusRing,
      ...options,
      blocked: () => this.#leaving || (blocked?.() ?? false),
    }));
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

  /** The current visit's scope: hand this (not the host) to a flow that outlives callbacks, so a late one cannot touch a reopened scene. */
  scope(): VisitScope {
    const visit = this.#visit;
    const id = this.#visitId;
    return {
      signal: visit.signal,
      draw: () => {
        if (this.#visitId === id && !visit.signal.aborted) this.draw();
      },
      load: (key, run) => this.#load(visit, id, key, run),
      navigate: (go) => this.#navigate(visit, id, go),
    };
  }

  /**
   * A visit-scoped load under the current visit: `run(signal)` is one request under `key`. Nothing runs for a visit that has
   * ended (`stale` at once, `run` never called). A newer `load` of the same key aborts this one (latest wins), and so does the
   * visit ending; the signal passed to `run` is aborted then, so a fetch that takes it stops, and its result is dropped. The
   * outcome is `ok` only for the latest request of the still-open visit it started in, `stale` for any other, and `error` for a
   * rejection of that same one.
   */
  load<T>(key: string, run: (signal: AbortSignal) => Promise<T>): Promise<LoadOutcome<T>> {
    return this.#load(this.#visit, this.#visitId, key, run);
  }

  async #load<T>(
    visit: AbortController,
    visitId: number,
    key: string,
    run: (signal: AbortSignal) => Promise<T>,
  ): Promise<LoadOutcome<T>> {
    const open = (): boolean =>
      this.#visitId === visitId && this.#visit === visit && !visit.signal.aborted && this.#alive;
    if (!open()) return { status: "stale" };
    this.#requests.get(key)?.control.abort();
    const id = ++this.#requestId;
    const control = new AbortController();
    const endWithVisit = (): void => control.abort();
    visit.signal.addEventListener("abort", endWithVisit, { once: true });
    this.#requests.set(key, { id, control });
    const latest = (): boolean => !control.signal.aborted && open() && this.#requests.get(key)?.id === id;
    try {
      const value = await run(control.signal);
      return latest() ? { status: "ok", value } : { status: "stale" };
    } catch (error) {
      return latest() ? { status: "error", error } : { status: "stale" };
    } finally {
      visit.signal.removeEventListener("abort", endWithVisit);
      if (this.#requests.get(key)?.id === id) this.#requests.delete(key);
    }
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
    this.#visitId += 1;
    this.#leaving = false;
    this.#turns.reopen();
    this.#visit = new AbortController();
    this.#leases = new PictureLeases();
    this.#route = null;
    this.#stops = new Map();
    resetHoverCards(this.#scene);
    if (this.#options.redraw !== false) {
      const redraw = (): void => {
        if (this.#scene.sys.isActive() && !this.#leaving) this.draw();
      };
      this.#scene.scale.on("resize", this.#onResize, this);
      this.own(() => this.#scene.scale.off("resize", this.#onResize, this));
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
    // A leaving screen takes no pointer or key press: they are stopped before they reach a control.
    for (const type of [
      "pointerdown",
      "pointerup",
      "mousedown",
      "mouseup",
      "click",
      "touchstart",
      "keydown",
      "keyup",
    ]) {
      element.addEventListener(
        type,
        (event) => {
          if (!this.#leaving) return;
          event.stopPropagation();
          event.preventDefault();
        },
        true,
      );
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
        if (!pressing && !this.#leaving) this.route.focusKey(key);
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
    if (!this.alive || this.#leaving || !page || this.#options.ready?.() === false) return;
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
    if (!page || this.#leaving) return;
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

  readonly #onResize = (): void => {
    if (!this.#leaving) this.draw();
  };

  /**
   * Hands over to another screen, in a way that can be refused. The host is leaving from the first moment (input, draws and the
   * pending render callbacks stop), `go` runs the transition (`goToScreen`, which answers whether it accepted the request, or a
   * promise of that), and only an accepted one ends the visit: the signal aborts, so a load still in flight does nothing when
   * it returns. A transition that throws, rejects or is ignored gives the screen back (input works, it draws again) and answers
   * false. Concurrent calls: the second answers false at once.
   */
  navigate(go: () => boolean | void | Promise<boolean | void>): Promise<boolean> {
    return this.#navigate(this.#visit, this.#visitId, go);
  }

  /**
   * The navigation of ONE visit: it captures the visit at entry and, after the transition, touches the host only if that visit is
   * still the current one. An older navigation that completes after its visit closed (the scene reopened as another) changes
   * nothing: it cannot abort the newer visit, drop its resize listener or clear its leaving state.
   */
  async #navigate(
    visit: AbortController,
    visitId: number,
    go: () => boolean | void | Promise<boolean | void>,
  ): Promise<boolean> {
    const current = (): boolean => this.#visitId === visitId && this.#visit === visit;
    if (!current() || this.#leaving || !this.#alive) return false;
    this.#leaving = true;
    let accepted = false;
    try {
      accepted = (await go()) !== false;
    } catch (error) {
      console.error("CampaignHost: the hand-over failed", error);
    }
    if (!current() || !this.#alive) return accepted;
    if (accepted) {
      visit.abort();
      this.#scene.scale.off("resize", this.#onResize, this);
      return true;
    }
    this.#leaving = false;
    this.draw();
    return false;
  }

  /**
   * A hand-over that cannot be refused (the scene is being left for good): the host is leaving and the visit's signal aborts.
   * Prefer `navigate`.
   */
  leave(): void {
    this.#leaving = true;
    this.#visit.abort();
    this.#scene.scale.off("resize", this.#onResize, this);
  }

  /** Ends the visit: the wait in flight, the signal, every cleanup and the page's wiring. Safe to call twice. */
  close(): void {
    this.#alive = false;
    this.#visit.abort();
    for (const { control } of this.#requests.values()) control.abort();
    this.#requests.clear();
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
