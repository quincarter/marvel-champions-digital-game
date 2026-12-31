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
 * it; its default (focusing a tapped text field) still happens.
 *
 * The click a touch ends with is let through when it goes to what the finger pressed: native buttons press on it. A tap
 * answered on the lift may already have drawn something else under the finger, though, and the click then goes to that,
 * which the finger never touched: on a phone's first launch, "Choose your table" went on to the download step, whose Back
 * stood where Use had been, and the click took the player straight back (#1831). Such a click is stopped (`strayClick`).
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

/** A touch press, for the click that ends it: what it went down on, and when it lifted. */
export interface TouchPress {
  readonly under: ReadonlySet<EventTarget>;
  readonly upAt: number | null;
}

/**
 * Whether the click that ends a touch went to something the finger never pressed: drawn there after the press went down.
 * A click with no pointer behind it (`detail` 0: a key, the focus route's `click()`, assistive technology), or one long
 * after the lift, is not the touch's.
 */
export function strayClick(
  press: TouchPress | null,
  click: { detail: number; timeStamp: number },
  target: EventTarget | undefined,
): boolean {
  if (!press || click.detail === 0 || target === undefined) return false;
  if (press.upAt !== null && click.timeStamp - press.upAt > ECHO_MS) return false;
  return !press.under.has(target);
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
      if (element && element !== target && "addEventListener" in element) {
        for (const type of ["touchend", "touchcancel"])
          element.addEventListener(type, lift, { once: true, passive: true });
      }
    },
    opts,
  );
  target.addEventListener("touchend", lift, opts);
  target.addEventListener("touchcancel", lift, opts);
  let press: TouchPress | null = null;
  target.addEventListener(
    "pointerdown",
    (event) => {
      const pointer = event as PointerEvent;
      press = pointer.pointerType === "mouse" ? null : { under: new Set(event.composedPath()), upAt: null };
    },
    opts,
  );
  target.addEventListener(
    "pointerup",
    (event) => {
      if (press && press.upAt === null) press = { ...press, upAt: event.timeStamp };
    },
    opts,
  );
  target.addEventListener(
    "click",
    (event) => {
      const ended = press;
      // Only the first click: one a label passes on to its field is the same press, answered.
      press = null;
      if (!strayClick(ended, event as MouseEvent, event.composedPath()[0])) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    { capture: true },
  );
  for (const type of ECHO_EVENTS) {
    target.addEventListener(
      type,
      (event) => {
        if (filter.isEcho(event as MouseEvent)) event.stopImmediatePropagation();
      },
      { capture: true },
    );
  }
  return filter;
}
