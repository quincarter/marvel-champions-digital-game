/**
 * The transactional boundary for a screen action that changes what is saved and then hands over to another screen (a deck edit
 * that discards the composed attempt, then opens the deck editor). The saved change must never outlive a hand-over that did not
 * happen, and the screen must never keep drawing a state the store no longer holds.
 *
 * **The contract**
 *
 * - **Storage is not assumed atomic.** The persisted work is a sequence of `steps`, each `apply` with its own `compensate`. A
 *   step that throws leaves nothing of its own to undo (it must not half-write; if it can, split it into steps), and the steps
 *   already applied are compensated in REVERSE order. A compensation that throws is recorded and the rest still run, so a partial
 *   failure is reported (`compensationErrors`), never swallowed.
 * - **Preflight comes first.** `preflight` runs before any step; `false` means nothing is written (`skipped`): a stale record, a
 *   second press, a precondition gone. A preflight that throws or rejects is a `failed` outcome with `failedStep: "preflight"`.
 *   It is advisory: it can go stale before the first write, so each step's `apply` must enforce its own precondition at the
 *   storage boundary (a conditional write that throws when the record changed) and a throw there is an ordinary step failure.
 * - **Persisted work is independent of the UI's lifetime.** Once the first step starts the sequence runs to its end (or fails and
 *   compensates) whether or not the visit is still open. `visit` is only the guard for the UI half: whether to run `proceed` at all.
 * - **A visit that ended after the writes** keeps them (`whenLeft: "keep"`, default; the change stands and there is no screen to
 *   restore) or compensates them (`"compensate"`), as the caller says.
 * - **`proceed` is the hand-over**: it answers whether it was accepted (`CampaignScreenHost.navigate`). Refused, or it throws: every
 *   applied step is compensated in reverse (`refused`).
 *
 * Statuses: `committed` (written and handed over), `skipped`, `refused`, `failed` (a step threw; earlier steps were
 * compensated), `cancelled` (the visit ended after the writes; `compensated` says which way `whenLeft` went).
 */
export interface TransactionStep<S> {
  readonly name: string;
  /** Makes one persisted change and returns what it needs to be undone. It must not leave a half-written change behind. */
  readonly apply: () => Promise<S>;
  /** Undoes this step's change (and puts the screen's state back) from what `apply` returned. */
  readonly compensate: (applied: S) => void | Promise<void>;
}

export interface CompensationError {
  readonly step: string;
  readonly error: unknown;
}

export type TransactionResult =
  | { readonly status: "committed" }
  | { readonly status: "skipped" }
  | { readonly status: "refused"; readonly compensationErrors: readonly CompensationError[] }
  | {
      readonly status: "failed";
      readonly error: unknown;
      readonly failedStep: string;
      readonly compensationErrors: readonly CompensationError[];
    }
  | {
      readonly status: "cancelled";
      readonly compensated: boolean;
      readonly compensationErrors: readonly CompensationError[];
    };

export interface TransactionPlan {
  /** Whether the change may be made at all, checked before any step; false: nothing is written. */
  readonly preflight?: () => boolean | Promise<boolean>;
  readonly steps: readonly TransactionStep<never>[];
  /** The hand-over: whether it was accepted. */
  readonly proceed: () => Promise<boolean>;
  /** Whether the visit (the UI) is still open; guards `proceed`, never the writes. */
  readonly visit?: () => boolean;
  readonly whenLeft?: "keep" | "compensate";
}

/** A step with its outcome, as the runner keeps it to compensate in reverse. */
interface Applied {
  readonly step: TransactionStep<never>;
  readonly value: unknown;
}

async function compensateAll(applied: readonly Applied[]): Promise<readonly CompensationError[]> {
  const errors: CompensationError[] = [];
  for (const { step, value } of [...applied].reverse()) {
    try {
      await step.compensate(value as never);
    } catch (error) {
      errors.push({ step: step.name, error });
    }
  }
  return errors;
}

/** Builds a typed step (so `apply`'s result and `compensate`'s argument agree) for a plan. */
export function step<S>(definition: TransactionStep<S>): TransactionStep<never> {
  return definition as unknown as TransactionStep<never>;
}

export async function runTransaction(plan: TransactionPlan): Promise<TransactionResult> {
  if (plan.preflight) {
    let allowed: boolean;
    try {
      allowed = await plan.preflight();
    } catch (error) {
      // A preflight that throws or rejects is a failed outcome, never an unhandled rejection: nothing was written.
      return { status: "failed", error, failedStep: "preflight", compensationErrors: [] };
    }
    if (!allowed) return { status: "skipped" };
  }
  const applied: Applied[] = [];
  for (const one of plan.steps) {
    try {
      applied.push({ step: one, value: await one.apply() });
    } catch (error) {
      return { status: "failed", error, failedStep: one.name, compensationErrors: await compensateAll(applied) };
    }
  }
  if (plan.visit && !plan.visit()) {
    if (plan.whenLeft === "compensate") {
      return { status: "cancelled", compensated: true, compensationErrors: await compensateAll(applied) };
    }
    return { status: "cancelled", compensated: false, compensationErrors: [] };
  }
  let accepted = false;
  try {
    accepted = await plan.proceed();
  } catch {
    accepted = false;
  }
  if (accepted) return { status: "committed" };
  // The visit may have ended while the hand-over ran; the writes still must not outlive a hand-over that did not happen.
  return { status: "refused", compensationErrors: await compensateAll(applied) };
}
