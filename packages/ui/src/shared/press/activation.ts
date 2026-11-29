import { onHold, onTap } from "../tap.js";

/** How an activation arrived: a tap, a synthesized click (the focus route's `click()`, assistive technology), a key, or a hold. */
export type ActivationSource = "pointer" | "click" | "keyboard" | "hold" | "menu";

export interface ActivationOptions {
  /** Whether a press is allowed now. False (a disabled control) refuses every source; read at the event, never cached. */
  readonly enabled?: () => boolean;
  /**
   * Whether Inspect (a hold, a right-click) still works while `enabled()` is false: the explicit exception for a
   * read-only control that is allowed to be looked at. Default: no, a disabled control inspects nothing either.
   */
  readonly inspectWhenDisabled?: () => boolean;
  /** What a tap, a synthesized click or Enter / Space does. */
  readonly onPress: (source: ActivationSource) => void;
  /** What a hold or a right-click does (Inspect). Timed only while `wantsHold()` is true. */
  readonly onHold?: (source: ActivationSource) => void;
  /** Whether the control has an Inspect to time a hold for (read again at `sync()`). Default: when `onHold` is given. */
  readonly wantsHold?: () => boolean;
  /** Presses on a click with no pointer behind it (`detail` 0). Default true. */
  readonly clicks?: boolean;
  /** Presses on Enter / Space while the element itself has focus (a `tabindex=-1` stop a screen reader focused). */
  readonly keyboard?: boolean;
}

export interface Activation {
  /** Reads `wantsHold()` again and times (or stops timing) a hold. Call it after each update. */
  sync(): void;
  /** Removes every listener and stops every timer. */
  dispose(): void;
}

/**
 * The events some activation owner already took: the nearest owner of an event wins, so a press on an actionable part
 * inside another actionable element runs the part's handler and never also the parent's, on every path (pointer, click, key).
 */
const claimed = new WeakSet<Event>();

function claim(event: Event): boolean {
  if (claimed.has(event)) return false;
  claimed.add(event);
  return true;
}

/**
 * The one activation path of every press control (`McPress`, `McButton`, `tapped()`, a client screen's `data-action`
 * parts): pointer taps (`onTap`: never the lift that ends a swipe), a hold or right-click (`onHold`), a synthesized
 * click (`detail` 0: the focus route's `element.click()`, assistive technology), and, where asked, Enter / Space on the
 * focused element. Availability is decided here once: `enabled()` for a press, `enabled()` or `inspectWhenDisabled()`
 * for an Inspect. Returns the handle that re-reads the hold and removes everything.
 */
export function bindActivation(element: HTMLElement, options: ActivationOptions): Activation {
  const enabled = (): boolean => options.enabled?.() ?? true;
  const mayInspect = (): boolean => enabled() || (options.inspectWhenDisabled?.() ?? false);
  /** Whether this element is the nearest owner of the press now under way (set at the pointer's press). */
  let owns = true;
  const down = (event: PointerEvent): void => {
    owns = claim(event);
  };
  // Registered before `onTap`'s own pointerdown so the claim is known when it asks `enabled()`.
  element.addEventListener("pointerdown", down);
  const stopTap = onTap(
    element,
    () => {
      if (owns && enabled()) options.onPress("pointer");
    },
    { enabled: () => owns && enabled() },
  );
  const click = (event: MouseEvent): void => {
    if (!claim(event)) return;
    // A pointer's own click (`detail` above 0) is the tap above, which already ran or refused.
    if (event.detail !== 0 || !enabled()) return;
    options.onPress("click");
  };
  if (options.clicks !== false) element.addEventListener("click", click);
  const key = (event: KeyboardEvent): void => {
    if (event.key !== "Enter" && event.key !== " ") return;
    if (event.repeat || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    // Only the element's own focus: a native control inside it (a `<button>`) answers its own keys with a click.
    if (event.composedPath()[0] !== element || !claim(event)) return;
    event.preventDefault();
    // The screen's focus route also listens for Enter: one key, one activation.
    event.stopPropagation();
    if (enabled()) options.onPress("keyboard");
  };
  if (options.keyboard) element.addEventListener("keydown", key);
  let stopHold: (() => void) | null = null;
  const sync = (): void => {
    const wants = options.onHold !== undefined && (options.wantsHold?.() ?? true);
    if (wants && !stopHold) {
      stopHold = onHold(element, (event) => {
        if (!owns || !mayInspect()) return;
        options.onHold?.(event.type === "contextmenu" ? "menu" : "hold");
      });
    } else if (!wants && stopHold) {
      stopHold();
      stopHold = null;
    }
  };
  sync();
  return {
    sync,
    dispose: () => {
      stopTap();
      stopHold?.();
      stopHold = null;
      element.removeEventListener("pointerdown", down);
      element.removeEventListener("click", click);
      element.removeEventListener("keydown", key);
    },
  };
}
