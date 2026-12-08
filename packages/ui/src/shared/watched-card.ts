import { nothing } from "lit";
import { AsyncDirective, directive, PartType, type ElementPart, type PartInfo } from "lit/async-directive.js";
import { watchCard, type CardRef, type CardWatch } from "./card-events.js";

/** What `watchedCard` takes besides the card: `{ inspect: false }` for hover only, where the part owns its own press. */
export interface WatchedCardOptions {
  readonly inspect?: boolean;
}

/**
 * `<div ${watchedCard(() => ({ cardId, face }))}>`: `watchCard` (`shared/card-events.ts`) for a picture a template draws, so
 * a list of hundreds of them needs no element each. The mouse over it raises the card hover events and a hold raises
 * Inspect; the listeners go when the element leaves the page. The function is read at each pointer event, so a redraw
 * that changes the card needs no new directive.
 */
class WatchedCardDirective extends AsyncDirective {
  #stop: CardWatch | null = null;
  #element: HTMLElement | null = null;
  #card: () => CardRef | null = () => null;
  #options: WatchedCardOptions = {};

  constructor(part: PartInfo) {
    super(part);
    if (part.type !== PartType.ELEMENT) throw new Error("watchedCard() goes on an element");
  }

  render(_card: () => CardRef | null, _options?: WatchedCardOptions) {
    return nothing;
  }

  override update(part: ElementPart, [card, options]: [() => CardRef | null, WatchedCardOptions | undefined]) {
    this.#card = card;
    this.#options = options ?? {};
    const element = part.element as HTMLElement;
    if (element !== this.#element) {
      this.#stop?.();
      this.#element = element;
      this.#stop = watchCard(element, () => this.#card(), this.#options);
    } else this.#stop?.refresh();
    return nothing;
  }

  protected override disconnected(): void {
    this.#stop?.();
    this.#stop = null;
    this.#element = null;
  }

  protected override reconnected(): void {
    if (this.#element && !this.#stop) this.#stop = watchCard(this.#element, () => this.#card(), this.#options);
  }
}

export const watchedCard = directive(WatchedCardDirective);
