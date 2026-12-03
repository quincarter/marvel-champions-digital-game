import type { McDeckBuilderPage } from "../mc-deck-builder-page/mc-deck-builder-page.js";

/**
 * Where the deck builder page's lists were scrolled: kept across redraws and tabs (a tab's body is a new element each time),
 * except that a new search, filter or sort sends the pool and the hero list back to their top after the next draw.
 */
export class BuilderScrolls {
  /** The pool and hero list go back to their top after the next draw. */
  #toTop = false;
  /** The scrolled offset of each list, by its key. */
  readonly #offsets = new Map<string, number>();

  /** The pool and hero lists go back to their top (a new search, filter or sort). */
  resetPool(): void {
    this.#toTop = true;
    this.#offsets.delete("pool");
    this.#offsets.delete("identity");
  }

  /** Every list goes back to its top after the next draw (a whole deck loaded over the one being edited). */
  resetAll(): void {
    this.#toTop = true;
    this.#offsets.clear();
  }

  /** Reads where the drawn page's lists are, before it draws again. */
  remember(page: McDeckBuilderPage | null): void {
    const scrollers = page?.scrollers();
    if (!scrollers) return;
    for (const [key, element] of scrollers)
      if (!this.#toTop || (key !== "pool" && key !== "identity")) this.#offsets.set(key, element.scrollTop);
  }

  /** Puts the newly drawn lists back where they were (or the pool and hero list at their top). */
  restore(scrollers: ReadonlyMap<string, HTMLElement>): void {
    for (const [key, element] of scrollers) {
      if ((key === "pool" || key === "identity") && this.#toTop) element.scrollTop = 0;
      else if (element.scrollTop === 0) element.scrollTop = this.#offsets.get(key) ?? 0;
    }
    this.#toTop = false;
  }
}
