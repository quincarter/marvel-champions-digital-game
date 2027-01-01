/**
 * A tap on a Lit panel (the card view's Close, Full rules text, a disabled Pay with) must press only that panel. After a
 * touch, browsers also send "compatibility" mouse events (mousemove, mousedown, mouseup) at the same point. Phaser
 * listens for mouse events on the canvas and on the window, so it took those echoes as a second, mouse press: on an
 * iPhone, Close shut the card view and then pressed End turn on the board under it, and the other buttons closed the
 * card view through its backdrop (reported by kitkat on Discord, iPhone 15 Pro, Safari saved to the home screen).
 *
 * Chromium marks an echo (`sourceCapabilities.firesTouchEvents`) and Phaser skips the marked ones that reach the
 * window, but Safari and Firefox mark nothing. This guard tells an echo apart by where and when it comes, as the
 * browsers that mark them do: a mouse event while a finger is down, or within `ECHO_MS` of a touch ending and within
 * `ECHO_SLOP_PX` of where it ended. An echo is stopped in the window's capture phase, before Phaser or any element hears
 * it; its default (focusing a tapped text field) still happens, unless what the finger pressed has left the page by then
 * (a step of a setup drawn on the lift): the focus would go to whatever was drawn under the finger, which nobody
 * pressed, and the next Enter or A would press it (#1831). `click` is left alone: panel controls press on the pointer's
 * own tap and ignore a pointer's click (`bindActivation`), and Phaser never reads it.
 *
 * On a device with both a touch screen and a mouse or trackpad (Safari, Firefox), a real mouse press within `ECHO_MS`
 * and `ECHO_SLOP_PX` of where a finger just lifted is taken for an echo and dropped: the price of telling them apart.
 */

/** How long after a touch ends its echoes can still arrive (Safari sends them after its tap delay, well under this). */
export const ECHO_MS = 1000;
/** How far from where the touch ended an echo can land. */
export const ECHO_SLOP_PX = 24;

/**
 * How long "a finger is down" holds without another touch event. A touch whose element left the page before the finger
 * lifted never brings its `touchend` to the window, and must not stop every mouse event after it.
 */
export const DOWN_MS = 5000;

/** The mouse events Phaser reads (`MouseManager`) and that a touch is echoed as. */
export const ECHO_EVENTS = ["mousemove", "mousedown", "mouseup"] as const;

/** The slice of a mouse event the check reads. */
export interface MouseLike {
  readonly clientX: number;
  readonly clientY: number;
  readonly timeStamp: number;
  /** `InputDeviceCapabilities` (Chromium only): says whether the mouse event came from a touch. */
  readonly sourceCapabilities?: { readonly firesTouchEvents?: boolean } | null;
}

/** Remembers the latest touches and says whether a mouse event is one of their echoes. */
export class TouchEchoFilter {
  /** Fingers down now, and when a touch event last said so. */
  #down = 0;
  #downAt = 0;
  /** Where and when the last finger lifted. */
  #lifted: { readonly x: number; readonly y: number; readonly at: number } | null = null;

  touchStart(fingers: number, at: number): void {
    this.#down = fingers;
    this.#downAt = at;
  }

  /** A finger lifted (or the touch was cancelled) at a point; `fingers` are the ones still down. */
  touchEnd(x: number, y: number, at: number, fingers: number): void {
    this.#down = fingers;
    this.#downAt = at;
    this.#lifted = { x, y, at };
  }

  isEcho(event: MouseLike): boolean {
    const caps = event.sourceCapabilities;
    // A browser that marks its echoes is believed either way.
    if (caps && typeof caps.firesTouchEvents === "boolean") return caps.firesTouchEvents;
    if (this.#down > 0 && event.timeStamp - this.#downAt <= DOWN_MS) return true;
    const lifted = this.#lifted;
    if (!lifted) return false;
    const age = event.timeStamp - lifted.at;
    if (age < 0 || age > ECHO_MS) return false;
    return Math.hypot(event.clientX - lifted.x, event.clientY - lifted.y) <= ECHO_SLOP_PX;
  }
}

/** The window's parts the guard uses, so a test can pass its own. */
export interface EchoTarget {
  addEventListener(type: string, listener: (event: Event) => void, options: AddEventListenerOptions): void;
}

/** Starts stopping touch echoes on `target` (the window). Returns the filter, for a test to read. */
export function installTouchEchoGuard(target: EchoTarget = window): TouchEchoFilter {
  const filter = new TouchEchoFilter();
  const opts: AddEventListenerOptions = { capture: true, passive: true };
  /** The last lift heard, so the one heard on both the element and the window counts once. */
  let heard: Event | null = null;
  /** What the last finger went down on. */
  let pressed: EventTarget | undefined;
  const lift = (event: Event): void => {
    if (event === heard) return;
    heard = event;
    const touch = (event as TouchEvent).changedTouches[0];
    if (!touch) return;
    filter.touchEnd(touch.clientX, touch.clientY, event.timeStamp, (event as TouchEvent).touches.length);
  };
  target.addEventListener(
    "touchstart",
    (event) => {
      filter.touchStart((event as TouchEvent).touches.length, event.timeStamp);
      // The lift also goes to the touched element itself, which still hears it after a redraw took it off the page.
      const element = event.composedPath?.()[0];
      pressed = element;
      if (element && element !== target && "addEventListener" in element) {
        for (const type of ["touchend", "touchcancel"])
          element.addEventListener(type, lift, { once: true, passive: true });
      }
    },
    opts,
  );
  target.addEventListener("touchend", lift, opts);
  target.addEventListener("touchcancel", lift, opts);
  for (const type of ECHO_EVENTS) {
    target.addEventListener(
      type,
      (event) => {
        if (!filter.isEcho(event as MouseEvent)) return;
        event.stopImmediatePropagation();
        if (type === "mousedown" && (pressed as Partial<Node> | undefined)?.isConnected === false)
          event.preventDefault();
      },
      { capture: true },
    );
  }
  return filter;
}
