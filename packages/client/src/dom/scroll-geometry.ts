/**
 * Scroll geometry that is right under a scale. `getBoundingClientRect()` answers in screen pixels, `scrollTop` / `scrollLeft`
 * / `clientHeight` / `offsetHeight` in the element's own layout pixels, and Phaser scales the DOM layer to fit the game (FIT,
 * couch mode): one layout pixel is then `scale` screen pixels. Every place that turns a drawn distance into a scroll amount (or a
 * page of rows into a count) goes through here, so none mixes the two.
 */
import { layoutScale } from "@mc/ui/layout-scale";

/** How many screen pixels one layout pixel of `element` takes, per axis: `@mc/ui`'s, shared with its elements. */
export { layoutScale };

/** A box in screen pixels as one in `parent`'s own layout pixels, from its top-left corner. */
export function layoutBoxOf(
  box: { readonly x: number; readonly y: number; readonly width: number; readonly height: number },
  parent: HTMLElement,
): { x: number; y: number; width: number; height: number } {
  const origin = parent.getBoundingClientRect();
  const scale = layoutScale(parent);
  return {
    x: (box.x - origin.left) / scale.x,
    y: (box.y - origin.top) / scale.y,
    width: box.width / scale.x,
    height: box.height / scale.y,
  };
}

/** The part of a scrollport that pinned headers cover, in screen pixels (a sticky row and column of names). */
export interface PinnedInsets {
  readonly width: number;
  readonly height: number;
}

/**
 * How far `scroller` must scroll, in its own layout pixels, to show all of `item` inside its scrollport (clear of a classic
 * scrollbar and the borders) and of the pinned names: the least
 * move on each axis, or an item taller than the port to its top. Zero on an axis where it already shows.
 */
export function revealDeltas(
  scroller: HTMLElement,
  item: HTMLElement,
  pinned: PinnedInsets = { width: 0, height: 0 },
): { readonly left: number; readonly top: number } {
  const box = scroller.getBoundingClientRect();
  const at = item.getBoundingClientRect();
  const scale = layoutScale(scroller);
  // The scrollport is what is visible: inside the borders and clear of a classic scrollbar's strip (`client*`, which exclude
  // both), not the outer box. Pinned names cover its leading edges.
  const portLeft = box.left + scroller.clientLeft * scale.x;
  const portTop = box.top + scroller.clientTop * scale.y;
  const portRight = portLeft + scroller.clientWidth * scale.x;
  const portBottom = portTop + scroller.clientHeight * scale.y;
  const left = portLeft + pinned.width;
  const top = portTop + pinned.height;
  let dx = 0;
  let dy = 0;
  if (at.left < left) dx = (at.left - left) / scale.x;
  else if (at.right > portRight) dx = (at.right - portRight) / scale.x;
  // An item taller than what the pinned names leave is brought to the top of it.
  if (at.top < top || at.height > portBottom - top) dy = (at.top - top) / scale.y;
  else if (at.bottom > portBottom) dy = (at.bottom - portBottom) / scale.y;
  return { left: dx, top: dy };
}

/** How many rows of `rowHeight` (layout pixels) a page of `scroller` holds, one less than shows, clear of `pinnedHeight` (layout px). */
export function pageRows(scroller: HTMLElement, rowHeight: number, pinnedHeight = 0): number {
  return Math.max(1, Math.floor((scroller.clientHeight - pinnedHeight) / Math.max(1, rowHeight)) - 1);
}
