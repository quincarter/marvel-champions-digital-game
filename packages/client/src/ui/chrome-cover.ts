/**
 * What is drawn on the canvas over the shared chrome buttons: the card popovers (`ui/card-hover-preview.ts`: the mouse
 * hover, the held-Inspect zoom and the long-press Peek). The chrome layer (`dom/chrome-layer.ts`) is DOM, so it sits
 * above everything the canvas draws; it cuts these rects out of itself so an enlarged card is the topmost thing on
 * screen (#1487). Kept apart from `ui/chrome-state.ts`: a popover moves with the pointer, and that redraws no button.
 */
import type { Rect } from "../view/layout.js";

const covers = new Map<object, Rect>();
const listeners = new Set<() => void>();

/** Says where `owner` covers the chrome now, or null once it covers nothing; a no-op when that is already so. */
export function setChromeCover(owner: object, rect: Rect | null): void {
  const was = covers.get(owner) ?? null;
  if (was === rect) return;
  if (was && rect && was.x === rect.x && was.y === rect.y && was.width === rect.width && was.height === rect.height)
    return;
  if (rect) covers.set(owner, rect);
  else covers.delete(owner);
  for (const listener of [...listeners]) listener();
}

/** Every rect the chrome gives way to now, in game coordinates. */
export function chromeCovers(): readonly Rect[] {
  return [...covers.values()];
}

/** Calls `listener` whenever a cover appears, moves or goes; returns the function that stops listening. */
export function onChromeCoverChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
