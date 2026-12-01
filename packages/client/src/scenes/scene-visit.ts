/**
 * The visit of a screen scene whose screen is a routed Lit page: the scene draws nothing and only marks "this screen is up"
 * for the scene-keyed machinery (`goToScreen`'s fade and `scene.start`, the overlays' `from`, the platform Back, the e2e
 * scene list), and its page reads the scene and the data it was started with from here. The page mounts as the route
 * commits, which can be just before the scene's `create`, so it waits (`when`); a page that goes first stops waiting.
 *
 * Phaser reuses a scene: each `create` opens a new visit and its shutdown closes it, so nothing of one visit reaches the next.
 */
import type Phaser from "phaser";

export interface SceneVisit<D> {
  readonly scene: Phaser.Scene;
  readonly data: D;
}

export class SceneVisitSlot<D> {
  #visit: SceneVisit<D> | null = null;
  readonly #waiting: ((visit: SceneVisit<D>) => void)[] = [];

  /** The visit while the scene is up (after `create`), or null. */
  get current(): SceneVisit<D> | null {
    return this.#visit;
  }

  /** Resolves with the visit once the scene has created it; `signal` (the page's visit) stops the wait when the page goes. */
  when(signal?: AbortSignal): Promise<SceneVisit<D>> {
    if (this.#visit) return Promise.resolve(this.#visit);
    return new Promise((resolve) => {
      if (signal?.aborted) return;
      this.#waiting.push(resolve);
      signal?.addEventListener("abort", () => {
        const at = this.#waiting.indexOf(resolve);
        if (at >= 0) this.#waiting.splice(at, 1);
      });
    });
  }

  /** Called from the scene's `create`: opens the visit, and closes it when the scene shuts down. */
  open(scene: Phaser.Scene, data: D): void {
    const visit: SceneVisit<D> = { scene, data };
    this.#visit = visit;
    for (const resolve of this.#waiting.splice(0)) resolve(visit);
    scene.events.once("shutdown", () => {
      if (this.#visit === visit) this.#visit = null;
    });
  }
}
