/**
 * A hand-over that is only done when the target screen is up. `requestScreenAsync` (`ui/transitions.ts`) answers true as soon as a
 * fade begins or a start is queued, which a transaction must not take for the target opening: the source can shut down during the
 * fade, a queued start can fail, another navigation can win. The router commits a route only when its scene actually started
 * (`router/app-router.ts`), but that commit comes from `Systems.start`, before the scene's `init` / `create` ran, so this waits for
 * the scene bridge's readiness ack for its data (`router/start-acks.ts`, published after `create` returned) instead; a throw in
 * `init` / `create` or a shutdown before it is the start's failure (`router.startFailed`) and ends the wait false. A scene that
 * only hosts a Lit page (the deck builder) leaves that ack to the page, sent once the editor itself is built (`pageReady`); a page
 * that throws while building it, or whose scene shuts down first, is the start's failure (`pageFailed`).
 *
 * **It waits for this request's own start, not for the scene key.** The caller hands the scene one fresh hand-off object (`data`)
 * and passes the same object here. Phaser keeps the reference through preload, fade, the scene loader's queue and `Systems.start`,
 * where the scene bridge reports it as `RouteChange.data` and as `startFailed`'s data. So only the commit of that object is true,
 * and only a failure of that object is false: another start of the same scene (a different deck or run) opens something else and
 * settles this one false, and a stale failure of an older start of the same key is not this request's.
 *
 * **The deadline belongs to the whole request**, preparation included: its timer starts with the call, and settling at any time
 * (including a request that never answers) is independent of `request()`. A request that ends false for any reason, the deadline
 * among them, is cancelled (`router/cancelled-starts.ts`) before this returns, so a preload that lands late, a fade or a queued
 * start does not open the editor of an attempt the caller is rolling back. A slow chunk on a slow network is still a start in
 * progress, so the wait goes on; only a start that neither commits nor fails within `timeoutMs` is taken as lost.
 */
import { appRouter, type AppRouter } from "../../../router/app-router.js";
import { abandonStart, cancelStart } from "../../../router/cancelled-starts.js";
import { onStartReady, onStartUnready } from "../../../router/start-acks.js";

/** The backstop for a start that reports nothing either way; a failure that is reported ends the wait at once. */
export const COMMIT_TIMEOUT_MS = 60_000;

export function requestAndAwaitCommit(
  request: () => boolean | Promise<boolean>,
  sceneKey: string,
  options: {
    /** The hand-off object `request` passes to the scene, by reference: one fresh object per call. */
    readonly data: object;
    readonly router?: AppRouter;
    readonly timeoutMs?: number;
  },
): Promise<boolean> {
  const { data } = options;
  const router = options.router ?? appRouter();
  const timeoutMs = options.timeoutMs ?? COMMIT_TIMEOUT_MS;
  return new Promise<boolean>((resolve, reject) => {
    let done = false;
    let off = (): void => undefined;
    let offFailed = (): void => undefined;
    let offReady = (): void => undefined;
    const timer = setTimeout(() => finish(false), timeoutMs);
    let backstop: ReturnType<typeof setTimeout> | undefined;
    let offUnready = (): void => undefined;
    // `own`: this start's own failure, which ends the wait even once the start is queued.
    const finish = (opened: boolean, own = false): void => {
      if (done) return;
      // Before the caller rolls back, nothing of this start may begin afterwards. A start already in Phaser's queue can no
      // longer be taken back (its source's stop is queued ahead of it), so the wait goes on for its own commit or failure,
      // which normally come on Phaser's next step. A destination that never becomes ready would hold the caller for good, so
      // one more deadline gives up on it: the start is abandoned before the wait ends false, so a destination that finishes
      // later leaves instead of initializing over the rolled-back state (`router/cancelled-starts.ts`, `isStartAbandoned`).
      if (!opened && !own && !cancelStart(data)) {
        backstop ??= setTimeout(() => {
          abandonStart(data);
          finish(false, true);
        }, timeoutMs);
        return;
      }
      done = true;
      clearTimeout(timer);
      clearTimeout(backstop);
      off();
      offFailed();
      offReady();
      offUnready();
      resolve(opened);
    };
    const abort = (error: unknown): void => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      clearTimeout(backstop);
      off();
      offFailed();
      offReady();
      offUnready();
      cancelStart(data);
      reject(error);
    };
    // Subscribed before the request: a start that commits (or fails) synchronously is still heard. The router's commit comes
    // from `Systems.start`, before the scene's `init` / `create` have run, so this start's own commit is not yet the screen
    // being usable: only the readiness ack of its data is (`router/start-acks.ts`); another route's commit still ends it false.
    off = router.onChange((change) => {
      if (change.data !== data) finish(false);
    });
    offReady = onStartReady((ready) => {
      if (ready === data) finish(true);
    });
    // A destination drawn by a page is ready only once the page has initialized; a page that fails is this start failing.
    offUnready = onStartUnready((failed) => {
      if (failed === data) finish(false, true);
    });
    offFailed = router.onStartFailed((key, failed) => {
      if (key === sceneKey && failed === data) finish(false, true);
    });
    try {
      Promise.resolve(request()).then((accepted) => {
        if (!accepted) finish(false);
      }, abort);
    } catch (error) {
      abort(error);
    }
  });
}
