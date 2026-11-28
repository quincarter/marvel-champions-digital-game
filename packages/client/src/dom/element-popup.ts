/**
 * A small pop-up scene's element (the End turn confirm, Unlock, Concede, the "only one option" notice) mounted as an
 * overlay region over the scene under it, with the way in and out every pop-up has (`ui/transitions.ts`'s
 * `overlayEnterMs` / `overlayExitMs`): the box rises from the bottom edge while the scrim fades in, and goes back down on
 * the way out (`close`, which the scene calls instead of stopping at once). Under reduced motion it just appears and goes.
 *
 * The scene keeps its press shield, its focus route and its answers; the element draws every part (`mc-dialog`, its
 * buttons) and says what was pressed through `mc-activate` (`onActivate`) and the scrim tap (`onDismiss`).
 */
import { cancelPressesWithin } from "@mc/ui";
import type Phaser from "phaser";
import { appSession } from "../session.js";
import { motion } from "../tokens.js";
import { ActivationGate } from "./activation-gate.js";
import { ringMotion } from "./dom-ring.js";
import { DomRegion, renderNow, type Followed } from "./dom-region.js";
import { mountElement } from "./element-region.js";
import { slideDistance } from "./popup-motion.js";

/** The keys of pop-up scenes playing their exit. */
const LEAVING = new Set<string>();

export interface ElementPopupOptions {
  /** A button was pressed (`mc-activate`'s key): at most one a frame, none once the scene closes. */
  readonly onActivate?: (key: string) => void;
  /** The scrim was tapped: the pop-up's back-out path. */
  readonly onDismiss?: () => void;
  /** Called each frame the box is moving (the way in or out), for a canvas picture that follows it. */
  readonly onMotion?: () => void;
}

export class ElementPopup<K extends keyof HTMLElementTagNameMap> {
  readonly element: HTMLElementTagNameMap[K];
  readonly region: DomRegion<HTMLElementTagNameMap[K]>;
  readonly #scene: Phaser.Scene;
  readonly #gate: ActivationGate;
  /** The box's slide (game px below its place) and the fade, tweened; the region reads them each frame. */
  readonly #m = { y: 0, alpha: 1 };
  readonly #anchor: Followed;
  #travel = 1;
  readonly #onMotion: (() => void) | undefined;
  #leaving = false;
  #after: (() => void) | null = null;

  constructor(scene: Phaser.Scene, tag: K, options: ElementPopupOptions = {}) {
    this.#scene = scene;
    this.#onMotion = options.onMotion;
    const { width, height } = scene.scale.gameSize;
    const mounted = mountElement(scene, tag, { x: 0, y: 0, width, height }, { overlay: true });
    this.element = mounted.element;
    this.region = mounted.region;
    const m = this.#m;
    ringMotion.set(scene, m);
    this.#anchor = {
      get x() {
        return 0;
      },
      get y() {
        return m.y;
      },
      get alpha() {
        return m.alpha;
      },
      active: true,
    };
    this.#gate = new ActivationGate(scene);
    this.element.addEventListener("mc-activate", (event) => {
      const { key } = (event as CustomEvent<{ key: string }>).detail;
      if (this.#leaving || !this.#gate.take()) return;
      options.onActivate?.(key);
    });
    // A pop-up that must be answered has no back-out path, so its dialog offers no grab handle.
    this.element.addEventListener("mc-dialog-grab", (event) => {
      if (!options.onDismiss) event.preventDefault();
    });
    this.element.addEventListener("mc-dialog-dismiss", () => {
      if (!this.#leaving && options.onDismiss) options.onDismiss();
    });
    scene.events.once("shutdown", () => {
      this.#gate.destroy();
    });
    this.region.follow(this.#anchor);
    this.#enter();
  }

  /** Whether the scene with this key is playing a pop-up's exit (it is still active, but takes no answer). */
  static isLeaving(key: string): boolean {
    return LEAVING.has(key);
  }

  /** The box's slide, game px below its place (0 at rest), and its fade: what a canvas picture shown through the panel follows. */
  get slide(): number {
    return this.#m.y;
  }

  get alpha(): number {
    return this.#m.alpha;
  }

  /** True from the moment `close` is called: the pop-up is leaving and takes no answer. */
  get leaving(): boolean {
    return this.#leaving;
  }

  /** Sizes the region to the screen and renders the element now, so its stops can be read this frame. */
  fit(): void {
    const { width, height } = this.#scene.scale.gameSize;
    this.region.setRect({ x: 0, y: 0, width, height });
    this.#travel = slideDistance(height, height * 0.7);
    renderNow(this.element);
  }

  #enter(): void {
    if (appSession().settings.reducedMotion) return;
    const { height } = this.#scene.scale.gameSize;
    this.#travel = slideDistance(height, height * 0.7);
    this.#m.y = this.#travel;
    this.#m.alpha = 0;
    this.#scene.tweens.add({
      targets: this.#m,
      y: 0,
      alpha: 1,
      duration: motion.overlayEnterMs,
      ease: "Quad.easeOut",
      onUpdate: () => this.#onMotion?.(),
    });
  }

  #setTakingInput(on: boolean): void {
    this.#scene.input.enabled = on;
    if (this.#scene.input.keyboard) this.#scene.input.keyboard.enabled = on;
  }

  /**
   * Plays the exit with the scene's input, keyboard and pad off, then stops the scene and calls `after` (what the answer
   * did). Once only. Immediate under reduced motion. If the scene is stopped from outside mid-exit, `after` still runs,
   * once, at that shutdown.
   */
  close(after?: () => void): void {
    if (this.#leaving) return;
    this.#leaving = true;
    this.#after = after ?? null;
    const scene = this.#scene;
    const key = scene.sys.settings.key;
    LEAVING.add(key);
    this.#setTakingInput(false);
    // A press already down on the leaving panel must change nothing more while it goes.
    cancelPressesWithin(this.element);
    scene.events.once("shutdown", () => {
      LEAVING.delete(key);
      scene.input.enabled = true;
      if (scene.input.keyboard) scene.input.keyboard.enabled = true;
      this.#finish(false);
    });
    if (appSession().settings.reducedMotion) {
      this.#finish(true);
      return;
    }
    scene.tweens.killTweensOf(this.#m);
    scene.tweens.add({
      targets: this.#m,
      y: this.#travel,
      alpha: 0,
      duration: motion.overlayExitMs,
      ease: "Quad.easeIn",
      onUpdate: () => this.#onMotion?.(),
      onComplete: () => this.#finish(true),
    });
  }

  #finish(stop: boolean): void {
    const after = this.#after;
    this.#after = null;
    if (stop && this.#leaving) this.#scene.scene.stop();
    after?.();
  }

  /**
   * Takes back an exit still playing (a notice arrived for a pop-up that was closing): the box comes back and the scene
   * takes input again. Returns the pending `after` for the caller to run, or null when it is not leaving.
   */
  cancelExit(): (() => void) | null {
    if (!this.#leaving) return null;
    const pending = this.#after ?? (() => {});
    this.#after = null;
    this.#leaving = false;
    LEAVING.delete(this.#scene.sys.settings.key);
    this.#setTakingInput(true);
    this.#scene.tweens.killTweensOf(this.#m);
    this.#m.y = 0;
    this.#m.alpha = 1;
    return pending;
  }
}
