/**
 * Keeps the field a player is typing into, and the controls beside and under it (Send, a dialog's Save), above a phone's
 * on-screen keyboard, for every panel at once.
 *
 * The keyboard overlays the page (`interactive-widget=overlays-content`, so typing never redraws the canvas), which means a
 * panel laid out to the full screen has its bottom under the keyboard. While a text field holds the caret and the
 * keyboard is up, the region that holds the field ends where the keyboard begins: `--mc-kbd-shrink` on the region's wrap
 * (`DomRegion` draws its height as `calc(<rect> - var(--mc-kbd-shrink))`), so the panel's own CSS lays out again in the
 * visible part. A footer sits just above the keyboard, a centred dialog centres in what is left, a bottom sheet rides on
 * the keyboard. Nothing is computed per screen and the canvas is never resized. The field is then scrolled into view
 * inside whichever scroller holds it.
 *
 * It follows the caret, not the screen: a field is "being typed into" only while it has focus, so a panel behind a
 * pop-up, or a screen with the keyboard dismissed, keeps its full height.
 */
import { keyboardInset, type KeyboardInset } from "../platform/keyboard-inset.js";
import { layoutScale } from "./scroll-geometry.js";

/** A shrunk panel keeps at least this much height: a very short visible area never squeezes it to nothing. */
export const MIN_PANEL_HEIGHT = 120;

/** The air left between a revealed field and the keyboard. */
const REVEAL_MARGIN = 16;

/** The custom property on a region's wrap. */
export const SHRINK_PROPERTY = "--mc-kbd-shrink";

/**
 * How many px the bottom of a panel gives up so it ends at the top of the keyboard.
 *
 * `top` / `bottom`: the panel's edges as drawn without any shrink; `visibleBottom`: the top edge of the keyboard, all in
 * viewport px.
 */
export function shrinkFor(top: number, bottom: number, visibleBottom: number): number {
  const overlap = bottom - visibleBottom;
  if (!(overlap > 0)) return 0;
  const room = Math.max(0, bottom - top - MIN_PANEL_HEIGHT);
  return Math.round(Math.min(overlap, room));
}

/** Whether `element` takes typed text. */
export function takesText(element: Element | null): element is HTMLElement {
  if (element === null) return false;
  if (element instanceof HTMLTextAreaElement) return !element.readOnly;
  if (element instanceof HTMLInputElement) {
    return (
      !element.readOnly && !["button", "checkbox", "radio", "range", "file", "submit", "reset"].includes(element.type)
    );
  }
  return (element as HTMLElement).isContentEditable === true;
}

/** Scrolls `field` into view inside its scroller with a little air under it, so its frame is not flush with the keyboard. */
function reveal(field: HTMLElement): void {
  const before = field.style.scrollMarginBottom;
  field.style.scrollMarginBottom = `${REVEAL_MARGIN}px`;
  field.scrollIntoView({ block: "nearest", inline: "nearest" });
  field.style.scrollMarginBottom = before;
}

/** The element holding the caret now, through open shadow roots. */
export function deepActive(root: Document = document): Element | null {
  let active: Element | null = root.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return active;
}

/** The next node up the composed tree. */
function composedParent(node: Node): Node | null {
  if (node instanceof Element && node.assignedSlot) return node.assignedSlot;
  const parent = node.parentNode;
  if (parent instanceof ShadowRoot) return parent.host;
  return parent;
}

/** The direct child of `layer` that holds `node` (a region's wrap), or null. */
export function wrapOf(layer: HTMLElement, node: Node): HTMLElement | null {
  let current: Node | null = node;
  while (current) {
    const parent: Node | null = composedParent(current);
    if (parent === layer) return current instanceof HTMLElement ? current : null;
    current = parent;
  }
  return null;
}

/**
 * Watches the caret and the keyboard and sizes the region the caret is in. Returns the undo.
 * `inset` and `visibleBottom` are injectable for tests.
 */
export function installKeyboardAvoid(
  layer: HTMLElement,
  options: {
    readonly inset?: KeyboardInset;
    readonly viewportHeight?: () => number;
    readonly later?: (fn: () => void) => void;
  } = {},
): () => void {
  const inset = options.inset ?? keyboardInset();
  const viewportHeight = options.viewportHeight ?? ((): number => globalThis.innerHeight);
  const later = options.later ?? ((fn: () => void): void => void requestAnimationFrame(fn));
  let held: { wrap: HTMLElement; px: number } | null = null;
  let off: (() => void) | null = null;

  const release = (): void => {
    if (!held) return;
    held.wrap.style.removeProperty(SHRINK_PROPERTY);
    held = null;
  };

  const update = (): void => {
    const field = deepActive(layer.ownerDocument);
    const covered = inset.current();
    const wrap = covered > 0 && takesText(field) ? wrapOf(layer, field) : null;
    if (!wrap || !field) {
      release();
      return;
    }
    if (held && held.wrap !== wrap) release();
    // The wrap as drawn with no shrink: its box now plus what it already gave up.
    const box = wrap.getBoundingClientRect();
    // The box and the keyboard are screen pixels; the shrink is the wrap's own layout pixels.
    const scale = layoutScale(wrap).y;
    const px = shrinkFor(box.top / scale, box.bottom / scale + (held?.px ?? 0), (viewportHeight() - covered) / scale);
    if (px === (held?.px ?? 0)) {
      if (held) later(() => reveal(field as HTMLElement));
      return;
    }
    held = { wrap, px };
    wrap.style.setProperty(SHRINK_PROPERTY, `${px}px`);
    // The panel lays out again in the smaller box, then the field is brought into view inside its scroller.
    later(() => reveal(field as HTMLElement));
  };

  // A focus change settles after the blur that precedes it: read the caret once the old field has let go.
  const settle = (): void => void setTimeout(update, 0);
  const doc = layer.ownerDocument;
  doc.addEventListener("focusin", settle);
  doc.addEventListener("focusout", settle);
  off = inset.subscribe(update);
  update();

  return () => {
    doc.removeEventListener("focusin", settle);
    doc.removeEventListener("focusout", settle);
    off?.();
    off = null;
    release();
  };
}
