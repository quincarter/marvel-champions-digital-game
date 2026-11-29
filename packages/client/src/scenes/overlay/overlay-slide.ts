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
import type { OverlayClose } from "./overlay-close.js";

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
  readonly #closer: OverlayClose;

  constructor(
    scene: Phaser.Scene,
    region: DomRegion,
    element: HTMLElement,
    closer: OverlayClose,
    onMotion?: () => void,
  ) {
    this.#scene = scene;
    this.#closer = closer;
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

  /**
   * Plays the exit and then stops the scene, through the one close (`overlay-close.ts`): the scene's input goes off with
   * the call, and `after` (what the answer did) runs once the scene has shut down and let go of its input. Once only.
   * Immediate under reduced motion.
   */
  close(after?: () => void): void {
    if (this.#leaving) return;
    this.#leaving = true;
    const scene = this.#scene;
    const key = scene.sys.settings.key;
    LEAVING.add(key);
    // A press already down on the leaving panel must change nothing more while it goes.
    cancelPressesWithin(this.#element);
    scene.events.once("shutdown", () => LEAVING.delete(key));
    this.#closer.close(after, (done) => {
      if (appSession().settings.reducedMotion) {
        done();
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
        onComplete: done,
      });
    });
  }

  /**
   * Takes back an exit still playing (a notice arrived for a pop-up that was closing): the box comes back and the scene
   * takes input again. Returns the pending `after` for the caller to run, or null when it is not leaving.
   */
  cancelExit(): (() => void) | null {
    if (!this.#leaving) return null;
    // Input returns through the lease only: a modal opened over this one meanwhile still holds the scene.
    const pending = this.#closer.cancel();
    if (pending === null) return null;
    this.#leaving = false;
    LEAVING.delete(this.#scene.sys.settings.key);
    this.#scene.tweens.killTweensOf(this.#m);
    this.#m.y = 0;
    this.#m.alpha = 1;
    return pending;
  }
}
