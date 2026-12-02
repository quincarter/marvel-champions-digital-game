/**
 * Readiness of a started screen. The router commits a route when `Systems.start` runs (`scene-bridge.ts`), which is before Phaser's
 * scene manager has run the scene's `init` / `create`: a screen that throws there, or whose asynchronous preload then fails, was
 * "committed" but never became usable. A transaction that hands a screen its data (a campaign deck edit) waits for this instead:
 * the bridge publishes the hand-off object here once the scene's `create` has returned (Phaser's CREATE event), and reports
 * a throw or a shutdown before that through `router.startFailed(key, data)`, correlated by the same object. No imports: both the
 * bridge and the waiters use it.
 */
type Listener = (data: object) => void;

const listeners = new Set<Listener>();

/** The scene that was started with `data` finished its `create`: it is usable. */
export function noteStartReady(data: object): void {
  for (const fn of [...listeners]) fn(data);
}

/** Hears every start that became ready; returns the unsubscribe. */
export function onStartReady(fn: Listener): () => void {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}
