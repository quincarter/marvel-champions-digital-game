/**
 * Signing the roster as one transaction (`shared/transaction.ts`) that belongs to the visit that started it. Creating the run is a
 * step whose compensation archives it; the hand-over to the opener is the `proceed`. The scene captures the visit's scope
 * (`host.scope()`) when signing starts, so everything done to the screen is gated on that visit still being the open one.
 *
 * **One signing at a time, across visits.** Signings (and the clean-up they start with) run one after another through the
 * `SigningGate`, which lives as long as the scene object and so outlives any one visit: a visit that opens while another's
 * signing is still pending waits its turn, and finds the earlier one's orphan (if any) before it creates anything.
 *
 * - A write that fails: the screen is given back with the reason (`failed`).
 * - A hand-over that is refused: the compensation archives the run just made, so no run is left behind a screen that did not move. If
 *   that archive fails the run is an ORPHAN: its id joins the gate's set of unresolved ids, the screen says so, and no run is
 *   started until every orphan is archived (the next Sign tries that first and fails with the reason if it cannot).
 * - A visit that ended while the write was pending (`whenLeft: "compensate"`): nothing is shown or navigated, and the run is
 *   archived (or kept as an orphan if that fails), since nobody will land on it.
 */
import { runTransaction, step } from "../shared/transaction.js";

/** What outlives a visit while signing: the queue that makes signings one at a time, and every run a clean-up could not archive. */
export class SigningGate {
  readonly #orphans = new Set<string>();
  #queue: Promise<unknown> = Promise.resolve();

  /** The runs a failed clean-up left behind (all of them, not only the latest). */
  get orphans(): ReadonlySet<string> {
    return this.#orphans;
  }

  add(id: string): void {
    this.#orphans.add(id);
  }

  resolve(id: string): void {
    this.#orphans.delete(id);
  }

  /** Runs `operation` after every earlier one has finished (whether it worked or not). */
  serialize<T>(operation: () => Promise<T>): Promise<T> {
    const run = this.#queue.then(operation, operation);
    this.#queue = run.catch(() => undefined);
    return run;
  }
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

export function signRun<R extends { readonly id: string }>(deps: SigningDeps<R>, gate: SigningGate): Promise<void> {
  return gate.serialize(async () => {
    // Every run an earlier clean-up left behind is archived first: never another run beside an unresolved one.
    for (const id of [...gate.orphans]) {
      try {
        await deps.abandon(id);
        gate.resolve(id);
      } catch (error) {
        if (deps.alive()) deps.release(deps.messages.failed(error));
        return;
      }
    }
    // Waiting for its turn and cleaning up took time: a visit that ended meanwhile creates nothing.
    if (!deps.alive()) return;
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
          gate.add(run.id);
          if (deps.alive()) deps.release(deps.messages.orphaned);
        } else if (deps.alive()) deps.release(deps.messages.fallback);
        return;
      case "cancelled":
        // The visit ended with the run written and no hand-over: the compensation archived it, or it is kept as an orphan.
        if (result.compensationErrors.length > 0 && run) gate.add(run.id);
        return;
    }
  });
}
