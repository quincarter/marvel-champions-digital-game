/**
 * A finished campaign game whose result never reached the log (issue #265): the player left Game over by "Back to
 * title" (or closed the app) instead of "Continue the campaign ▸", so Aftermath never folded it and the record still
 * holds the composed attempt. Without this, re-entering the campaign offered the same mission again.
 */
import type { CampaignRecord } from "../engine/campaign-storage.js";
import type { SaveMeta } from "../engine/game-storage.js";
import type { SessionConfig } from "../engine/host.js";

/**
 * The saved game the record's composed attempt was played as, when that game has ended and has not been folded:
 * the newest save of this box and node made since the record's last fold. Null when there is no attempt, when the
 * newest such save is still being played (Continue resumes that one), or when none has an outcome.
 *
 * "Since the last fold" is read off the log's own history (each entry's `at` is when a game was folded), never off
 * `record.updatedAt`, which screens visited after the game may bump. A save made before that point belongs to an
 * attempt that is already in the history.
 */
export function unfoldedGameOf(record: CampaignRecord, saves: readonly SaveMeta[]): SaveMeta | null {
  const newest = newestAttemptGameOf(record, saves);
  // A finished game only: a removed one ("abandoned", no outcome) is not a result to fold.
  if (!newest || newest.outcome === null || newest.status === "incompatible") return null;
  return newest;
}

/** What a finished, unfolded game of the run waits to record (`unfoldedGameOf`): "win", "loss", or null for nothing. */
export type UnfoldedResult = "win" | "loss";

/**
 * The result a run's finished, unfolded game still waits to record (issue #1568): the run's own lists and an online room's
 * lobby name it, so a won issue is never shown as the one to play next while its fold waits for the next way in.
 */
export function unfoldedResultOf(record: CampaignRecord, saves: readonly SaveMeta[]): UnfoldedResult | null {
  const game = unfoldedGameOf(record, saves);
  if (!game?.outcome) return null;
  return game.outcome.result === "win" ? "win" : "loss";
}

/**
 * The game the record's composed attempt is being played as, still unfinished: the same newest save `unfoldedGameOf`
 * reads, with no outcome yet. The Briefing resumes it on Open issue rather than dealing a fresh game, so leaving the
 * table (a refresh, Back to title) and coming back through the campaign picks up where the table was (the owner's
 * report, 2026-10-20).
 */
export function gameInProgressOf(record: CampaignRecord, saves: readonly SaveMeta[]): SaveMeta | null {
  // Only a game still marked active: one the player removed from the title's list is "abandoned" with no outcome, and
  // must not be picked back up by the Briefing (#276).
  return newestAttemptGameOf(record, saves, (save) => save.status === "active" && save.outcome === null);
}

/**
 * Every unfinished game still marked active that the record's composed attempt was played as, for retiring when the
 * run is started over or the attempt is dropped (several games can be in progress, #276, so a leftover would stay
 * in the title's list for a run that no longer exists).
 */
export function activeAttemptGamesOf(record: CampaignRecord, saves: readonly SaveMeta[]): readonly SaveMeta[] {
  return attemptGamesOf(record, saves).filter((save) => save.status === "active");
}

function newestAttemptGameOf(
  record: CampaignRecord,
  saves: readonly SaveMeta[],
  keep: (save: SaveMeta) => boolean = () => true,
): SaveMeta | null {
  return attemptGamesOf(record, saves).find(keep) ?? null;
}

/**
 * Whether a game was dealt for the record's composed attempt: the same box, the same issue and the same run (issue
 * #451). Aftermath folds only such a game; any other one still on the table (an earlier game of the issue being
 * retried, say) would otherwise be scored as this issue's result without the issue ever being played.
 */
export function isAttemptGame(record: CampaignRecord, config: SessionConfig | null | undefined): boolean {
  const attempt = record.attempt;
  const campaign = config?.campaign;
  if (!attempt || !campaign) return false;
  return (
    (campaign.campaignId as string) === (record.campaignId as string) &&
    campaign.nodeId === attempt.nodeId &&
    sameSeed(attempt, campaign.seed)
  );
}

/** Whether a campaign save was dealt from this attempt's own input; a save or attempt without a recorded seed matches. */
function sameRun(save: SaveMeta, attempt: NonNullable<CampaignRecord["attempt"]>): boolean {
  return sameSeed(attempt, save.config?.campaign?.seed);
}

function sameSeed(attempt: NonNullable<CampaignRecord["attempt"]>, theirs: number | undefined): boolean {
  const mine = attempt.input?.seed;
  return mine === undefined || theirs === undefined || mine === theirs;
}

function attemptGamesOf(record: CampaignRecord, saves: readonly SaveMeta[]): readonly SaveMeta[] {
  const attempt = record.attempt;
  if (!attempt) return [];
  const lastFold = record.history.reduce((latest, entry) => Math.max(latest, entry.at), record.createdAt);
  const folded = new Set(record.history.map((entry) => entry.gameId).filter((id): id is string => id !== null));
  return saves
    .filter(
      (save) =>
        save.campaignId === (record.campaignId as string) &&
        save.campaignNodeId === attempt.nodeId &&
        // The run's own game: two runs of one box can sit at the same issue, and their games must not mix. The game's
        // seed comes from the run's log (`CampaignGameInput.seed`), so it tells the runs apart.
        sameRun(save, attempt) &&
        save.createdAt >= lastFold &&
        !folded.has(save.id),
    )
    .sort((a, b) => b.createdAt - a.createdAt);
}

/**
 * Whether a saved game is a campaign game with a result that no campaign log holds: finished (it has an outcome) and
 * dealt for a campaign, yet absent from `foldedGameIds` (every `history[].gameId` of the campaign's record). Deleting
 * it would lose that result (`unfoldedGameOf` finds it only by the save itself), so "Remove from history" keeps it.
 */
export function isUnfoldedCampaignGame(save: SaveMeta, foldedGameIds: ReadonlySet<string>): boolean {
  return (
    save.campaignId !== null && save.campaignId !== undefined && save.outcome !== null && !foldedGameIds.has(save.id)
  );
}

/** The game ids every history of the given records holds. */
export function foldedGameIdsOf(records: readonly CampaignRecord[]): Set<string> {
  const ids = new Set<string>();
  for (const record of records) for (const entry of record.history) if (entry.gameId !== null) ids.add(entry.gameId);
  return ids;
}

/**
 * The campaign games of `saves` whose result "Remove from history" cannot lose, for `isUnfoldedCampaignGame`: every
 * game a stored record's history holds, and every game of a box no stored record runs (no log to fold it into, so its
 * result is only history). `records` must be every stored record: a save names its box (`SaveMeta.campaignId`, the
 * box's campaign id), never its run's record id. Engine core and the Past games page both read it, so the page offers
 * exactly what the core deletes.
 */
export function settledGameIdsOf(records: readonly CampaignRecord[], saves: readonly SaveMeta[]): Set<string> {
  const ids = foldedGameIdsOf(records);
  const boxes = new Set(records.map((record) => record.campaignId as string));
  for (const save of saves) if (save.campaignId != null && !boxes.has(save.campaignId)) ids.add(save.id);
  return ids;
}
