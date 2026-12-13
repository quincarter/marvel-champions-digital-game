/**
 * The app's router, and the one owner of navigation state. No Phaser and no Lit in here (the shell element `mc-app` and
 * the scene bridge are its two users), so the rules are plain TypeScript a test drives with a fake address.
 *
 * A navigation has two moments, and they are kept apart:
 *  - **Requested** (`navigate`): something asked for a route. The request goes to the driver (the scene bridge), which
 *    answers whether it accepted it: a transition that is already leaving, or a chunk still arriving, refuses. A refused
 *    request changes nothing; an accepted one is `pending`, and nothing else moves yet.
 *  - **Committed** (`commit`): the route's scene actually started. Only then does `current` change, the address get
 *    written and listeners (the shell, the loop sleep) hear of it. A screen's own `scene.start`, a queued start, a
 *    `switch` all end in the same commit, so the address can never name a screen that is not up, however fast the
 *    requests come.
 *
 * Route changes only ever `replaceState` (`routes.ts`, header), and keep the query and hash as the address tracker last
 * recorded them (`address-tracker.ts`).
 */
import { addressString } from "./address-tracker.js";
import { addressFor, coldStartRoute, TITLE_ROUTE, type AddressParts, type RouteDef } from "./routes.js";

export interface RouteChange {
  /** The route whose scene is now up. */
  readonly route: RouteDef;
  readonly previous: RouteDef;
  /**
   * Counts every screen start (`AppRouter#visit`): a restart of the same route with new hand-off data is a new visit
   * with `route === previous`, so the shell remounts its page; a wake of the screen that is already up is not.
   */
  readonly visit: number;
  /** The hand-off object this start carried (the same reference its requester passed), when the scene bridge knew it. */
  readonly data?: object | undefined;
}

/** How a routed screen came up: its scene started (or restarted), or a sleeping one woke. */
export type CommitKind = "start" | "wake";

/** A route asked for and not yet up. */
export interface PendingNavigation {
  readonly route: RouteDef;
  readonly data?: object;
}

export interface AddressEnv {
  readonly location: AddressParts;
  readonly history: { readonly state: unknown; replaceState(data: unknown, unused: string, url?: string): void };
}

type Listener = (change: RouteChange) => void;

/** Opens `route`'s screen; true when it was accepted (the screen will start), false when it was refused. */
export type NavigationDriver = (route: RouteDef, data?: object) => boolean;

export class AppRouter {
  readonly #env: AddressEnv | undefined;
  readonly #listeners = new Set<Listener>();
  readonly #startFailures = new Set<(sceneKey: string, data?: object) => void>();
  /** The address as last written, not `location`: after a Back popstate `location` is an older entry's. */
  #parts: () => AddressParts;
  #driver: NavigationDriver | null = null;
  #current: RouteDef;
  #pending: PendingNavigation | null = null;
  /** The route the address named at load, until Boot takes it. */
  #cold: RouteDef | null;
  /** Routes drawn by a Lit page of the shell instead of a Phaser scene (`registerPage`). */
  readonly #pages = new Set<string>();
  #pageData: object | undefined;
  #visit = 0;

  constructor(env: AddressEnv | undefined = globalThis.location ? { location, history } : undefined) {
    this.#env = env;
    this.#parts = () => env?.location ?? { pathname: "/", search: "", hash: "" };
    const path = env?.location.pathname ?? "/";
    // Boot is up first: nothing is committed until a screen actually starts, whatever path the address names.
    this.#current = TITLE_ROUTE;
    this.#cold = coldStartRoute(path, env?.location.search ?? "", env?.location.hash ?? "");
  }

  /** Reads the query and hash to keep from `parts` (the address tracker's record) instead of `location`. */
  follow(parts: () => AddressParts): void {
    this.#parts = parts;
  }

  /**
   * Marks `route` as drawn by a Lit page: a `scene.start` of its scene key opens the page instead (`scene-bridge.ts`).
   * (Not used in production yet: the Title is a Phaser scene identity that a page draws over, so it commits through its
   * scene start; the first screen with no scene registers here.)
   */
  registerPage(route: RouteDef): () => void {
    this.#pages.add(route.id);
    return () => this.#pages.delete(route.id);
  }

  isPage(route: RouteDef | undefined): route is RouteDef {
    return route !== undefined && this.#pages.has(route.id);
  }

  /**
   * The hand-off data of the current visit's page (what a scene would have got in `init`): set by `openPage`, cleared by
   * any other start, so a scene start never hands an earlier page's data on.
   */
  get pageData(): object | undefined {
    return this.#pageData;
  }

  /**
   * Opens a page route: committed at once (there is no scene start to wait for), with its hand-off data, and, like any start, it is
   * a new visit even when the route is the one already up, so the page is drawn afresh.
   */
  openPage(route: RouteDef, data?: object): void {
    this.#commit(route, "start", data, data);
  }

  /** Who opens a requested route's screen. Returns the way to remove it. */
  drive(driver: NavigationDriver): () => void {
    this.#driver = driver;
    return () => {
      if (this.#driver === driver) this.#driver = null;
    };
  }

  /** The committed route: the screen that is up. */
  get current(): RouteDef {
    return this.#current;
  }

  /** Bumped by each screen start, restarts of the current route included; a wake keeps it. The shell keys its page on it. */
  get visit(): number {
    return this.#visit;
  }

  /**
   * The route asked for and not up yet, or null. A later accepted request replaces it; a commit or a failed start of its
   * scene (`startFailed`) clears it; a refusal or a throwing driver leaves the earlier one in place.
   */
  get pending(): PendingNavigation | null {
    return this.#pending;
  }

  /** The address of the current route, with the query and hash as last written. */
  get address(): string {
    return addressFor(this.#current, this.#parts());
  }

  /** Hears each committed change: the route's scene is up and the address names it. */
  onChange(listener: Listener): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  /**
   * The screen a cold load of the address asks Boot to open instead of Title, once; null for Title (a bare `/`, a path
   * the table does not know, a screen that needs hand-off data). Boot calls it after the links and the dev jump.
   */
  takeColdStart(): RouteDef | null {
    const route = this.#cold;
    this.#cold = null;
    return route;
  }

  /**
   * Asks for `route`. Returns whether the driver accepted it. A refusal (no driver, a transition already leaving, a
   * chunk still arriving) leaves the current route, the address and any earlier pending request exactly as they were.
   */
  navigate(route: RouteDef, data?: object): boolean {
    const request: PendingNavigation = { route, ...(data ? { data } : {}) };
    const previous = this.#pending;
    this.#pending = request;
    let accepted = false;
    try {
      accepted = this.#driver?.(route, data) ?? false;
    } finally {
      // A refusal, or a driver that threw (rethrown): no transition was accepted, so the earlier request stands.
      if (!accepted && this.#pending === request) this.#pending = previous;
    }
    return accepted;
  }

  /**
   * The terminal end of an accepted request that will never start: `sceneKey`'s start failed for good (its chunk did not
   * load, the scene is not registered, its `Systems.start` threw). A pending request for that scene is over and cleared,
   * so the router never reports a navigation in flight that nothing will finish; anything else pending is kept. Called by
   * the scene bridge and the scene loader. `data` is the failed start's hand-off object when the caller knew it, so a listener
   * waiting on one particular start (`await-route-commit.ts`) can tell its own failure from an older start of the same scene.
   */
  startFailed(sceneKey: string, data?: object): void {
    if (this.#pending?.route.scene === sceneKey) this.#pending = null;
    for (const listener of [...this.#startFailures]) listener(sceneKey, data);
  }

  /** Hears each start that failed for good (`startFailed`), by its scene key and hand-off data, routed or not. */
  onStartFailed(listener: (sceneKey: string, data?: object) => void): () => void {
    this.#startFailures.add(listener);
    return () => this.#startFailures.delete(listener);
  }

  /**
   * A routed screen's scene started: it is now the current route, and the address follows. Called by the scene bridge for
   * every committed screen start, whoever asked for it (a screen's own `scene.start`, `navigate`, a queued start).
   *
   * A `start` is always a new visit, even of the route already current (a screen restarting itself with new hand-off
   * data), and listeners hear it, so a page keyed on the visit is made afresh and the old one's visit ends. A `wake` of
   * the current route (a `switch` back to a screen that is up) is no change and notifies no one.
   */
  commit(route: RouteDef, kind: CommitKind = "start", startData?: object): void {
    this.#commit(route, kind, undefined, startData);
  }

  #commit(route: RouteDef, kind: CommitKind, data: object | undefined, startData: object | undefined): void {
    // A start is a new visit with its own hand-off data (none, for a scene's); a wake keeps the visit and its data.
    if (kind === "start") this.#pageData = data;
    const previous = this.#current;
    this.#pending = null;
    this.#current = route;
    this.#writeAddress();
    if (kind === "wake" && previous === route) return;
    this.#visit++;
    const change: RouteChange = { route, previous, visit: this.#visit, data: startData };
    for (const listener of [...this.#listeners]) listener(change);
  }

  #writeAddress(): void {
    const env = this.#env;
    if (!env) return;
    const next = this.address;
    if (addressString(this.#parts()) === next) return;
    try {
      env.history.replaceState(env.history.state, "", next);
    } catch {
      // An address that cannot be rewritten (a sandboxed frame, a file page): the app itself still works.
    }
  }
}

let shared: AppRouter | null = null;

/** The app's one router, made on first use from the page's own address. */
export function appRouter(): AppRouter {
  shared ??= new AppRouter();
  return shared;
}

/** Tests only: a router over a fake address, or null to forget it. */
export function setAppRouterForTests(router: AppRouter | null): void {
  shared = router;
}
