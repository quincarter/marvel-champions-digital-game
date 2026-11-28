/**
 * The close of a pop-up that does not slide (the sliding one is `overlay-slide.ts`): once only, with the scene's pointer
 * and keyboard off from that instant, and `after` run once the scene has shut down (after its input was given back and
 * its leases released), never before. Phaser queues a scene stop until the scene manager next updates, so for that frame
 * the scene is still active: a second close, a press or a route callback in it must find the pop-up already closing.
 */

/** The slice of a scene this reads and writes. */
export interface ClosableScene {
  readonly input: { enabled: boolean; readonly keyboard?: { enabled: boolean } | null };
  readonly events: { once(event: string, listener: () => void): unknown };
  readonly scene: { stop(): unknown };
  readonly sys: { isActive(): boolean };
}

const SHUTDOWN = "shutdown";

export class OverlayClose {
  readonly #scene: ClosableScene;
  #closing = false;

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
  }

  /** Disarms the scene and stops it; `after` runs once, after the shutdown. Returns false for a close already under way. */
  close(after?: () => void): boolean {
    if (this.#closing) return false;
    this.#closing = true;
    const scene = this.#scene;
    scene.input.enabled = false;
    if (scene.input.keyboard) scene.input.keyboard.enabled = false;
    if (!scene.sys.isActive()) {
      after?.();
      return true;
    }
    scene.events.once(SHUTDOWN, () => {
      // The scene may be created again (the same key): its input is back on for that run.
      scene.input.enabled = true;
      if (scene.input.keyboard) scene.input.keyboard.enabled = true;
      after?.();
    });
    scene.scene.stop();
    return true;
  }
}
