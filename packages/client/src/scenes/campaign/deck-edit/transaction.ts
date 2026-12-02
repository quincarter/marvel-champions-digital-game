/**
 * The editing path of Deck edit as one transaction (`shared/transaction.ts`), apart from the scene so its contract can be tested with a
 * real `CampaignService` and a stand-in for the visit's scope. A composed attempt freezes the log's own snapshot; editing a deck under it
 * would go stale the moment the Briefing recomposes, so the attempt is thrown away, and a save from before the freeze opt-in moved off
 * `localStorage` folds its seat's legacy key into the run: both in one write (`CampaignService.beginDeckEdit`), the transaction's one step.
 * Its compensation puts the run back as it was and re-writes the legacy keys the migration folded in (they are only cleared once the
 * hand-over is committed). The visit's scope is captured before the write: a visit that ended (Back, a reopened screen) never hands over,
 * because the scope's `navigate` answers false for a replaced visit, so the write is compensated.
 */
import type { CampaignService } from "../../../campaign/campaign-service.js";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import { runTransaction, step, type TransactionResult } from "../shared/transaction.js";

/** What the transaction needs of the host's visit scope (`VisitScope`). */
export interface DeckEditScope {
  readonly signal: AbortSignal;
  navigate(go: () => boolean | void | Promise<boolean | void>): Promise<boolean>;
}

export interface DeckEditPlan<T> {
  readonly service: CampaignService;
  readonly scope: DeckEditScope;
  /** The run as the screen read it, before any write. */
  readonly before: CampaignRecord;
  /** What the hand-over opens, from the run as edited; null when it cannot be built (nothing is opened and the write is compensated). */
  readonly targetOf: (current: CampaignRecord) => T | null;
  /** The hand-over to that target: what `CampaignScreenHost.navigate` is given. */
  readonly open: (target: T) => boolean | void | Promise<boolean | void>;
}

export async function runDeckEditTransaction<T>(
  plan: DeckEditPlan<T>,
): Promise<{ readonly result: TransactionResult; readonly current: CampaignRecord }> {
  const { service, scope, before } = plan;
  let current: CampaignRecord = before;
  const result = await runTransaction({
    steps: [
      step({
        name: "begin-deck-edit",
        apply: async () => {
          const begun = await service.beginDeckEdit(before);
          current = begun.record;
          return begun;
        },
        compensate: async (begun) => {
          // Nothing was written (no attempt to discard, no opt-in to migrate): there is nothing to restore, so no write, no revision bump,
          // no sync and no false rollback error.
          if (!begun.wrote) return;
          // A compare-and-set: if something wrote the run since this write (a later operation of another visit), that newer update is kept
          // and the failure to put the run back is reported, never silently reverted.
          const restored = await service.restoreIfUnchanged(before, current);
          if (!restored) throw new Error("the run was updated after the deck edit began, so it was not put back");
          service.restoreLegacyDeckFreezeOptIns(before, current);
        },
      }),
    ],
    proceed: async () => {
      const target = plan.targetOf(current);
      if (!target) return false;
      return scope.navigate(() => plan.open(target));
    },
    visit: () => !scope.signal.aborted,
    // A player who went Back while the write was pending gets the run exactly as it was, not a discarded attempt they never chose.
    whenLeft: "compensate",
  });
  // Only a committed hand-over clears the legacy keys (and a visit that ended after the write keeps what it wrote).
  if (result.status === "committed" || (result.status === "cancelled" && !result.compensated)) {
    service.clearMigratedLegacyDeckFreezeOptIns(current);
  }
  return { result, current };
}
