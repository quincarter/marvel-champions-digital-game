/**
 * Start over as one operation that belongs to the visit that started it: the run is archived, then the hand-over to a new roster is
 * asked for. The scene captures `alive` (the visit's signal and generation) when it starts, so an archive that finishes after the
 * player left and reopened the Saga touches nothing in the new visit.
 *
 * The page stays held (and its run controls off) until the shelf has been read again and agrees the run is gone: a refused hand-over
 * archives the run for good, so the shelf is reconciled (`reconcile`) before the controls come back, and a failed reconcile leaves the
 * page on its Try again state rather than the old active run's buttons.
 */
import { runTransaction } from "../shared/transaction.js";

export interface ArchiveDeps {
  readonly abandon: () => Promise<void>;
  /** Asks for the new roster (the host's refusable navigate). */
  readonly navigate: () => Promise<boolean>;
  /** This visit is still the open one (captured at the start). */
  readonly alive: () => boolean;
  /** Reads the shelf again and gives the page back once it agrees; only called for the visit that started the archive. */
  readonly reconcile: () => Promise<void>;
  /** The archive itself failed: nothing changed; give the page back with the line. Only for the visit that started it. */
  readonly failed: () => void;
}

export async function archiveRun(deps: ArchiveDeps): Promise<void> {
  const result = await runTransaction<void>({
    apply: deps.abandon,
    proceed: () => (deps.alive() ? deps.navigate() : Promise.resolve(false)),
    // A hand-over that is refused cannot un-archive: the shelf is read again before anything can be pressed.
    rollback: () => deps.reconcile(),
    alive: deps.alive,
  });
  if (result.status === "failed" && deps.alive()) deps.failed();
  // `refused` with a failing rollback: the reconcile itself puts the page on its Try again state.
}
