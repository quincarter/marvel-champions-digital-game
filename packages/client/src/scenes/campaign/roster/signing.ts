/**
 * Signing the roster as one operation that belongs to the visit that started it. The run is written, then the hand-over to the opener is
 * asked for. Everything it does to the screen is gated on `alive`, which the scene captures when signing starts (the visit's signal and
 * its generation), so a deferred start that finishes after the player left and reopened the Roster never navigates, releases or
 * shows anything in the new visit.
 *
 * - A write that fails: the screen is given back with the reason (`failed`).
 * - A hand-over that is refused: the run just made is archived again so no run is left behind a screen that did not move. If that
 *   archive fails the run is an ORPHAN: its id is kept in `orphan` (which outlives the visit), the screen says so, and no second run
 *   is started until the orphan is archived (the next Sign tries that first, and fails with the reason if it cannot).
 * - A visit that ended while the write was pending: nothing is shown or navigated, and the run is archived (or kept as the orphan if
 *   that fails), since nobody will land on it.
 */
import { runTransaction } from "../shared/transaction.js";

/** The run a failed clean-up left behind; shared across visits (the store outlives a scene's visit). */
export interface Orphan {
  id: string | null;
}

export interface SigningDeps<R extends { readonly id: string }> {
  readonly start: () => Promise<R>;
  readonly abandon: (id: string) => Promise<void>;
  /** Asks for the opener (the host's refusable navigate). */
  readonly navigate: (record: R) => Promise<boolean>;
  /** This visit is still the open one (captured at the start). */
  readonly alive: () => boolean;
  /** Gives the screen back with a line; only called for the visit that started the signing. */
  readonly release: (message: string) => void;
  readonly messages: {
    readonly fallback: string;
    readonly orphaned: string;
    readonly failed: (error: unknown) => string;
  };
}

export async function signRun<R extends { readonly id: string }>(deps: SigningDeps<R>, orphan: Orphan): Promise<void> {
  const result = await runTransaction<R>({
    apply: async () => {
      // A run a failed clean-up left behind is archived first: never a second run beside it.
      if (orphan.id !== null) {
        await deps.abandon(orphan.id);
        orphan.id = null;
      }
      return deps.start();
    },
    proceed: (record) => (deps.alive() ? deps.navigate(record) : Promise.resolve(false)),
    rollback: (record) => deps.abandon(record.id),
    alive: deps.alive,
  });
  switch (result.status) {
    case "committed":
      return;
    case "failed":
      if (deps.alive()) deps.release(deps.messages.failed(result.error));
      return;
    case "refused":
      if (result.rollbackError !== undefined) {
        orphan.id = result.value.id;
        if (deps.alive()) deps.release(deps.messages.orphaned);
      } else if (deps.alive()) deps.release(deps.messages.fallback);
      return;
    case "cancelled":
      // The visit ended with the run written and no hand-over made: archive it, or keep it as the orphan.
      try {
        await deps.abandon(result.value.id);
      } catch {
        orphan.id = result.value.id;
      }
      return;
  }
}
