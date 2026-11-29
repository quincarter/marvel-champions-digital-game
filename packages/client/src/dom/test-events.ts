/** Real events for the dom plumbing's tests: a pointer tap, a click with or without a pointer behind it, and a key. */

/** A tap on `element`: a pointer press and release in the same place (the tap rule's own shape). */
export function tap(element: Element, at: { x: number; y: number } = { x: 5, y: 5 }): void {
  const init = { bubbles: true, composed: true, clientX: at.x, clientY: at.y, pointerId: 1, button: 0 };
  element.dispatchEvent(new PointerEvent("pointerdown", init));
  element.dispatchEvent(new PointerEvent("pointerup", init));
}

/** A click the browser dispatches: `detail` 0 is one with no pointer behind it (assistive technology, `element.click()`). */
export function click(element: Element, detail = 0): void {
  element.dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true, detail }));
}

export function key(element: Element, name: string, init: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { key: name, bubbles: true, composed: true, cancelable: true, ...init });
  element.dispatchEvent(event);
  return event;
}
