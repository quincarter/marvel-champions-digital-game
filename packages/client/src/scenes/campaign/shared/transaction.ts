/**
 * The transactional operation boundary for a screen action that changes what is saved and then hands over to another screen
 * (a deck edit that discards the composed attempt, then opens the deck editor): the saved change must never outlive a hand-over
 * that did not happen, and the screen must never keep drawing a state the store no longer holds.
 *
 *   apply    makes the persisted change and returns what the store now holds (it is atomic: if it throws, nothing changed);
 *   proceed  runs the hand-over and answers whether it was accepted (`CampaignHost.navigate`);
 *   rollback puts the screen, and the store where it can, back in a consistent state from what `apply` returned.
 *
 * `committed`: applied and handed over. `refused`: applied, the hand-over was not accepted, `rollback` ran (its own failure is
 * reported in `rollbackError`). `failed`: `apply` threw, nothing changed. `cancelled`: the visit ended after `apply`, so nothing
 * more runs (the saved change stands; there is no screen left to restore).
 */
export type TransactionResult<T> =
  | { readonly status: "committed"; readonly value: T }
  | { readonly status: "refused"; readonly value: T; readonly rollbackError?: unknown }
  | { readonly status: "failed"; readonly error: unknown }
  | { readonly status: "cancelled"; readonly value: T };

export interface TransactionSteps<T> {
  readonly apply: () => Promise<T>;
  readonly proceed: (applied: T) => Promise<boolean>;
  readonly rollback: (applied: T) => void | Promise<void>;
  /** Whether the visit is still open (checked after `apply`). */
  readonly alive: () => boolean;
}

export async function runTransaction<T>(steps: TransactionSteps<T>): Promise<TransactionResult<T>> {
  let applied: T;
  try {
    applied = await steps.apply();
  } catch (error) {
    return { status: "failed", error };
  }
  if (!steps.alive()) return { status: "cancelled", value: applied };
  let accepted = false;
  try {
    accepted = await steps.proceed(applied);
  } catch {
    accepted = false;
  }
  if (accepted) return { status: "committed", value: applied };
  if (!steps.alive()) return { status: "cancelled", value: applied };
  try {
    await steps.rollback(applied);
  } catch (rollbackError) {
    return { status: "refused", value: applied, rollbackError };
  }
  return { status: "refused", value: applied };
}
