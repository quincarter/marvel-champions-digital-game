/**
 * A phone's on-screen keyboard overlays the page without resizing it, so the page keeps its size and the keyboard covers its
 * bottom. The covered strip comes from the shared store (`platform/keyboard-inset.ts`: the app's report, the VirtualKeyboard
 * API, the visual viewport). The lobby only needs to know that the keyboard is up, to give the Chat tab all the room (the
 * page drops its header and footer); the region that holds the chat field ends above the keyboard by itself
 * (`dom/keyboard-avoid.ts`).
 */
import { keyboardInset } from "../../platform/keyboard-inset.js";

/** Calls `changed(covered)` (CSS pixels, 0 when the keyboard is down) whenever the covered strip changes. Returns the way to stop, which also reports 0. */
export function watchKeyboard(current: () => number, changed: (covered: number) => void): () => void {
  const store = keyboardInset();
  const read = (css: number): void => {
    const covered = Math.round(css);
    if (covered === current()) return;
    changed(covered);
  };
  const off = store.subscribe(read);
  // The keyboard may already be up (the app reported before this screen opened).
  read(store.current());
  return () => {
    off();
    changed(0);
  };
}
