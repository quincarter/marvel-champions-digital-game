import type { ReactiveController, ReactiveControllerHost } from "lit";

/** How far outside the row a tile may be and still load its picture: a flick or a few arrow presses away. */
const NEAR_SIDEWAYS = "0px 320px 0px 160px";
const NEAR_DOWN = "160px 0px 320px 0px";

/** What the controller reads from its row each time it syncs. */
export interface NearViewHost extends ReactiveControllerHost {
  readonly wrap: boolean;
  readonly scrollRoot: Element | null;
  /** The sideways scroller (the root the tiles are measured against when not wrapped). */
  readonly rowElement: HTMLElement | null;
  readonly renderRoot: ParentNode;
  readonly hasUpdated: boolean;
}

/**
 * # Near view
 * Which tiles of a hero row are near enough to the view to load their picture, as a reactive controller: it watches the row
 * against the page's scroller (a shelf far down holds none) and each tile against the row (or, wrapped, the page).
 *
 * The observers are rebuilt whenever what they measure against changes (wrap on or off, a new scroll root), a callback from
 * a superseded observer is ignored, and on disconnect everything is dropped, the visibility with it, so a reattached row
 * starts again from the first reports instead of holding pictures for tiles nobody has seen since.
 */
export class NearViewController implements ReactiveController {
  readonly #host: NearViewHost;
  readonly #windowed = typeof IntersectionObserver !== "undefined";
  readonly #inView = new Set<string>();
  readonly #watched = new Set<Element>();
  #tileObserver: IntersectionObserver | null = null;
  #tileKey: string | null = null;
  #tileRoot: Element | null | undefined;
  #selfObserver: IntersectionObserver | null = null;
  #selfRoot: Element | null | undefined;
  #rowNear = true;
  /** Whether the host is attached: an update Lit finishes after a detach must not build observers again. */
  #connected = false;

  constructor(host: NearViewHost) {
    this.#host = host;
    host.addController(this);
  }

  /** Whether the tile with that key should hold its picture now. Without an observer every tile does. */
  isNear(key: string): boolean {
    return !this.#windowed || (this.#rowNear && this.#inView.has(key));
  }

  hostConnected(): void {
    this.#connected = true;
    // A reattached element with unchanged properties gets no update of its own, so restore the observers now.
    if (this.#windowed && this.#host.hasUpdated) {
      this.#sync();
      this.#host.requestUpdate();
    }
  }

  hostUpdated(): void {
    if (!this.#windowed || !this.#connected) return;
    const before = this.#state();
    this.#sync();
    // Rebuilding an observer resets what was in view; draw the tiles again with the answer it now gives.
    if (this.#state() !== before) this.#host.requestUpdate();
  }

  #state(): string {
    return `${this.#rowNear}|${[...this.#inView].join(",")}`;
  }

  hostDisconnected(): void {
    this.#connected = false;
    this.#dropTiles();
    this.#selfObserver?.disconnect();
    this.#selfObserver = null;
    this.#selfRoot = undefined;
    this.#rowNear = false;
  }

  #dropTiles(): void {
    this.#tileObserver?.disconnect();
    this.#tileObserver = null;
    this.#tileKey = null;
    this.#tileRoot = undefined;
    this.#watched.clear();
    this.#inView.clear();
  }

  #sync(): void {
    const { wrap, scrollRoot, rowElement, renderRoot } = this.#host;
    // The row itself, against the page's scroller: a shelf far down holds no pictures yet. Wrapped, there is no such wait.
    if (wrap) {
      this.#selfObserver?.disconnect();
      this.#selfObserver = null;
      this.#selfRoot = undefined;
      this.#rowNear = true;
    } else if (!this.#selfObserver || this.#selfRoot !== scrollRoot) {
      this.#selfObserver?.disconnect();
      this.#selfRoot = scrollRoot;
      this.#rowNear = false;
      const self: IntersectionObserver = new IntersectionObserver(
        (entries) => {
          if (this.#selfObserver !== self) return;
          const near = entries.some((entry) => entry.isIntersecting);
          if (near === this.#rowNear) return;
          this.#rowNear = near;
          this.#host.requestUpdate();
        },
        { root: scrollRoot, rootMargin: NEAR_DOWN },
      );
      this.#selfObserver = self;
      self.observe(this.#host as unknown as Element);
    }
    const root = wrap ? scrollRoot : rowElement;
    const key = wrap ? "wrap" : "row";
    if (this.#tileObserver && (this.#tileRoot !== root || this.#tileKey !== key)) this.#dropTiles();
    this.#tileRoot = root;
    this.#tileKey = key;
    const tiles: IntersectionObserver =
      this.#tileObserver ??
      new IntersectionObserver(
        (entries) => {
          if (this.#tileObserver !== tiles) return;
          let changed = false;
          for (const entry of entries) {
            // A report queued for a tile this observer has since stopped watching (it was removed, or its key was
            // reinserted as a new tile) says nothing about the tiles there now.
            if (!this.#watched.has(entry.target) || !entry.target.isConnected) continue;
            const id = (entry.target as HTMLElement).dataset.key;
            if (id === undefined || entry.isIntersecting === this.#inView.has(id)) continue;
            if (entry.isIntersecting) this.#inView.add(id);
            else this.#inView.delete(id);
            changed = true;
          }
          if (changed) this.#host.requestUpdate();
        },
        { root, rootMargin: wrap ? NEAR_DOWN : NEAR_SIDEWAYS },
      );
    this.#tileObserver = tiles;
    for (const tile of this.#watched) {
      if (tile.isConnected && renderRoot.contains(tile)) continue;
      tiles.unobserve(tile);
      this.#watched.delete(tile);
      this.#inView.delete((tile as HTMLElement).dataset.key ?? "");
    }
    for (const tile of renderRoot.querySelectorAll("mc-hero-tile")) {
      if (this.#watched.has(tile)) continue;
      this.#watched.add(tile);
      tiles.observe(tile);
    }
  }
}
