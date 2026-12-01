/**
 * A press that begins on a Lit panel (or anything else drawn over the canvas) is the panel's, never a Phaser control's.
 *
 * Phaser listens for `mousedown` and `touchstart` on the window as well as on the canvas, so it notices a press that
 * begins outside the canvas. It then still hit-tests the game objects under that point, and a zone's own
 * `pointerdown` / `pointerup` fire for a press the player made on the panel above it. The card view keeps a full-screen
 * backdrop zone under its page, so a tap on its disabled Pay with closed it (kitkat's report on an iPhone; a touch on
 * any phone did the same), and on Safari the mouse events a touch echoes reached the board under a card view that
 * had just closed (`platform/touch-echo-guard.ts`).
 *
 * This removes those two window listeners, and lets Phaser's window `mouseup` through only while the mouse is down on
 * the canvas: a release on a panel after a press on it would otherwise still reach the zones under the panel (a bare
 * `pointerup` listener fires with no press). A drag that began on the canvas and is released over a panel still ends,
 * and a touch's `touchend` always goes to the canvas it began on. Nothing in the client reads Phaser's "pointer down
 * outside" event.
 */

/** The parts of Phaser's mouse and touch managers this reads: the window listeners `startListeners` added. */
interface WindowDownListeners {
  readonly mouse?: { readonly onMouseDownWindow?: unknown; readonly onMouseUpWindow?: unknown } | null;
  readonly touch?: { readonly onTouchStartWindow?: unknown } | null;
  /** Down while a mouse press that began on the canvas is held. */
  readonly mousePointer?: { readonly isDown: boolean } | null;
}

/** The windows Phaser may have listened on: the top window when it can reach it, else its own (`MouseManager`). */
function listenedWindows(own: Window): Window[] {
  const windows = [own];
  try {
    if (own.top && own.top !== own) windows.push(own.top);
  } catch {
    // A cross-origin parent: Phaser fell back to its own window too.
  }
  return windows;
}

/** Phaser types its listeners as `Function`: the one it added, when there is one. */
const listener = (value: unknown): EventListener | null =>
  typeof value === "function" ? (value as EventListener) : null;

/** Stops Phaser hearing a mouse or touch press that began off the canvas. Call once its input has started listening. */
export function dropOffCanvasPresses(input: WindowDownListeners, own: Window = window): void {
  const mouseDown = listener(input.mouse?.onMouseDownWindow);
  const mouseUp = listener(input.mouse?.onMouseUpWindow);
  const touchStart = listener(input.touch?.onTouchStartWindow);
  // A Phaser that renamed its listeners would quietly bring the bug back: say so in development.
  if (import.meta.env?.DEV && ((input.mouse && (!mouseDown || !mouseUp)) || (input.touch && !touchStart)))
    console.warn("[off-canvas-presses] Phaser's window listeners were not found; panel presses may reach the canvas");
  const pressedOnCanvas = (event: Event): void => {
    if (input.mousePointer?.isDown) mouseUp?.(event);
  };
  // The wrapper stays for the page's life: the app never destroys its game, and Phaser's handler checks it is enabled.
  for (const target of listenedWindows(own)) {
    if (mouseDown) target.removeEventListener("mousedown", mouseDown);
    if (mouseUp) {
      target.removeEventListener("mouseup", mouseUp);
      target.addEventListener("mouseup", pressedOnCanvas, { passive: true });
    }
    if (touchStart) target.removeEventListener("touchstart", touchStart);
  }
}
