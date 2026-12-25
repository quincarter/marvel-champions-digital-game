import type { ReactiveController, ReactiveControllerHost } from "lit";

/** Present on the host while its entrance plays. */
export const ENTERING_ATTRIBUTE = "entering";

/** Input that ends the entrance. Heard on the way down and never consumed, so it still does its own job. */
const INTERRUPTS = ["pointerdown", "pointerup", "pointercancel", "keydown", "wheel", "click"] as const;

/** How long after a release the entrance waits for its click: a touch sends it after the release, hit-testing again. */
const RELEASE_MS = 100;

/** Wheel events closer together than this are one scroll (a trackpad's momentum, a spun wheel). */
const WHEEL_GAP_MS = 200;

// When the scroll now under way began. Listened for from boot (the routes import the pages), so a scroll that started on
// the page before is known.
let scrollBegan = -Infinity;
let lastWheel = -Infinity;
globalThis.window?.addEventListener(
  "wheel",
  ({ timeStamp }) => {
    if (timeStamp - lastWheel > WHEEL_GAP_MS) scrollBegan = timeStamp;
    lastWheel = timeStamp;
  },
  { capture: true, passive: true },
);

/** The openings that have had their entrance this session, by the key `play` was given. Memory only. */
const opened = new Set<string>();

/** A stick pushed this far counts as a press. */
const STICK = 0.5;

/** The pad buttons and stick directions down now, across every pad. */
function padHeld(): Set<string> {
  const held = new Set<string>();
  for (const pad of globalThis.navigator?.getGamepads?.() ?? []) {
    if (!pad?.connected) continue;
    pad.buttons.forEach((button, index) => {
      if (button.pressed) held.add(`${pad.index}:b${index}`);
    });
    pad.axes.forEach((value, index) => {
      if (Math.abs(value) > STICK) held.add(`${pad.index}:a${index}${value > 0 ? "+" : "-"}`);
    });
  }
  return held;
}

export interface EntranceOptions {
  /** How long the whole entrance runs: the last animation's delay plus its length, or a little more. */
  readonly durationMs: number;
  /** The entrance is over (run out or interrupted): everything is in its place, so rects can be read again. */
  readonly onDone?: () => void;
}

/**
 * Holds `entering` on a page for one entrance (#1680). `play` runs it once per element (a later draw or model change never
 * replays it) and, given a key, once a session for that key (a page left and opened again is a new element). A key,
 * wheel or controller press ends it at once; a held key repeating and a scroll begun before it opened are not presses.
 * A pointer press holds what is under it still and ends it after the release, so the control does not move from under
 * the finger. With less motion asked for, by the system or by the app setting passed in, it never starts. The page's
 * styles do the moving (`entrance.styles.ts`).
 */
export class EntranceController implements ReactiveController {
  readonly #host: ReactiveControllerHost & HTMLElement;
  readonly #options: EntranceOptions;
  #played = false;
  #timer: ReturnType<typeof setTimeout> | null = null;
  #frame: number | null = null;
  #openedAt = 0;
  #pressed = false;

  constructor(host: ReactiveControllerHost & HTMLElement, options: EntranceOptions) {
    this.#host = host;
    this.#options = options;
    host.addController(this);
  }

  play(reducedMotion: boolean, key?: string): void {
    if (this.#played) return;
    this.#played = true;
    if (key !== undefined) {
      if (opened.has(key)) return;
      opened.add(key);
    }
    if (reducedMotion || globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    this.#host.toggleAttribute(ENTERING_ATTRIBUTE, true);
    this.#openedAt = performance.now();
    for (const type of INTERRUPTS) window.addEventListener(type, this.#input, { capture: true, passive: true });
    this.#timer = setTimeout(this.#finish, this.#options.durationMs);
    // A controller sends no event: its presses are read each frame. One already down (the press that came here) is not.
    let before = padHeld();
    const read = (): void => {
      const now = padHeld();
      if ([...now].some((key) => !before.has(key))) return this.#finish();
      before = now;
      this.#frame = requestAnimationFrame(read);
    };
    this.#frame = requestAnimationFrame(read);
  }

  hostDisconnected(): void {
    this.#stop();
  }

  readonly #input = (event: Event): void => {
    switch (event.type) {
      case "pointerdown":
        // Another button opens a menu, which can take its release.
        if ((event as PointerEvent).button > 0) break;
        return this.#hold(event);
      // A release with no press heard here ends a press made on the page before.
      case "pointerup":
        if (this.#pressed) this.#timer = setTimeout(this.#finish, RELEASE_MS);
        return;
      case "pointercancel":
        if (this.#pressed) this.#finish();
        return;
      case "keydown":
        if ((event as KeyboardEvent).repeat) return;
        break;
      case "wheel":
        if (scrollBegan < this.#openedAt) return;
        break;
    }
    this.#finish();
  };

  /** Pauses whatever moves the pressed control (itself and its ancestors, through shadow roots) until the release. */
  #hold(event: Event): void {
    this.#pressed = true;
    clearTimeout(this.#timer!);
    for (const node of event.composedPath())
      if (node instanceof Element) for (const animation of node.getAnimations?.() ?? []) animation.pause();
  }

  readonly #finish = (): void => {
    if (this.#stop()) this.#options.onDone?.();
  };

  /** Ends the entrance; false when none was playing. */
  #stop(): boolean {
    if (this.#timer === null) return false;
    clearTimeout(this.#timer);
    this.#timer = null;
    if (this.#frame !== null) cancelAnimationFrame(this.#frame);
    this.#frame = null;
    this.#pressed = false;
    for (const type of INTERRUPTS) window.removeEventListener(type, this.#input, { capture: true });
    this.#host.removeAttribute(ENTERING_ATTRIBUTE);
    return true;
  }
}
