/**
 * Screen pixels per layout pixel. `getBoundingClientRect()`, `clientX` / `clientY` and `innerWidth` / `innerHeight` are
 * screen pixels; `scrollTop`, the `client*` / `offset*` sizes and inline `left` / `top` / `width` are the element's own layout
 * pixels. Under a scaled ancestor (couch mode, a fixed resolution) the two differ, so a distance read in one is converted
 * before it is used as the other.
 */
export interface LayoutScale {
  readonly x: number;
  readonly y: number;
}

/** `offset*` sizes are whole pixels, so a drawn size within this of one is no scale at all. */
const ROUNDING = 0.5;

function ratio(drawn: number, laidOut: number): number {
  return laidOut > 0 && drawn > 0 && Math.abs(drawn - laidOut) > ROUNDING ? drawn / laidOut : 1;
}

/** The scale `element` is drawn at, per axis; exactly 1 when it is not scaled or not laid out. */
export function layoutScale(element: Element): LayoutScale {
  const box = element.getBoundingClientRect();
  const { offsetWidth = 0, offsetHeight = 0 } = element as HTMLElement;
  return { x: ratio(box.width, offsetWidth), y: ratio(box.height, offsetHeight) };
}

/** The scale around `node`: that of the nearest element at or above it (across shadow roots) that has a box. */
export function surroundingScale(node: Node): LayoutScale {
  for (let at: Node | null = node; at; at = at.parentNode ?? (at as ShadowRoot).host ?? null) {
    if (at instanceof HTMLElement && at.offsetWidth > 0) return layoutScale(at);
  }
  return { x: 1, y: 1 };
}
