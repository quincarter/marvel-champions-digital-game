/**
 * The one close of every pop-up, sliding or not: once only, with the scene's pointer and keyboard off from that instant
 * (as a lease, `silenced-input.ts`: the closing pop-up is one more reason its scene takes no input, never a writer of the
 * flags), then the scene's stop, then the shutdown, then the release of that lease, and only then `after`. Phaser queues a
 * scene stop until the scene manager next updates, so for that frame the scene is still active: a second close, a press or
 * a route callback in it must find the pop-up already closing, and `after` (what the answer did: it may open another
 * overlay, or start the game) must run when nothing of this pop-up still holds the opener's input.
 *
 * A sliding pop-up supplies only its animation (`animate`): it calls `done` when the exit has played (at once under reduced
 * motion), and `cancel` takes the exit back. A scene stopped from outside mid-exit still runs `after`, once, at its
 * shutdown.
 */
import { lockInput, releaseInput, type InputScene, type SilencedInput } from "./silenced-input.js";

/** The slice of a scene this reads and writes. */
export interface ClosableScene extends InputScene {
  readonly events: { once(event: string, listener: () => void): unknown };
  readonly scene: { stop(): unknown };
}

const SHUTDOWN = "shutdown";

export class OverlayClose {
  readonly #scene: ClosableScene;
  #closing = false;
  /** Which close is current: a listener or an animation of an earlier, cancelled one does nothing. */
  #turn = 0;
  #after: (() => void) | null = null;
  #lease: SilencedInput | null = null;

  constructor(scene: ClosableScene) {
    this.#scene = scene;
  }

  /** True from the first `close`: the pop-up takes no answer. */
  get closing(): boolean {
    return this.#closing;
  }

  /** The scene is open again (it was created anew): a close counts once more. */
  reset(): void {
    this.#closing = false;
    this.#turn += 1;
    this.#after = null;
    this.#lease = null;
  }

  /**
   * Disarms the scene and stops it (after `animate`, when given); `after` runs once, after the shutdown and the release of
   * this pop-up's own lease. Returns false for a close already under way.
   */
  close(after?: () => void, animate?: (done: () => void) => void): boolean {
    if (this.#closing) return false;
    this.#closing = true;
    const turn = ++this.#turn;
    this.#after = after ?? null;
    const scene = this.#scene;
    this.#lease = lockInput(scene);
    if (!scene.sys.isActive()) {
      this.#finish(turn);
      return true;
    }
    scene.events.once(SHUTDOWN, () => {
      if (turn === this.#turn && this.#closing) this.#finish(turn);
    });
    const stop = (): void => {
      if (turn === this.#turn && this.#closing) scene.scene.stop();
    };
    if (animate) animate(stop);
    else stop();
    return true;
  }

  /**
   * Takes back an exit still playing: this pop-up's lease goes, so input returns only if no other modal holds the scene,
   * and the pending `after` is handed back for the caller to run (null when it is not closing).
   */
  cancel(): (() => void) | null {
    if (!this.#closing) return null;
    const pending = this.#after ?? (() => {});
    this.#after = null;
    this.#closing = false;
    this.#turn += 1;
    const lease = this.#lease;
    this.#lease = null;
    if (lease) releaseInput([lease]);
    return pending;
  }

  #finish(turn: number): void {
    if (turn !== this.#turn) return;
    const after = this.#after;
    this.#after = null;
    const lease = this.#lease;
    this.#lease = null;
    // The scene is gone (or never ran): its own lease is let go before anything the answer does.
    if (lease) releaseInput([lease]);
    after?.();
  }
}
