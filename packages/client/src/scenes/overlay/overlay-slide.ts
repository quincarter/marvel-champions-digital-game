/**
 * A pop-up's way in and out (`ui/transitions.ts`'s `overlayEnterMs` / `overlayExitMs`): the box rises from the bottom edge
 * while the scrim fades in, and goes back down on the way out (`close`, which the scene calls instead of stopping at
 * once). Under reduced motion it just appears and goes. The slide and the fade are tweened on one small object that the
 * region follows each frame.
 */
import { cancelPressesWithin } from "@mc/ui";
import type Phaser from "phaser";
import { ringMotion } from "../../dom/dom-ring.js";
import type { DomRegion, Followed } from "../../dom/dom-region.js";
import { slideDistance } from "../../dom/popup-motion.js";
import { appSession } from "../../session.js";
import { motion } from "../../tokens.js";

/** The keys of pop-up scenes playing their exit. */
const LEAVING = new Set<string>();

export class OverlaySlide {
  readonly #scene: Phaser.Scene;
  readonly #element: HTMLElement;
  /** The box's slide (game px below its place) and the fade, tweened; the region reads them each frame. */
  readonly #m = { y: 0, alpha: 1 };
  readonly #onMotion: (() => void) | undefined;
  #travel = 1;
  #leaving = false;
  #after: (() => void) | null = null;

  constructor(scene: Phaser.Scene, region: DomRegion, element: HTMLElement, onMotion?: () => void) {
    this.#scene = scene;
    this.#element = element;
    this.#onMotion = onMotion;
    const m = this.#m;
    ringMotion.set(scene, m);
    const anchor: Followed = {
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
    region.follow(anchor);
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

  /** The screen's size changed: the box travels the new distance. */
  refit(): void {
    const { height } = this.#scene.scale.gameSize;
    this.#travel = slideDistance(height, height * 0.7);
  }

  #enter(): void {
    this.refit();
    if (appSession().settings.reducedMotion) return;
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
    cancelPressesWithin(this.#element);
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
