/**
 * What the Cover's read of a run came to. A run id that was asked for and has no save is not a fresh campaign: the save was deleted
 * (or never was), so the page says so with Back and Try again, and never offers a fresh roster against a stale id. Only a Cover opened
 * with no run id is the fresh-volume page.
 */
import type { CampaignRecord } from "../../../engine/campaign-storage.js";

/**
 * `finished`: the run has a finished game that was recovered, and the hand-over to its results was refused: the page says so with Try
 * again (it re-asks only that hand-over) and never offers the mission that game already played.
 */
export type CoverLoadState = "ready" | "error" | "missing" | "finished";

export function coverLoadStateOf(
  runId: string | null,
  record: CampaignRecord | null,
  threw: boolean,
  finishedRefused = false,
): CoverLoadState {
  if (threw) return "error";
  if (finishedRefused) return "finished";
  if (runId !== null && record === null) return "missing";
  return "ready";
}
