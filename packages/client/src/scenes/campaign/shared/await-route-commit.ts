/**
 * A hand-over that is only done when the target screen is up. `requestScreenAsync` (`ui/transitions.ts`) answers true as soon as a
 * fade begins or a start is queued, which a transaction must not take for the target opening: the source can shut down during the
 * fade, a queued start can fail, another navigation can win. The router commits a route only when its scene actually started
 * (`router/app-router.ts`), so this waits for that commit of `sceneKey`: true when it came, false when the request was refused, a
 * different route committed first (superseded), or nothing came within `timeoutMs` (a start that failed for good emits nothing).
 */
import { appRouter, type AppRouter } from "../../../router/app-router.js";

/** Long enough for a lazy chunk and the fade; a start that has not committed by then is taken as failed. */
export const COMMIT_TIMEOUT_MS = 15_000;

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
  // Subscribed before the request: a start that commits synchronously (no fade) is still heard.
  const off = router.onChange((change) => finish(change.route.scene === sceneKey));
  const timer = setTimeout(() => finish(false), timeoutMs);
  try {
    const accepted = await request();
    if (!accepted) return false;
    return await settled;
  } finally {
    clearTimeout(timer);
    off();
  }
}
