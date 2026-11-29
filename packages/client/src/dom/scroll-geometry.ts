/**
 * Scroll geometry that is right under a scale. `getBoundingClientRect()` answers in screen pixels, `scrollTop` / `scrollLeft`
 * / `clientHeight` / `offsetHeight` in the element's own layout pixels, and Phaser scales the DOM layer to fit the game (FIT,
 * couch mode): one layout pixel is then `scale` screen pixels. Every place that turns a drawn distance into a scroll amount (or a
 * page of rows into a count) goes through here, so none mixes the two.
 */

/** How many screen pixels one layout pixel of `element` takes, per axis (1 when it is not laid out or not scaled). */
export function layoutScale(element: HTMLElement): { readonly x: number; readonly y: number } {
  const box = element.getBoundingClientRect();
  return {
    x: element.offsetWidth > 0 && box.width > 0 ? box.width / element.offsetWidth : 1,
    y: element.offsetHeight > 0 && box.height > 0 ? box.height / element.offsetHeight : 1,
  };
}

/** The part of a scrollport that pinned headers cover, in screen pixels (a sticky row and column of names). */
export interface PinnedInsets {
  readonly width: number;
  readonly height: number;
}

/**
 * How far `scroller` must scroll, in its own layout pixels, to show all of `item` clear of the pinned names: the least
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
  const left = box.left + pinned.width;
  const top = box.top + pinned.height;
  let dx = 0;
  let dy = 0;
  if (at.left < left) dx = (at.left - left) / scale.x;
  else if (at.right > box.right) dx = (at.right - box.right) / scale.x;
  if (at.top < top || at.height > box.height) dy = (at.top - top) / scale.y;
  else if (at.bottom > box.bottom) dy = (at.bottom - box.bottom) / scale.y;
  return { left: dx, top: dy };
}

/** How many rows of `rowHeight` (layout pixels) a page of `scroller` holds, one less than shows, clear of `pinnedHeight` (layout px). */
export function pageRows(scroller: HTMLElement, rowHeight: number, pinnedHeight = 0): number {
  return Math.max(1, Math.floor((scroller.clientHeight - pinnedHeight) / Math.max(1, rowHeight)) - 1);
}
