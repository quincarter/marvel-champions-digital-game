/**
 * Writing a finished campaign game into its run's log: the game is saved, then folded. Shared by the Aftermath
 * (`scenes/campaign/aftermath/flow.ts`) and the new tables, which fold a loss without leaving the table
 * (`scenes/campaign-lost.ts`).
 */
import type { CampaignRecord } from "../engine/campaign-storage.js";
import type { SessionStore } from "../store/session-store.js";
import type { CampaignService } from "./campaign-service.js";
import { unfoldedGameOf } from "./unfolded-game.js";

export interface SavedResult {
  readonly saved: Awaited<ReturnType<SessionStore["save"]>>;
  /** The finished game's save, which the log's entry names; null when it is not among the saves. */
  readonly gameId: string | null;
}

/** Saves the finished game on the table. `check` throws once the caller has gone, so nothing more is done for it. */
export async function saveResult(
  store: Pick<SessionStore, "save" | "listSaves">,
  record: CampaignRecord,
  check: () => void = () => {},
): Promise<SavedResult> {
  const saved = await store.save();
  check();
  // The finished game itself: `latestSave` names only an active game, never this one, which has its result.
  const gameId = unfoldedGameOf(record, await store.listSaves())?.id ?? null;
  check();
  return { saved, gameId };
}

/** Folds a loss, which asks no question: the record it returns is the result, committed once. */
export async function foldLoss(
  service: Pick<CampaignService, "fold">,
  record: CampaignRecord,
  result: SavedResult,
  adjusted: boolean,
): Promise<CampaignRecord> {
  const folded = await service.fold(record, result.saved, [], result.gameId, adjusted);
  // MC10 never asks a defeat question; another box that did would need its own screen, not a silent guess.
  if (folded.kind !== "done")
    throw new Error("This box's loss asks a question this screen doesn't know how to show yet.");
  return folded.record;
}
