/**
 * How a card picture in a panel says "a card is here": it raises composed events the client wires to the card hover
 * popover and to Inspect (`dom/card-events.ts`), so no panel names a Phaser scene or a popover.
 *
 * - `mc-card-hover` `{ cardId, face?, rect }` when a mouse moves onto the picture; `mc-card-hover-end` when it leaves.
 * - `mc-card-inspect` `{ cardId, face? }` on a press-and-hold or a right-click.
 */
import { onHold } from "./tap.js";

/** Which card a picture shows, and which face when it is not the card's default (a villain stage, a scheme's B side). */
export interface CardRef {
  readonly cardId: string;
  readonly face?: unknown;
}

export interface CardHoverDetail extends CardRef {
  /** The picture's box in viewport pixels at the moment the mouse entered. */
  readonly rect: DOMRectReadOnly;
}

export interface CardHoverEndDetail {
  readonly cardId: string;
}

declare global {
  interface HTMLElementEventMap {
    "mc-card-hover": CustomEvent<CardHoverDetail>;
    "mc-card-hover-end": CustomEvent<CardHoverEndDetail>;
    "mc-card-inspect": CustomEvent<CardRef>;
  }
}

const raise = <T>(element: Element, name: string, detail: T): void => {
  element.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
};

/** What `watchCard` returns: call it to undo; `refresh()` re-reads the card (a redraw changed it under a still mouse). */
export interface CardWatch {
  (): void;
  refresh(): void;
}

/**
 * Makes `element` a card picture for `card()` (null: none now): the mouse over it raises the hover events and a hold
 * inspects. Returns the function that undoes it (call it when the element goes). A finger never raises a hover.
 * The end event names the card announced at enter, never the one the getter reads now, so a picture that is recycled
 * for another card (or undone while hovered) still clears the hover it raised.
 */
export function watchCard(element: HTMLElement, card: () => CardRef | null): CardWatch {
  let hovered: CardRef | null = null;
  let over = false;
  const end = (): void => {
    if (!hovered) return;
    const ref = hovered;
    hovered = null;
    raise<CardHoverEndDetail>(element, "mc-card-hover-end", { cardId: ref.cardId });
  };
  const start = (): void => {
    const ref = card();
    if (!ref) return;
    hovered = ref;
    raise<CardHoverDetail>(element, "mc-card-hover", { ...ref, rect: element.getBoundingClientRect() });
  };
  const enter = (event: PointerEvent): void => {
    if (event.pointerType !== "mouse") return;
    over = true;
    end();
    start();
  };
  const leave = (): void => {
    over = false;
    end();
  };
  element.addEventListener("pointerenter", enter);
  element.addEventListener("pointerleave", leave);
  const stopHold = onHold(element, () => {
    const ref = card();
    if (ref) raise<CardRef>(element, "mc-card-inspect", ref);
  });
  const stop = (() => {
    element.removeEventListener("pointerenter", enter);
    element.removeEventListener("pointerleave", leave);
    stopHold();
    over = false;
    end();
  }) as CardWatch;
  stop.refresh = () => {
    if (!hovered) return;
    const now = card();
    if (now && now.cardId === hovered.cardId && now.face === hovered.face) return;
    end();
    if (over) start();
  };
  return stop;
}
