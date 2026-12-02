/**
 * Screen starts that were given up on. A start is identified by the hand-off object it carries (the same reference all the way
 * from `requestScreenAsync` through the scene loader's queue and Phaser's `Systems.start`, where the router hears it as
 * `RouteChange.data` / `startFailed`'s data). A caller whose deadline passed (`campaign/shared/await-route-commit.ts`) cancels its
 * hand-off here before it rolls back; every stage that could still begin the start (the preload's continuation, the fade's end,
 * the loader's deferred call, the manager's start) checks it and drops the start instead of opening a screen nobody waits for.
 * No imports: the stages that check it sit on both sides of the router.
 */
const cancelled = new WeakSet<object>();

/** Gives up on the start that carries `data`: it must not begin from here on. */
export function cancelStart(data: object): void {
  cancelled.add(data);
}

/** True when the start that carries `data` was given up on (`cancelStart`). */
export function isStartCancelled(data: unknown): boolean {
  return typeof data === "object" && data !== null && cancelled.has(data);
}
