/**
 * The campaign screen host of ONE visit to a routed campaign page (`McCampaignRoute`): the contract the screens kept from
 * the scene-side campaign host (`CampaignScreenHost`, `scenes/campaign/shared/campaign-screen-host.ts`), over the page's visit instead of a
 * reused scene object. A host is made per visit, so a callback of an old visit holds the old host, whose methods then do
 * nothing (`stale`, `false`): it can never draw, load for or navigate the next visit.
 *
 * - `draw()` asks the route for a redraw; it does nothing once leaving, ended or before the screen is ready.
 * - `load` is latest-wins per key: a newer load of the key, or the visit ending, aborts the signal handed to `run` and
 *   makes the outcome `stale`.
 * - `navigate(go)` marks the page leaving at once (no input, no draws), runs the transition, and only an accepted one
 *   ends the visit's signal; a refused, thrown or rejected one gives the page back and draws it again.
 */
import type { PictureLeases } from "../../../dom/picture-leases.js";
import type {
  CampaignScreenHost,
  LoadOutcome,
  VisitScope,
} from "../../../scenes/campaign/shared/campaign-screen-host.js";
import type { FocusStop } from "../../../scenes/focus-route.js";
import type { CampaignFrame } from "../../../view/campaign-frame.js";

export interface RoutedHostDeps<K extends keyof HTMLElementTagNameMap> {
  /** The page's visit: alive until the page goes; `add` runs a teardown at its end. */
  readonly visit: { readonly alive: boolean; readonly signal: AbortSignal; add(dispose: () => void): () => void };
  /** Whether the scene behind the page is still up. */
  readonly sceneUp: () => boolean;
  readonly element: HTMLElementTagNameMap[K];
  readonly leases: PictureLeases;
  readonly frame: () => CampaignFrame;
  /** Whether the screen has anything to draw yet. */
  readonly ready: () => boolean;
  /** Asks the route to draw again. */
  readonly redraw: () => void;
  /** Waits for the route's pending draw and the page's settle, then runs `fn` if still current; true when it ran. */
  readonly settled: (fn: () => void) => Promise<boolean>;
  readonly focus: { focus(key: string | null): void; readonly focused: string | null };
  readonly stops: () => ReadonlyMap<string, FocusStop>;
  /** The leaving state changed (the ring and the input blocker follow it). */
  readonly onLeaving?: (leaving: boolean) => void;
}

export class RoutedCampaignHost<K extends keyof HTMLElementTagNameMap> implements CampaignScreenHost<K> {
  readonly #deps: RoutedHostDeps<K>;
  readonly #life = new AbortController();
  readonly #requests = new Map<string, { readonly id: number; readonly control: AbortController }>();
  #requestId = 0;
  #leaving = false;

  constructor(deps: RoutedHostDeps<K>) {
    this.#deps = deps;
    const end = (): void => {
      this.#life.abort();
      for (const { control } of this.#requests.values()) control.abort();
      this.#requests.clear();
    };
    if (deps.visit.alive) deps.visit.add(end);
    else end();
  }

  get alive(): boolean {
    return this.#deps.visit.alive && this.#deps.sceneUp();
  }

  get leaving(): boolean {
    return this.#leaving;
  }

  get signal(): AbortSignal {
    return this.#life.signal;
  }

  get leases(): PictureLeases {
    return this.#deps.leases;
  }

  get element(): HTMLElementTagNameMap[K] {
    return this.#deps.element;
  }

  get stops(): ReadonlyMap<string, FocusStop> {
    return this.#deps.stops();
  }

  get frame(): CampaignFrame {
    return this.#deps.frame();
  }

  readonly route: CampaignScreenHost<K>["route"] = ((host: RoutedCampaignHost<K>) => ({
    focusKey: (key: string | null): void => {
      if (host.alive && !host.leaving) host.#deps.focus.focus(key);
    },
    get focused(): string | null {
      return host.#deps.focus.focused;
    },
  }))(this);

  focusedElement(): Element | null {
    const key = this.#deps.focus.focused;
    return key === null ? null : (this.stops.get(key)?.element ?? null);
  }

  scope(): VisitScope {
    return {
      signal: this.#life.signal,
      draw: () => this.draw(),
      load: (key, run) => this.load(key, run),
      navigate: (go) => this.navigate(go),
    };
  }

  own(cleanup: () => void): void {
    if (this.#deps.visit.alive) this.#deps.visit.add(cleanup);
    else cleanup();
  }

  draw = (): void => {
    if (!this.alive || this.#leaving || !this.#deps.ready()) return;
    this.#deps.redraw();
  };

  after(fn: () => void): Promise<boolean> {
    if (!this.alive) return Promise.resolve(false);
    // The route's settle can run the wrapper while the scene behind the page is gone (the render only checks the visit and
    // leaving): `true` is only for a callback that really ran.
    let ran = false;
    return this.#deps
      .settled(() => {
        if (!this.alive || this.#leaving) return;
        ran = true;
        fn();
      })
      .then((settled) => settled && ran);
  }

  async load<T>(key: string, run: (signal: AbortSignal) => Promise<T>): Promise<LoadOutcome<T>> {
    const open = (): boolean => !this.#life.signal.aborted && this.#deps.visit.alive;
    if (!open()) return { status: "stale" };
    this.#requests.get(key)?.control.abort();
    const id = ++this.#requestId;
    const control = new AbortController();
    const endWithVisit = (): void => control.abort();
    this.#life.signal.addEventListener("abort", endWithVisit, { once: true });
    this.#requests.set(key, { id, control });
    const latest = (): boolean => !control.signal.aborted && open() && this.#requests.get(key)?.id === id;
    try {
      const value = await run(control.signal);
      return latest() ? { status: "ok", value } : { status: "stale" };
    } catch (error) {
      return latest() ? { status: "error", error } : { status: "stale" };
    } finally {
      this.#life.signal.removeEventListener("abort", endWithVisit);
      if (this.#requests.get(key)?.id === id) this.#requests.delete(key);
    }
  }

  async navigate(go: () => boolean | void | Promise<boolean | void>): Promise<boolean> {
    if (!this.alive || this.#leaving || this.#life.signal.aborted) return false;
    this.#setLeaving(true);
    let accepted = false;
    try {
      accepted = (await go()) !== false;
    } catch (error) {
      console.error("RoutedCampaignHost: the hand-over failed", error);
    }
    // The page went meanwhile: nothing of this visit is given back or drawn.
    if (!this.#deps.visit.alive) return accepted;
    if (accepted) {
      this.#life.abort();
      return true;
    }
    this.#setLeaving(false);
    this.draw();
    return false;
  }

  leave(): void {
    // An ended visit's host touches nothing: the page's focus may belong to the next visit now.
    if (!this.#deps.visit.alive) return;
    this.#setLeaving(true);
    this.#life.abort();
  }

  #setLeaving(leaving: boolean): void {
    if (this.#leaving === leaving) return;
    this.#leaving = leaving;
    this.#deps.onLeaving?.(leaving);
  }
}
