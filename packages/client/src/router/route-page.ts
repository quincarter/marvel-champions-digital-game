import { LitElement } from "lit";
import { RouteVisit } from "./route-visit.js";

/**
 * Base for a routed Lit page. Each time the page connects it gets a fresh `visit` (`route-visit.ts`), and the visit ends
 * when the page disconnects. `mc-app` renders a route's page keyed by route, so a route change removes the old page and
 * ends its visit before the next one connects.
 *
 * Read `this.visit` in `connectedCallback` or later; a page that never connected has an unstarted visit that ends with it.
 * Not abstract (nothing in it is), so a mixin such as `SignalWatcher(McRoutePage)` can take it.
 */
export class McRoutePage extends LitElement {
  #visit: RouteVisit | null = null;

  /** The current visit; a new one after each reconnect. */
  get visit(): RouteVisit {
    return (this.#visit ??= new RouteVisit());
  }

  override connectedCallback(): void {
    if (this.#visit && !this.#visit.alive) this.#visit = null;
    void this.visit;
    super.connectedCallback();
  }

  override disconnectedCallback(): void {
    this.#visit?.end();
    super.disconnectedCallback();
  }
}
