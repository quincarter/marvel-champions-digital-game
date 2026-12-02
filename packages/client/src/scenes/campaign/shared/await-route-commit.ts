/**
 * A hand-over that is only done when the target screen is up. `requestScreenAsync` (`ui/transitions.ts`) answers true as soon as a
 * fade begins or a start is queued, which a transaction must not take for the target opening: the source can shut down during the
 * fade, a queued start can fail, another navigation can win. The router commits a route only when its scene actually started
 * (`router/app-router.ts`), so this waits for that commit of `sceneKey`: true when it came; false when the request was refused, a
 * different route committed first (superseded), or the start failed for good (`AppRouter.startFailed`: its chunk did not load,
 * its source ended before it, its scene threw). A slow chunk on a slow network is still a start in progress, so the wait goes
 * on; only a start that neither commits nor fails within `timeoutMs` is taken as lost.
 */
import { appRouter, type AppRouter } from "../../../router/app-router.js";

/** The backstop for a start that reports nothing either way; a failure that is reported ends the wait at once. */
export const COMMIT_TIMEOUT_MS = 60_000;

export async function requestAndAwaitCommit(
  request: () => boolean | Promise<boolean>,
  sceneKey: string,
  options: { readonly router?: AppRouter; readonly timeoutMs?: number } = {},
): Promise<boolean> {
  const router = options.router ?? appRouter();
  const timeoutMs = options.timeoutMs ?? COMMIT_TIMEOUT_MS;
  let finish: (opened: boolean) => void = () => undefined;
  const settled = new Promise<boolean>((resolve) => {
    finish = resolve;
  });
  // Subscribed before the request: a start that commits (or fails) synchronously is still heard.
  const off = router.onChange((change) => finish(change.route.scene === sceneKey));
  const offFailed = router.onStartFailed((key) => {
    if (key === sceneKey) finish(false);
  });
  const timer = setTimeout(() => finish(false), timeoutMs);
  try {
    const accepted = await request();
    if (!accepted) return false;
    return await settled;
  } finally {
    clearTimeout(timer);
    off();
    offFailed();
  }
}
