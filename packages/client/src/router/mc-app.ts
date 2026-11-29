import { LitElement, html, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import { Routes, type RouteConfig } from "@lit-labs/router";
import { normalizePath, ROUTES, routeForPath, TITLE_ROUTE, type RouteDef } from "./routes.js";

/**
 * # App shell
 * The one element the page holds (`index.html`: `<mc-app>`), and the owner of navigation. It draws two things in its own
 * light DOM (no shadow root, so Phaser finds `#game` by id and the panel layer lands where it always did):
 *  - `#game`, the box Phaser's canvas is created in;
 *  - `#mc-outlet`, where the current route's Lit page renders (`Routes` from `@lit-labs/router`).
 *
 * Layer 1: every route still has a Phaser scene host, so each route's `render` draws nothing and the canvas is always
 * shown. As later layers move a screen into a Lit page, that route's `render` returns the page and the canvas is hidden
 * (and the loop sleeps, `loop-sleep.ts`) while a `panel` route is current; the table route is the only one that keeps it.
 * `data-route` and `data-kind` on the element say which route is up, for styles and tests.
 *
 * The shell does not read the address: `AppRouter` (`app-router.ts`) owns it, and calls `show` on each change.
 *
 * @element mc-app
 */
export class McApp extends LitElement {
  static override properties: PropertyDeclarations = {
    routeId: { state: true },
  };

  declare routeId: string;

  readonly routes = new Routes(this, ROUTES.map(routeConfig));

  constructor() {
    super();
    this.routeId = TITLE_ROUTE.id;
  }

  /** The shell draws in the light DOM: Phaser looks `#game` up by id, and the panel layer is a sibling of the canvas. */
  protected override createRenderRoot(): HTMLElement {
    return this;
  }

  /** Makes `route` the current one. The router's change is the only caller. */
  show(route: RouteDef): void {
    this.routeId = route.id;
    this.dataset.route = route.id;
    this.dataset.kind = route.kind;
    void this.routes.goto(normalizePath(route.path));
  }

  protected override render(): TemplateResult {
    return html`<div id="game"></div>
      <div id="mc-outlet" data-route=${this.routeId}>${this.routes.outlet() ?? nothing}</div>`;
  }
}

/**
 * A route as `@lit-labs/router` wants it. The router matches with `URLPattern`, which older WebViews lack, and the paths
 * here have no parameters, so each route carries a plain exact-match pattern of its own instead.
 */
function routeConfig(route: RouteDef): RouteConfig {
  const matches = (input: { pathname?: string }): boolean => routeForPath(input.pathname ?? "")?.id === route.id;
  const pattern = {
    test: matches,
    exec: (input: { pathname?: string }) => (matches(input) ? { pathname: { groups: {} } } : null),
  } as unknown as URLPattern;
  return { name: route.id, pattern, render: () => nothing };
}

if (!customElements.get("mc-app")) customElements.define("mc-app", McApp);

declare global {
  interface HTMLElementTagNameMap {
    "mc-app": McApp;
  }
}
