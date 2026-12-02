/**
 * Screen starts that were given up on. A start is identified by the hand-off object it carries (the same reference all the way
 * from `requestScreenAsync` through the scene loader's queue and Phaser's `Systems.start`, where the router hears it as
 * `RouteChange.data` / `startFailed`'s data). A caller whose deadline passed (`campaign/shared/await-route-commit.ts`) cancels its
 * hand-off here before it rolls back; every stage that could still begin the start (the preload's continuation, the fade's end,
 * the loader's deferred call, the manager's start) checks it and drops the start instead of opening a screen nobody waits for.
 * A stage that waits (the chunk preload) subscribes with `onStartCancelled` to stop waiting at once.
 * No imports: the stages that check it sit on both sides of the router.
 */
const cancelled = new WeakSet<object>();
/**
 * Starts already in Phaser's queue. `ScenePlugin.start` queues the source's stop and the target's start as two ops, so by the
 * time the start is queued the source is about to shut down: refusing the start then would leave no screen up. A queued start
 * is no longer cancellable; it commits or fails on Phaser's next step.
 */
const queued = new WeakSet<object>();
const watchers = new WeakMap<object, Set<() => void>>();

/** The start that carries `data` is in Phaser's queue now (the scene bridge's `queueOp`). */
export function markStartQueued(data: unknown): void {
  if (typeof data === "object" && data !== null) queued.add(data);
}

/**
 * Gives up on the start that carries `data`: it must not begin from here on. False when it is too late (the start is already
 * queued, so it will commit or fail on its own); the caller then waits for that outcome instead.
 */
export function cancelStart(data: object): boolean {
  if (queued.has(data)) return false;
  const first = !cancelled.has(data);
  cancelled.add(data);
  if (first) {
    const set = watchers.get(data);
    watchers.delete(data);
    for (const fn of [...(set ?? [])]) fn();
  }
  return true;
}

/**
 * Starts given up on after they could no longer be cancelled (already in Phaser's queue): the start may still run, but what it
 * opens must not become usable. The screen it opens checks `isStartAbandoned` before it initializes and leaves instead.
 */
const abandoned = new WeakSet<object>();

/** Gives up on the start that carries `data` for good, queued or not: it is cancelled if it still can be, and abandoned anyway. */
export function abandonStart(data: object): void {
  cancelStart(data);
  abandoned.add(data);
}

/** True when the start that carries `data` was abandoned (`abandonStart`): what it opens must leave rather than initialize. */
export function isStartAbandoned(data: unknown): boolean {
  return typeof data === "object" && data !== null && abandoned.has(data);
}

/** True when the start that carries `data` was given up on (`cancelStart`). */
export function isStartCancelled(data: unknown): boolean {
  return typeof data === "object" && data !== null && cancelled.has(data);
}

/** Calls `fn` once when the start that carries `data` is cancelled (not if it already was: check `isStartCancelled`); returns the unsubscribe. */
export function onStartCancelled(data: object, fn: () => void): () => void {
  let set = watchers.get(data);
  if (!set) watchers.set(data, (set = new Set()));
  set.add(fn);
  return () => void watchers.get(data)?.delete(fn);
}
