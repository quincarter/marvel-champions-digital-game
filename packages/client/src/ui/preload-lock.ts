/**
 * The lock a screen holds while the next screen's chunk loads (`requestScreen` / `requestScreenAsync` in `transitions.ts`): a
 * second request from the same source is refused meanwhile. Each request holds the lock under its own token, so a request that
 * ends (loaded, failed, the screen left, or its hand-off cancelled by a caller whose deadline passed) releases only its own lock
 * and its own shutdown listener, never a newer request's.
 */
import type Phaser from "phaser";
import { isStartCancelled, onStartCancelled } from "../router/cancelled-starts.js";

const locks = new WeakMap<Phaser.Scene, object>();

/** True while a request from `scene` waits on a chunk. */
export function isPreloading(scene: Phaser.Scene): boolean {
  return locks.has(scene);
}

/** How a guarded preload ended: `loaded` / `failed` by the load itself, `left` when the screen shut down, `cancelled` by the caller. */
export type PreloadEnd = "loaded" | "failed" | "left" | "cancelled";

/** Runs `load` under `scene`'s lock, racing it against the screen's shutdown and the cancellation of `data`. */
export function guardedPreload(scene: Phaser.Scene, data: object, load: () => Promise<unknown>): Promise<PreloadEnd> {
  const token = {};
  locks.set(scene, token);
  return new Promise<PreloadEnd>((resolve) => {
    let offCancel = (): void => undefined;
    const end = (how: PreloadEnd): void => {
      if (locks.get(scene) === token) locks.delete(scene);
      scene.events.off("shutdown", onShutdown);
      offCancel();
      resolve(how);
    };
    const onShutdown = (): void => end("left");
    scene.events.once("shutdown", onShutdown);
    if (isStartCancelled(data)) return end("cancelled");
    offCancel = onStartCancelled(data, () => end("cancelled"));
    load().then(
      () => end("loaded"),
      () => end("failed"),
    );
  });
}
