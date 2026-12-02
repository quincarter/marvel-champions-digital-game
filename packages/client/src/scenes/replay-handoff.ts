/**
 * The hand-off lease of an opened replay (`introReplay`, `replay-entry.ts`). Once the router accepts the change to the
 * versus screen the caller no longer owns the `ReplayHost`, but the versus scene has not adopted it yet: the source can
 * shut down first, or the deferred start can fail (the scene loader drops it, `startFailed`). The lease holds the host in
 * between and closes it on any end that is not the scene adopting it: the start of that scene failing, another route
 * committing, or a newer lease replacing it. The scene's `create` calls `adoptReplayHost`, which ends the lease.
 */
import { appRouter } from "../router/app-router.js";
import type { ReplayHost } from "../replay/replay-host.js";
import { SCENES } from "./keys.js";

interface Lease {
  readonly host: ReplayHost;
  readonly release: () => void;
}

let current: Lease | null = null;
/** Hosts a lease closed: a scene that starts later with one gets nothing. */
const closed = new WeakSet<ReplayHost>();

function drop(lease: Lease, dispose: boolean): void {
  if (current === lease) current = null;
  lease.release();
  if (!dispose) return;
  closed.add(lease.host);
  lease.host.dispose();
}

/** Holds `host` until the versus scene adopts it. Replaces (and closes) an older lease that was never adopted. */
export function leaseReplayHost(host: ReplayHost): void {
  if (current) drop(current, true);
  const router = appRouter();
  const offChange = router.onChange((change) => {
    if (change.route.scene !== SCENES.replayVersus) drop(lease, true);
  });
  const offFailed = router.onStartFailed((key) => {
    if (key === SCENES.replayVersus) drop(lease, true);
  });
  const lease: Lease = {
    host,
    release: () => {
      offChange();
      offFailed();
    },
  };
  current = lease;
}

/**
 * The versus scene's claim on the host it was started with: the host when it is still open (the lease, if any, ends),
 * null when a lease already closed it. A host that was never leased (a shared link's) is returned as it is.
 */
export function adoptReplayHost(host: ReplayHost | undefined): ReplayHost | null {
  if (!host || closed.has(host)) return null;
  if (current?.host === host) drop(current, false);
  return host;
}
