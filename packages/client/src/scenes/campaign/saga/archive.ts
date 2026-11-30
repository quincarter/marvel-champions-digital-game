/**
 * Start over as one transaction (`shared/transaction.ts`) that belongs to the visit that started it: archiving the run is a step, and
 * the hand-over to a new roster is the `proceed`. The scene captures the visit's scope (`host.scope()`) when it starts, so an archive
 * that finishes after the player left and reopened the Saga touches nothing in the new visit.
 *
 * An archive cannot be undone, so the step's compensation is the reconciliation: the shelf is read again (`reconcile`) and the page
 * stays held, with the run's buttons off, until it agrees the run is gone. A failed reconcile leaves the page on its Try again state
 * rather than the old active run's buttons. An archive that failed changed nothing: the page is given back with the line.
 */
import { runTransaction, step } from "../shared/transaction.js";

export interface ArchiveDeps {
  readonly abandon: () => Promise<void>;
  /** Asks for the new roster (the visit scope's refusable navigate). */
  readonly navigate: () => Promise<boolean>;
  /** This visit is still the open one (captured at the start). */
  readonly alive: () => boolean;
  /** Reads the shelf again and gives the page back once it agrees; only acts for the visit that started the archive. */
  readonly reconcile: () => Promise<void>;
  /** The archive itself failed: nothing changed; give the page back with the line. Only for the visit that started it. */
  readonly failed: () => void;
}

export async function archiveRun(deps: ArchiveDeps): Promise<void> {
  const result = await runTransaction({
    steps: [step<void>({ name: "archive-run", apply: deps.abandon, compensate: () => deps.reconcile() })],
    proceed: () => (deps.alive() ? deps.navigate() : Promise.resolve(false)),
    visit: deps.alive,
    whenLeft: "keep",
  });
  if (result.status === "failed" && deps.alive()) deps.failed();
}
