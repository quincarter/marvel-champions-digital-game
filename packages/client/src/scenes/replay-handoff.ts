/**
 * The hand-off lease of an opened replay (`introReplay`, `replay-entry.ts`). From the moment the caller asks for the change
 * to the versus screen it no longer owns the `ReplayHost`, but the versus scene has not adopted it yet. The lease holds the
 * host in between, for that one request (its hand-off object, by reference), and closes it on every end that is not the
 * scene adopting it:
 *
 * - the change is refused (`cancel`);
 * - this request's own start fails for good (`startFailed` with its hand-off object), never another request's;
 * - another route, or another start of the versus screen, commits first;
 * - the source's visit ends and no start of this request follows in the same step (the fade was abandoned: nothing will
 *   ever start it);
 * - the scene has still not adopted it after `ADOPT_DEADLINE_MS` (a start that commits but whose `create` never runs).
 *
 * Leases are kept per request, never one at a time: a newer request taking a lease leaves an older accepted one alone (a
 * competing request is usually refused while the older fade runs, and must not close the replay that fade is opening). An
 * older lease ends only through its own events, such as the newer request's start committing.
 *
 * The scene's `create` calls `adoptReplayHost`, which ends the lease. A closed host is never adopted: the versus screen
 * then takes its no-replay path.
 */
import { appRouter } from "../router/app-router.js";
import type { ReplayHost } from "../replay/replay-host.js";
import { SCENES } from "./keys.js";

/** How long a lease waits for the versus scene to adopt its host before giving up on it. */
export const ADOPT_DEADLINE_MS = 30_000;

interface Lease {
  readonly host: ReplayHost;
  readonly handoff: object;
  done: boolean;
  readonly release: () => void;
}

/** One request's claim on the host until the scene adopts it. */
export interface ReplayLease {
  /** The change was refused: close the host now. */
  cancel(): void;
}

/** Every lease not yet adopted or closed, one per request. */
const leases = new Set<Lease>();
/** Hosts a lease closed: a scene that starts later with one gets nothing. */
const closed = new WeakSet<ReplayHost>();

function drop(lease: Lease, dispose: boolean): void {
  if (lease.done) return;
  lease.done = true;
  leases.delete(lease);
  lease.release();
  if (!dispose) return;
  closed.add(lease.host);
  lease.host.dispose();
}

/**
 * Holds `host` for the request whose hand-off object is `handoff` until the versus scene adopts it. Taken before the change
 * is asked for, so a start that commits or fails synchronously is heard. `sourceEnded` subscribes to the end of the source's
 * visit. Other requests' leases are left as they are.
 */
export function leaseReplayHost(
  host: ReplayHost,
  handoff: object,
  sourceEnded?: (fn: () => void) => void,
): ReplayLease {
  const router = appRouter();
  let started = false;
  const offChange = router.onChange((change) => {
    if (change.route.scene === SCENES.replayVersus && change.data === handoff) started = true;
    else drop(lease, true);
  });
  const offFailed = router.onStartFailed((key, data) => {
    if (key === SCENES.replayVersus && data === handoff) drop(lease, true);
  });
  const deadline = setTimeout(() => drop(lease, true), ADOPT_DEADLINE_MS);
  let ended: ReturnType<typeof setTimeout> | undefined;
  const lease: Lease = {
    host,
    handoff,
    done: false,
    release: () => {
      offChange();
      offFailed();
      clearTimeout(deadline);
      clearTimeout(ended);
    },
  };
  leases.add(lease);
  // A hand-over stops the source and starts the versus screen in the same queue step, so its commit comes before this
  // timer. A source that ended with no start of this request in that step was abandoned (stopped during the fade).
  sourceEnded?.(() => {
    if (!lease.done && !started) ended = setTimeout(() => started || drop(lease, true), 0);
  });
  return { cancel: () => drop(lease, true) };
}

/**
 * The versus scene's claim on the host it was started with: the host when it is still open (the lease, if any, ends),
 * null when a lease already closed it. A host that was never leased (a shared link's) is returned as it is.
 */
export function adoptReplayHost(host: ReplayHost | undefined): ReplayHost | null {
  if (!host || closed.has(host)) return null;
  for (const lease of [...leases]) if (lease.host === host) drop(lease, false);
  return host;
}
