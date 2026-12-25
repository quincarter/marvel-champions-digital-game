import type { ReactiveController, ReactiveControllerHost } from "lit";

/** Present on the host while its entrance plays. */
export const ENTERING_ATTRIBUTE = "entering";

/** Input that ends the entrance at once. Heard on the way down and never consumed, so it still does its own job. */
const INTERRUPTS = ["pointerdown", "keydown", "wheel", "click"] as const;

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

/** One of several entrances a page has, for a page whose phases each arrive on their own (the Aftermath's question, then its log). */
export interface EntranceScene {
  /** Its name: the value of `entering` while it plays, for the page's styles. */
  readonly name: string;
  /** How long this one runs, when not the controller's own length. */
  readonly durationMs?: number;
}

/**
 * Holds `entering` on a page for one entrance (#1680). `play` runs it once per element, or once per named scene of a page
 * with several (a later draw or model change never replays one; a new scene ends the one still playing); a press, key,
 * wheel or controller press ends it at once. With less motion asked for, by the system or by the app setting passed in, it
 * never starts. The page's styles do the moving (`entrance.styles.ts`).
 */
export class EntranceController implements ReactiveController {
  readonly #host: ReactiveControllerHost & HTMLElement;
  readonly #options: EntranceOptions;
  readonly #played = new Set<string>();
  /** Whether the key or pad press that ended the entrance is still down. */
  #pressDown: () => boolean = () => false;
  #timer: ReturnType<typeof setTimeout> | null = null;
  #frame: number | null = null;

  constructor(host: ReactiveControllerHost & HTMLElement, options: EntranceOptions) {
    this.#host = host;
    this.#options = options;
    host.addController(this);
  }

  /**
   * The entrance is playing, or the key or pad press that ended it is still down. For a page whose entrance covers its
   * controls: its screen holds the focus route while this is true, so that press does not also reach one of them unseen.
   */
  get holdsPress(): boolean {
    return this.#timer !== null || this.#pressDown();
  }

  play(reducedMotion: boolean, scene: EntranceScene = { name: "" }): void {
    if (this.#played.has(scene.name)) return;
    this.#played.add(scene.name);
    if (prefersLessMotion(reducedMotion)) return;
    this.#stop();
    this.#host.setAttribute(ENTERING_ATTRIBUTE, scene.name);
    for (const type of INTERRUPTS) window.addEventListener(type, this.#interrupt, { capture: true, passive: true });
    const held = __MC_TEST_HOOKS__ && (globalThis as { __mcHoldEntrances?: boolean }).__mcHoldEntrances === true;
    this.#timer = setTimeout(this.#finish, held ? FOREVER_MS : (scene.durationMs ?? this.#options.durationMs));
    // A controller sends no event: its presses are read each frame. One already down (the press that came here) is not.
    let before = padHeld();
    const read = (): void => {
      const now = padHeld();
      const pressed = [...now].filter((key) => !before.has(key));
      if (pressed.length > 0) {
        this.#pressDown = () => pressed.some((key) => padHeld().has(key));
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

  readonly #finish = (): void => {
    if (this.#stop()) this.#options.onDone?.();
  };

  /**
   * A pointer's click follows its own `pointerdown`, which ends the entrance itself. One heard without it belongs to the tap
   * that opened this page (a phone sends it after the page has changed); a click from a key or a reader has no `detail`.
   */
  readonly #interrupt = (event: Event): void => {
    if (event.type === "click" && (event as MouseEvent).detail > 0) return;
    if (event.type === "keydown") this.#holdKey((event as KeyboardEvent).code);
    this.#finish();
  };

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

  /** Ends the entrance; false when none was playing. */
  #stop(): boolean {
    if (this.#timer === null) return false;
    clearTimeout(this.#timer);
    this.#timer = null;
    if (this.#frame !== null) cancelAnimationFrame(this.#frame);
    this.#frame = null;
    for (const type of INTERRUPTS) window.removeEventListener(type, this.#interrupt, { capture: true });
    this.#host.removeAttribute(ENTERING_ATTRIBUTE);
    return true;
  }
}
