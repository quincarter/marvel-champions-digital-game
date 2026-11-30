import { LitElement, html, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import { keyed } from "lit/directives/keyed.js";
import { TITLE_ROUTE, type RouteDef } from "./routes.js";

/** What a route draws in the outlet: a Lit template. Later layers register one per screen they move out of Phaser. */
export type RoutePage = (data: object | undefined) => TemplateResult;

/**
 * # App shell
 * The one element the page holds (`index.html`: `<mc-app>`). It draws two things in its own light DOM (no shadow root,
 * so Phaser finds `#game` by id and the panel layer lands where it always did):
 *  - `#game`, the box Phaser's canvas is created in;
 *  - `#mc-outlet`, where the current route's Lit page renders, keyed by route so a change replaces the page whole.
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
  };

  declare routeId: string;
  /** Counts each `show`, so a route opened again is a new visit with a fresh page. */
  declare visit: number;
  /** What the page of this visit was opened with (`AppRouter.pageData`). */
  pageData: object | undefined;

  /** The Lit page for each route that has one, by route id. */
  pages: ReadonlyMap<string, RoutePage> = new Map();

  constructor() {
    super();
    this.routeId = TITLE_ROUTE.id;
    this.visit = 0;
  }

  /** The shell draws in the light DOM: Phaser looks `#game` up by id, and the panel layer is a sibling of the canvas. */
  protected override createRenderRoot(): HTMLElement {
    return this;
  }

  /** Whether `route` is drawn by a Lit page of this shell (and so needs no Phaser scene under it). */
  hasPage(route: RouteDef): boolean {
    return this.pages.has(route.id);
  }

  /** Makes `route` the current one. The router's committed change is the only caller. */
  show(route: RouteDef, data?: object): void {
    this.pageData = data;
    this.dataset.route = route.id;
    this.dataset.kind = route.kind;
    // A panel route with a Lit page hides the canvas: nothing Phaser draws is on screen, so its loop can sleep.
    if (route.kind === "panel" && this.hasPage(route)) this.dataset.canvas = "hidden";
    else delete this.dataset.canvas;
    this.routeId = route.id;
    this.visit++;
  }

  protected override render(): TemplateResult {
    const page = this.pages.get(this.routeId);
    return html`<div id="game"></div>
      <div id="mc-outlet" data-route=${this.routeId}>
        ${keyed(`${this.routeId}:${this.visit}`, page ? page(this.pageData) : nothing)}
      </div>`;
  }
}

if (!customElements.get("mc-app")) customElements.define("mc-app", McApp);

declare global {
  interface HTMLElementTagNameMap {
    "mc-app": McApp;
  }
}
