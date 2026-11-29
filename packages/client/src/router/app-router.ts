/**
 * The app's router: which route is current, and the address that says so. No Phaser and no Lit in here (the shell element
 * `mc-app` and the scene bridge are its two users), so the rules are plain TypeScript a test drives with a fake address.
 *
 * Two directions meet here:
 *  - **A scene started** (`noteScene`): the screens still navigate with `scene.start`, so the bridge reports each start and
 *    the address follows.
 *  - **Something asked for a route** (`navigate`): the address is set and listeners are told with `source: "route"`; the
 *    bridge starts that route's scene. Later layers' Lit pages render from the same change.
 *
 * Route changes only ever `replaceState` (`routes.ts`, header), and keep the query and hash.
 */
import { addressString } from "./address-tracker.js";
import {
  addressFor,
  coldStartRoute,
  routeForPath,
  routeForScene,
  TITLE_ROUTE,
  type AddressParts,
  type RouteDef,
} from "./routes.js";

export type RouteSource = "scene" | "route";

export interface RouteChange {
  readonly route: RouteDef;
  readonly previous: RouteDef;
  readonly source: RouteSource;
  /** Hand-off data for the screen (`navigate(route, data)`); the scene's own start data is not seen here. */
  readonly data?: object;
}

export interface AddressEnv {
  readonly location: AddressParts;
  readonly history: { readonly state: unknown; replaceState(data: unknown, unused: string, url?: string): void };
}

type Listener = (change: RouteChange) => void;

export class AppRouter {
  readonly #env: AddressEnv | undefined;
  /** The address as last written, not `location`: after a Back popstate `location` is an older entry's (`address-tracker.ts`). */
  #parts: () => AddressParts;
  readonly #listeners = new Set<Listener>();
  #current: RouteDef;
  /** The route the address named at load, until Boot takes it. */
  #cold: RouteDef | null;

  constructor(env: AddressEnv | undefined = globalThis.location ? { location, history } : undefined) {
    this.#env = env;
    this.#parts = () => env?.location ?? { pathname: "/", search: "", hash: "" };
    const path = env?.location.pathname ?? "/";
    this.#current = routeForPath(path) ?? TITLE_ROUTE;
    this.#cold = coldStartRoute(path);
  }

  /** Reads the query and hash to keep from `parts` (the address tracker's record) instead of `location`. */
  follow(parts: () => AddressParts): void {
    this.#parts = parts;
  }

  get current(): RouteDef {
    return this.#current;
  }

  /** The address of the current route, with the query and hash as they are now: what the Back trap puts back on. */
  get address(): string {
    return addressFor(this.#current, this.#parts());
  }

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

  /** A screen scene is starting: the address follows it. Scenes with no route (overlays, dev demos) change nothing. */
  noteScene(sceneKey: string): void {
    const route = routeForScene(sceneKey);
    if (!route) return;
    this.#set(route, "scene");
  }

  /** Goes to `route`: the address changes and listeners (the scene bridge) open its screen. */
  navigate(route: RouteDef, data?: object): void {
    this.#set(route, "route", data);
  }

  #set(route: RouteDef, source: RouteSource, data?: object): void {
    const previous = this.#current;
    this.#current = route;
    this.#writeAddress();
    // A scene start that matches the route `navigate` just set is the echo of it, not a new change.
    if (source === "scene" && previous === route) return;
    const change: RouteChange = { route, previous, source, ...(data ? { data } : {}) };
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
