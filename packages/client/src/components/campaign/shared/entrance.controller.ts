import type { ReactiveController, ReactiveControllerHost } from "lit";
import { padLayoutUsableHere, rightStickReadable } from "../../../view/pad-mapping.js";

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

/** The longest a timer can run, for an e2e spec that holds an entrance open (`__mcHoldEntrances`). */
const FOREVER_MS = 2 ** 31 - 1;

/** A stick pushed this far counts as a press. */
const STICK = 0.5;

/** Less motion is asked for, by the app's own setting or by the system: nothing on a campaign page moves. */
export const prefersLessMotion = (setting: boolean): boolean =>
  setting || globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

/** The pad buttons and stick directions down now, across every pad. */
function padHeld(): Set<string> {
  const held = new Set<string>();
  for (const pad of globalThis.navigator?.getGamepads?.() ?? []) {
    // The game reads no other pad either; one's trigger can rest at an end of its axis, as if always pressed.
    if (!pad?.connected || !padLayoutUsableHere(pad.mapping)) continue;
    pad.buttons.forEach((button, index) => {
      if (button.pressed) held.add(`${pad.index}:b${index}`);
    });
    pad.axes.forEach((value, index) => {
      if (index > 1 && !rightStickReadable(pad.mapping)) return;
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
 * One of several entrances a page has, for a page whose phases each arrive on their own (the Aftermath's question, then
 * its log).
 */
export interface EntranceScene {
  /** Its name: the value of `entering` while it plays, for the page's styles. */
  readonly name: string;
  /** How long this one runs, when not the controller's own length. */
  readonly durationMs?: number;
}

/**
 * Holds `entering` on a page for one entrance (#1680). `play` runs it once per element, or once per named scene of a
 * page with several (a later draw or model change never replays one; a new scene ends the one still playing) and, given
 * a key, once a session for that key (a page left and opened again is a new element). A key, wheel or controller press
 * ends it at once; a held key repeating and a scroll begun before it opened are not presses. A pointer press holds what
 * is under it still and ends it after the release, so the control does not move from under the finger. With less motion
 * asked for, by the system or by the app setting passed in, it never starts. The page's styles do the moving
 * (`entrance.styles.ts`).
 */
export class EntranceController implements ReactiveController {
  readonly #host: ReactiveControllerHost & HTMLElement;
  readonly #options: EntranceOptions;
  readonly #played = new Set<string>();
  #timer: ReturnType<typeof setTimeout> | null = null;
  #frame: number | null = null;
  #openedAt = 0;
  #pressed = false;
  /** Whether the key or pad press that ended the entrance is still down. */
  #pressDown: () => boolean = () => false;

  constructor(host: ReactiveControllerHost & HTMLElement, options: EntranceOptions) {
    this.#host = host;
    this.#options = options;
    host.addController(this);
  }

  /**
   * The entrance is playing, or the key or pad press that ended it is still down. For a page whose entrance covers its
   * controls: its screen holds the focus route while this is true, so that press does not also reach one of them
   * unseen.
   */
  get holdsPress(): boolean {
    return this.#timer !== null || this.#pressDown();
  }

  play(reducedMotion: boolean, key?: string, scene: EntranceScene = { name: "" }): void {
    if (this.#played.has(scene.name)) return;
    this.#played.add(scene.name);
    if (key !== undefined) {
      if (opened.has(key)) return;
      opened.add(key);
    }
    if (prefersLessMotion(reducedMotion)) return;
    this.#stop();
    this.#host.setAttribute(ENTERING_ATTRIBUTE, scene.name);
    this.#openedAt = performance.now();
    for (const type of INTERRUPTS) window.addEventListener(type, this.#input, { capture: true, passive: true });
    const held = __MC_TEST_HOOKS__ && (globalThis as { __mcHoldEntrances?: boolean }).__mcHoldEntrances === true;
    this.#timer = setTimeout(this.#finish, held ? FOREVER_MS : (scene.durationMs ?? this.#options.durationMs));
    // A controller sends no event: its presses are read each frame. One already down (the press that came here) is not.
    let before = padHeld();
    const read = (): void => {
      const now = padHeld();
      const pressed = [...now].filter((button) => !before.has(button));
      if (pressed.length > 0) {
        // Once let go it stays let go: the same button pressed again is a new press.
        let down = true;
        this.#pressDown = () => (down &&= pressed.some((button) => padHeld().has(button)));
        return this.#finish();
      }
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
        this.#holdKey((event as KeyboardEvent).code);
        break;
      // Heard without its press, it belongs to the tap that opened this page (a phone sends it after the page has
      // changed); a click from a key or a reader has no `detail`.
      case "click":
        if (!this.#pressed && (event as MouseEvent).detail > 0) return;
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

  #holdKey(code: string): void {
    let down = true;
    this.#pressDown = () => down;
    const up = (event: Event): void => {
      if (event.type === "keyup" && (event as KeyboardEvent).code !== code) return;
      down = false;
      window.removeEventListener("keyup", up, { capture: true });
      window.removeEventListener("blur", up);
    };
    window.addEventListener("keyup", up, { capture: true });
    // A window that loses focus hears no keyup.
    window.addEventListener("blur", up);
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
