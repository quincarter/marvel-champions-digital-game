import { vi } from "vitest";

/** A box in screen pixels, as a test draws an element. */
export interface DrawnBox {
  readonly left?: number;
  readonly top?: number;
  readonly width?: number;
  readonly height?: number;
}

/**
 * For unit tests (happy-dom lays nothing out): draws every element at `scale`. `boxOf` answers an element's box in layout
 * pixels (null: 100 x 40 at the origin); `getBoundingClientRect` answers it scaled, `offsetWidth` / `offsetHeight` not.
 * Undone by `vi.restoreAllMocks()`.
 */
export function drawAt(scale: number, boxOf: (element: Element) => DrawnBox | null = () => null): void {
  const layout = (element: Element): Required<DrawnBox> => ({
    left: 0,
    top: 0,
    width: 100,
    height: 40,
    ...boxOf(element),
  });
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const box = layout(this);
    return new DOMRect(box.left * scale, box.top * scale, box.width * scale, box.height * scale);
  });
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
    return layout(this).width;
  });
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
    return layout(this).height;
  });
}
