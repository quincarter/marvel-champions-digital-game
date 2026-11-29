import { watchCard, type CardRef, type CardWatch } from "./card-events.js";
import type { LitElement, ReactiveController, ReactiveControllerHost } from "lit";

/**
 * Makes every `[data-card]` picture (or each one the `selector` matches) of an element a card picture (`watchCard`): hover opens the card popover and a
 * hold or right-click inspects. The element carries `data-card` (the card id) and, for a villain stage or a scheme's B
 * side, `data-face`. Each picture is bound once and reads its dataset when the mouse arrives, so a re-render that
 * changes the card needs no rebinding; a picture that leaves the DOM is let go on the next update, and one the render
 * recreates (a card that goes null and comes back) is bound afresh. `read` replaces the dataset read, for an element whose
 * card is a property: it is called at each pointer event with the picture.
 */
export class CardWatchController implements ReactiveController {
  readonly #host: LitElement;
  readonly #selector: string;
  readonly #read: ((element: HTMLElement) => CardRef | null) | null;
  readonly #bound = new Map<Element, CardWatch>();

  constructor(
    host: LitElement,
    selector = "[data-card]",
    read: ((element: HTMLElement) => CardRef | null) | null = null,
  ) {
    this.#read = read;
    this.#selector = selector;
    this.#host = host;
    host.addController(this);
  }

  hostUpdated(): void {
    const root = this.#host.renderRoot;
    const live = new Set<Element>(root.querySelectorAll(this.#selector));
    for (const [element, stop] of this.#bound) {
      if (live.has(element)) continue;
      stop();
      this.#bound.delete(element);
    }
    for (const element of live) {
      const bound = this.#bound.get(element);
      if (bound) {
        bound.refresh();
        continue;
      }
      if (!(element instanceof HTMLElement)) continue;
      this.#bound.set(
        element,
        watchCard(element, () => {
          if (this.#read) return this.#read(element);
          const cardId = element.dataset.card;
          if (!cardId) return null;
          const face = element.dataset.face;
          return face ? { cardId, face } : { cardId };
        }),
      );
    }
  }

  hostConnected(): void {
    // Lit does not update an element that is attached again with nothing changed: bind its pictures afresh.
    if (this.#host.hasUpdated) this.hostUpdated();
  }

  hostDisconnected(): void {
    for (const stop of this.#bound.values()) stop();
    this.#bound.clear();
  }
}

/**
 * Makes the host element itself a card picture while `card()` names a card (`watchCard`): the one owner of that watching
 * for the elements that stand for a card (`mc-picture-tile`, `mc-card-art`), so neither keeps a copy. It binds when a card
 * is named and lets go when none is, and re-reads the card after every update (`refresh()`): a recycled element (a virtual
 * list reusing one cell for another card while the mouse rests on it) ends the hover it raised for the old card and raises
 * the new one, instead of leaving the old popover up until the mouse leaves.
 */
export class HostCardWatch implements ReactiveController {
  readonly #host: ReactiveControllerHost & HTMLElement;
  readonly #card: () => CardRef | null;
  readonly #hoverOnly: () => boolean;
  #watch: CardWatch | null = null;
  #boundHoverOnly = false;

  /** `hoverOnly()`: the picture raises the hover only, not Inspect (a part around it owns the hold). Read at each update. */
  constructor(
    host: ReactiveControllerHost & HTMLElement,
    card: () => CardRef | null,
    hoverOnly: () => boolean = () => false,
  ) {
    this.#host = host;
    this.#card = card;
    this.#hoverOnly = hoverOnly;
    host.addController(this);
  }

  hostConnected(): void {
    this.#sync();
  }

  hostUpdated(): void {
    this.#sync();
  }

  hostDisconnected(): void {
    this.#watch?.();
    this.#watch = null;
  }

  #sync(): void {
    if (this.#watch && this.#boundHoverOnly !== this.#hoverOnly()) {
      // The mode changed: bind afresh in the new one.
      this.#watch();
      this.#watch = null;
    }
    if (this.#card()) {
      if (this.#watch) this.#watch.refresh();
      else {
        this.#boundHoverOnly = this.#hoverOnly();
        this.#watch = watchCard(this.#host, this.#card, { hoverOnly: this.#boundHoverOnly });
      }
    } else if (this.#watch) {
      // With the mouse still over it the watcher stays, so the card coming back is announced; otherwise it is let go.
      if (this.#watch.over) this.#watch.refresh();
      else {
        this.#watch();
        this.#watch = null;
      }
    }
  }
}
