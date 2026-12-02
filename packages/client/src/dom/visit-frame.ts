/**
 * An animation frame a routed page's visit owns (`router/route-visit.ts` has timers, not frames): the callback runs on the
 * next frame only while the visit is up, and the frame is cancelled when the visit ends, so a frame asked for by a visit
 * that has gone never draws, reads or focuses anything of the next visit to the same (reused) page element.
 */
import type { RouteVisit } from "../router/route-visit.js";

/** Calls `fn` on the next animation frame while `visit` is alive; the returned function cancels it sooner. */
export function visitFrame(visit: Pick<RouteVisit, "alive" | "add">, fn: () => void): () => void {
  if (!visit.alive) return () => {};
  let remove = (): void => {};
  const handle = requestAnimationFrame(() => {
    remove();
    if (visit.alive) fn();
  });
  remove = visit.add(() => cancelAnimationFrame(handle));
  return () => {
    remove();
    cancelAnimationFrame(handle);
  };
}
