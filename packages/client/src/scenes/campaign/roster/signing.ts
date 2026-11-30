/**
 * Signing the roster as one transaction (`shared/transaction.ts`) that belongs to the visit that started it. Creating the run is a
 * step whose compensation archives it; the hand-over to the opener is the `proceed`. The scene captures the visit's scope
 * (`host.scope()`) when signing starts, so everything done to the screen is gated on that visit still being the open one: a deferred
 * start that finishes after the player left and reopened the Roster never navigates, releases or shows anything in the new visit.
 *
 * - A write that fails: the screen is given back with the reason (`failed`).
 * - A hand-over that is refused: the compensation archives the run just made, so no run is left behind a screen that did not move. If
 *   that archive fails the run is an ORPHAN: its id is kept in `orphan` (which outlives the visit), the screen says so, and no second
 *   run is started until the orphan is archived (the next Sign tries that first and fails with the reason if it cannot).
 * - A visit that ended while the write was pending (`whenLeft: "compensate"`): nothing is shown or navigated, and the run is
 *   archived (or kept as the orphan if that fails), since nobody will land on it.
 */
import { runTransaction, step } from "../shared/transaction.js";

/** The run a failed clean-up left behind; shared across visits (the store outlives a scene's visit). */
export interface Orphan {
  id: string | null;
}

export interface SigningDeps<R extends { readonly id: string }> {
  readonly start: () => Promise<R>;
  readonly abandon: (id: string) => Promise<void>;
  /** Asks for the opener (the visit scope's refusable navigate). */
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
  // A run a failed clean-up left behind is archived first: never a second run beside it.
  if (orphan.id !== null) {
    try {
      await deps.abandon(orphan.id);
      orphan.id = null;
    } catch (error) {
      if (deps.alive()) deps.release(deps.messages.failed(error));
      return;
    }
  }
  let created: R | null = null;
  const result = await runTransaction({
    steps: [
      step<R>({
        name: "create-run",
        apply: async () => {
          created = await deps.start();
          return created;
        },
        compensate: (record) => deps.abandon(record.id),
      }),
    ],
    proceed: () => (created ? deps.navigate(created) : Promise.resolve(false)),
    visit: deps.alive,
    whenLeft: "compensate",
  });
  const run = created as R | null;
  switch (result.status) {
    case "committed":
    case "skipped":
      return;
    case "failed":
      if (deps.alive()) deps.release(deps.messages.failed(result.error));
      return;
    case "refused":
      if (result.compensationErrors.length > 0 && run) {
        orphan.id = run.id;
        if (deps.alive()) deps.release(deps.messages.orphaned);
      } else if (deps.alive()) deps.release(deps.messages.fallback);
      return;
    case "cancelled":
      // The visit ended with the run written and no hand-over: the compensation archived it, or it is kept as the orphan.
      if (result.compensationErrors.length > 0 && run) orphan.id = run.id;
      return;
  }
}
