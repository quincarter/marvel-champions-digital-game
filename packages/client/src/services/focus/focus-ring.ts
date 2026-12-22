/**
 * The service's focus ring: the DOM ring of `dom/dom-ring.ts`, with no scene behind it. It is one element over the page,
 * framing a control's box, drawn with the same look (`ringStyle`) and keeping the same single-owner rule: while the ring is
 * drawn on a control that holds the browser's focus, that control wears `data-route-ring`, so its own `:focus-visible`
 * outline stands aside and exactly one ring is visible (text fields excepted, they keep their caret and outline).
 */
import { composedContains, deepActiveElement } from "../../dom/element-stops.js";
import { ROUTE_RING_ATTRIBUTE, ringStyle } from "../../dom/dom-ring.js";
import { layoutBoxOf } from "../../dom/scroll-geometry.js";
import { selectionRing } from "../../tokens.js";
import { isTextEntry } from "../../view/keyboard-intent.js";

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

const KEYFRAMES = "@keyframes mc-ring-pulse { from { opacity: 1; } to { opacity: 0.45; } }";

export class FocusRingView {
  readonly #parent: () => HTMLElement;
  readonly #element: HTMLDivElement;
  readonly #inner: HTMLDivElement;
  #target: Element | null = null;
  #marked: Element | null = null;
  #shown = false;
  readonly #refocus = (): void => this.#mark();

  /** `parent`: where the ring goes (the panel layer, above the page), looked up when it first shows. */
  constructor(parent: () => HTMLElement = () => document.getElementById("mc-ui") ?? document.body) {
    this.#parent = parent;
    this.#element = document.createElement("div");
    this.#element.className = "mc-focus-ring";
    Object.assign(this.#element.style, {
      position: "fixed",
      pointerEvents: "none",
      boxSizing: "border-box",
      zIndex: "10",
      display: "none",
    });
    this.#inner = document.createElement("div");
    Object.assign(this.#inner.style, { position: "absolute", inset: "0", boxSizing: "border-box" });
    this.#element.append(this.#inner);
    if (!document.getElementById("mc-ring-keyframes")) {
      const style = document.createElement("style");
      style.id = "mc-ring-keyframes";
      style.textContent = KEYFRAMES;
      document.head.append(style);
    }
  }

  get visible(): boolean {
    return this.#shown;
  }

  /** The control the ring currently frames. */
  get target(): Element | null {
    return this.#target;
  }

  show(box: Box, target: Element | null, mode: "static" | "pulse" = "static", reducedMotion = false): void {
    this.#shown = true;
    if (!this.#element.isConnected) this.#parent().append(this.#element);
    this.#follow(target);
    const { left, top, width, height, ...look } = ringStyle(this.#inParent(box));
    Object.assign(this.#element.style, { left, top, width, height, display: "block" });
    Object.assign(this.#inner.style, look);
    this.#inner.style.animation =
      mode === "pulse" && !reducedMotion
        ? `mc-ring-pulse ${selectionRing.pulseMs}ms ease-in-out infinite alternate`
        : "none";
    this.#mark();
  }

  /**
   * `box` (screen pixels) in the ring's parent's layout pixels: the panel layer is a transformed box, so the fixed ring is
   * placed from its corner and scaled with it (couch mode, a letterboxed fixed resolution). The body is the screen itself.
   */
  #inParent(box: Box): Box {
    const parent = this.#element.parentElement;
    return parent && parent !== document.body ? layoutBoxOf(box, parent) : box;
  }

  hide(): void {
    this.#shown = false;
    this.#element.style.display = "none";
    this.#setMark(null);
    this.#follow(null);
  }

  destroy(): void {
    this.hide();
    this.#element.remove();
  }

  #follow(target: Element | null): void {
    if (target === this.#target) return;
    for (const type of ["focusin", "focusout"]) this.#target?.removeEventListener(type, this.#refocus);
    this.#target = target;
    for (const type of ["focusin", "focusout"]) target?.addEventListener(type, this.#refocus);
  }

  /** The control that has focus inside the ring's target wears the mark, so its own outline stands aside. */
  #mark(): void {
    let next: Element | null = null;
    if (this.#shown && this.#target) {
      const active = deepActiveElement();
      if (active && composedContains(this.#target, active) && !isTextEntry(active)) next = active;
    }
    this.#setMark(next);
  }

  #setMark(next: Element | null): void {
    if (next === this.#marked) return;
    this.#marked?.removeAttribute(ROUTE_RING_ATTRIBUTE);
    this.#marked = next;
    next?.setAttribute(ROUTE_RING_ATTRIBUTE, "");
  }
}
