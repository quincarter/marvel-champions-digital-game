/**
 * How a card picture in a panel says "a card is here": it raises composed events the client wires to the card hover
 * popover and to Inspect (`dom/card-events.ts`), so no panel names a Phaser scene or a popover.
 *
 * - `mc-card-hover` `{ cardId, face?, rect }` when a mouse moves onto the picture; `mc-card-hover-end` when it leaves.
 * - `mc-card-inspect` `{ cardId, face? }` on a press-and-hold or a right-click.
 */
import { bindActivation } from "./press/activation.js";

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
  /** The mouse is over the picture now, whether or not a card is named (it survives a card going null and coming back). */
  readonly over: boolean;
}

/** Two faces are the same card face when equal by value: a redraw that builds a fresh face object is not a change. */
function sameFace(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

/** The same card and face. */
export function sameCardRef(a: CardRef | null, b: CardRef | null): boolean {
  return a !== null && b !== null && a.cardId === b.cardId && sameFace(a.face, b.face);
}

/**
 * Makes `element` a card picture for `card()` (null: none now): the mouse over it raises the hover events and a hold
 * inspects. Inspect goes through the one activation path (`bindActivation`, hold-only: it takes no tap), so the nearest
 * owner of a hold or a context menu delivers it exactly once and a picture inside a control with a hold of its own never
 * adds a second one; `{ inspect: false }` is the hover-only variant, for a picture whose control owns Inspect. Returns the function that undoes it (call it when the element goes). A finger never raises a hover.
 * The end event names the card announced at enter, never the one the getter reads now, so a picture that is recycled
 * for another card (or undone while hovered) still clears the hover it raised.
 */
export function watchCard(
  element: HTMLElement,
  card: () => CardRef | null,
  options: { readonly inspect?: boolean } = {},
): CardWatch {
  let hovered: CardRef | null = null;
  // The card under the finger when it went down: a hold delivers it, and only while it is still that card.
  let armed: CardRef | null = null;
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
  const arm = (): void => {
    armed = card();
  };
  element.addEventListener("pointerdown", arm);
  const activation =
    options.inspect === false
      ? null
      : bindActivation(element, {
          onHold: () => {
            const ref = card();
            const pressed = armed;
            armed = null;
            // A recycled picture (another card or face after the press began) inspects nothing: the user pressed the old one.
            if (!ref || (pressed !== null && !sameCardRef(pressed, ref))) return false;
            raise<CardRef>(element, "mc-card-inspect", ref);
            return true;
          },
        });
  const stop = (() => {
    element.removeEventListener("pointerenter", enter);
    element.removeEventListener("pointerleave", leave);
    element.removeEventListener("pointerdown", arm);
    activation?.dispose();
    over = false;
    end();
  }) as CardWatch;
  stop.refresh = () => {
    const now = card();
    if (hovered) {
      if (sameCardRef(now, hovered)) return;
      end();
    }
    // The mouse is still over the picture: announce what it shows now (a card that went null and came back included).
    if (over && now) start();
  };
  Object.defineProperty(stop, "over", { get: () => over });
  return stop;
}
