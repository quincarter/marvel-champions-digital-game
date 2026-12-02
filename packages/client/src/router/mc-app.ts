import { LitElement, html, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import { keyed } from "lit/directives/keyed.js";
import type { AppRouter } from "./app-router.js";
import { PAGE_LIVE_EVENT } from "../services/overlay-layer.js";
import type { PageCanvas } from "./canvas-overlays.js";
import { TITLE_ROUTE, type RouteDef } from "./routes.js";

/** What a route draws in the outlet: a Lit template. Later layers register one per screen they move out of Phaser. */
export type RoutePage = (data: object | undefined) => TemplateResult;

/**
 * # App shell
 * The one element the page holds (`index.html`: `<mc-app>`). It draws two things in its own light DOM (no shadow root,
 * so Phaser finds `#game` by id and the panel layer lands where it always did):
 *  - `#game`, the box Phaser's canvas is created in;
 *  - `#mc-outlet`, where the current route's Lit page renders, keyed by route and visit so a change replaces the page
 *    whole. A screen start of the route already up (a restart with new hand-off data) is a new visit too, so the old
 *    page disconnects, its `RouteVisit` ends and its pending work stops; a wake of the screen that is up keeps the page.
 *
 * It is a view of the router, never a second router: `AppRouter` (`app-router.ts`) owns the route, the pending request
 * and the address, and calls `show` once a route is committed. `show` sets one property, so the outlet changes in one
 * render however fast routes change; there is no second match and no async step to land out of order. (`@lit-labs/router`
 * was tried here and dropped: it matched the path again and navigated by a fire-and-forget promise, for a table whose
 * every page is still a Phaser scene. A route that needs path parameters can bring a matcher back inside `AppRouter`.)
 *
 * Layer 1: every route still has a Phaser scene host, so `pages` is empty, nothing renders in the outlet and the canvas is
 * always shown. As later layers move a screen into a Lit page, that route gets a `pages` entry and the canvas is hidden
 * (and the loop sleeps) while a `panel` route is current; the table route is the only one that keeps it. `data-route` and
 * `data-kind` on the element say which route is up, for styles and tests.
 *
 * @element mc-app
 */
export class McApp extends LitElement {
  static override properties: PropertyDeclarations = {
    routeId: { state: true },
    visit: { state: true },
    pageShown: { state: true },
  };

  declare routeId: string;
  /** The router's visit count for the route shown (`AppRouter#visit`); a new one makes the page afresh. */
  declare visit: number;
  /** Whether the route's page is drawn: false while its host scene is not up (`setCanvas("shown")`). */
  declare pageShown: boolean;
  /** What the page of this visit was opened with (`AppRouter.pageData`). */
  pageData: object | undefined;

  /** The Lit page for each route that has one, by route id. */
  pages: ReadonlyMap<string, RoutePage> = new Map();

  constructor() {
    super();
    this.routeId = TITLE_ROUTE.id;
    this.visit = 0;
    this.pageShown = true;
  }

  /** The shell draws in the light DOM: Phaser looks `#game` up by id, and the panel layer is a sibling of the canvas. */
  protected override createRenderRoot(): HTMLElement {
    return this;
  }

  /** Whether `route` is drawn by a Lit page of this shell (and so needs no Phaser scene under it). */
  hasPage(route: RouteDef): boolean {
    return this.pages.has(route.id);
  }

  /** Makes `route` the current one, as visit `visit`, opened with `data`. The router's committed change is the only caller. */
  show(route: RouteDef, visit = this.visit, data?: object): void {
    this.pageData = data;
    this.dataset.route = route.id;
    this.dataset.kind = route.kind;
    // A panel route with a Lit page hides the canvas: nothing Phaser draws is on screen, so its loop can sleep.
    if (route.kind === "panel" && this.hasPage(route)) this.setCanvas("hidden");
    else {
      delete this.dataset.canvas;
      this.pageShown = true;
    }
    this.routeId = route.id;
    this.visit = visit;
  }

  /**
   * Sets what the current page route shows (`canvas-overlays.ts`): `shown` draws no page and leaves the canvas as the
   * screen, for while the route's host scene is not up (`pageCanvasFor`). The page comes back with the next visit's start.
   */
  setCanvas(state: PageCanvas): void {
    // A canvas overlay closing leaves the page live again: a page that drew while hidden read no stops, so it reads them now.
    const live = this.dataset.canvas === "overlay" && state === "hidden";
    if (state === "shown") delete this.dataset.canvas;
    else this.dataset.canvas = state;
    this.pageShown = state !== "shown";
    if (live) window.dispatchEvent(new Event(PAGE_LIVE_EVENT));
  }

  /** Shows the router's current route now and each committed change after; returns the way to stop. */
  follow(router: AppRouter): () => void {
    this.show(router.current, router.visit, router.pageData);
    return router.onChange((change) => this.show(change.route, change.visit, router.pageData));
  }

  protected override render(): TemplateResult {
    const page = this.pageShown ? this.pages.get(this.routeId) : undefined;
    return html`<div id="game"></div>
      <div id="mc-outlet" data-route=${this.routeId}>
        ${keyed(`${this.routeId}#${this.visit}`, page ? page(this.pageData) : nothing)}
      </div>`;
  }
}

if (!customElements.get("mc-app")) customElements.define("mc-app", McApp);

declare global {
  interface HTMLElementTagNameMap {
    "mc-app": McApp;
  }
}
