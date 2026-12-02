/**
 * "A scene started, stopped, slept, woke, paused or resumed": the one signal the shell and the routed pages follow to keep what
 * depends on which scenes are up (the canvas, the overlay layer, a pop-up's lit button, the focus ring under a prompt) in step,
 * with no timer polling for it. `router/scene-bridge.ts` emits it from Phaser's own `Systems` lifecycle, so it fires when the
 * change really happens (a queued launch has not happened when it is asked for), and again a tick later, since a scene is still
 * creating at the moment it starts.
 */
type Listener = () => void;

const listeners = new Set<Listener>();

export function onSceneLifecycle(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Tells every listener, now and once more after the scene has finished creating. */
export function emitSceneLifecycle(): void {
  for (const listener of [...listeners]) listener();
  setTimeout(() => {
    for (const listener of [...listeners]) listener();
  }, 0);
}
