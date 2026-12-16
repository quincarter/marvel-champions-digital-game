/**
 * What one campaign run added to the player's progress, for the Finale's run panel (#1525): the champion points it
 * earned, the achievements it earned and the unearned ones it moved closest to. Measured, not recorded: the progress
 * math (`progress-compute.ts`) runs once on everything and once on everything but the run (its record and its games),
 * and the difference is the run's. So an adjusted run, which earns nothing, shows nothing, and a game removed from
 * history still counts where its kept row says so.
 */
import { lifetimePointsOf, achievementStatuses, type AchievementStatus } from "./achievements.js";
import {
  historyOf,
  type ProgressCampaigns,
  type ProgressInputs,
  type ProgressReads,
  type ProgressSaves,
} from "./progress-compute.js";

/** The run to measure: its record's id and the save ids of its games (`CampaignHistoryEntry.gameId`). */
export interface RunRef {
  readonly id: string;
  readonly gameIds: readonly string[];
  /**
   * When the run was won (its last history entry's `at`). Progress is measured as it stood then, so reopening an old
   * run's Finale after later play still credits the run with what it earned, not with what is left once later games
   * have earned it too. Absent: measured as it stands now.
   */
  readonly finishedAt?: number | undefined;
}

/** An achievement as the panel names it: what `achievementTextIn` translates, in English. */
export interface RunAchievementText {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  /** Set for a pack's own achievement, which has no Spanish. */
  readonly pack?: true;
}

export interface RunAchievement extends RunAchievementText {
  readonly points: number;
}

export interface RunNearAchievement extends RunAchievementText {
  readonly current: number;
  readonly target: number;
}

export interface RunProgress {
  /** Lifetime champion points the run added: its firsts, its campaign win and the achievements it earned. */
  readonly points: number;
  /** Achievements the run earned, in definition order. */
  readonly earned: readonly RunAchievement[];
  /** Unearned achievements the run moved forward, the closest to done first (at most `NEAREST_LIMIT`). */
  readonly nearest: readonly RunNearAchievement[];
  /** Time played in the run's games (`SaveMeta.playedMs`), or null when none of them kept it. */
  readonly playedMs: number | null;
}

/** How many achievements in progress the panel lists. */
export const NEAREST_LIMIT = 3;

/** What is read of a save here: the progress types name only what the math reads, and every save is a `SaveMeta`. */
interface RunSave {
  readonly id?: string;
  readonly playedMs?: number;
  readonly roomPlay?: { readonly campaign?: { readonly runId?: string } };
  readonly updatedAt?: number;
}

/** What is read of a campaign record: its id and when its last issue was played. */
interface RunRecord {
  readonly id?: string;
  readonly createdAt?: number;
  readonly history?: readonly { readonly at: number }[];
}

/**
 * The reads as they stood when the run was won: the run's own record and games, and every other game or run that had
 * finished by then (a game by its last write, a run by its last issue). Later play is left out of both measures.
 */
export function readsAsOf(reads: ProgressReads, run: RunRef): ProgressReads {
  const at = run.finishedAt;
  if (at === undefined) return reads;
  const games = new Set(run.gameIds);
  const saves = reads.saves as readonly RunSave[];
  const campaigns = reads.campaigns as readonly RunRecord[];
  return {
    ...reads,
    saves: saves.filter(
      (save) => ofRun(save, run, games) || save.updatedAt === undefined || save.updatedAt <= at,
    ) as unknown as ProgressSaves,
    campaigns: campaigns.filter(
      (record) => record.id === run.id || (record.history?.at(-1)?.at ?? record.createdAt ?? 0) <= at,
    ) as unknown as ProgressCampaigns,
  };
}

/**
 * Is this save one of the run's games? By the history's save ids, or, for a guest's online copy (whose history names
 * the host's saves), by the run its room game was played for (`roomPlay.campaign.runId`, as `countsForRun` reads it).
 */
function ofRun(save: RunSave, run: RunRef, games: ReadonlySet<string>): boolean {
  return (save.id !== undefined && games.has(save.id)) || save.roomPlay?.campaign?.runId === run.id;
}

/** The reads without the run: its record and its games left out. */
export function readsWithoutRun(reads: ProgressReads, run: RunRef): ProgressReads {
  const games = new Set(run.gameIds);
  const saves = reads.saves as readonly RunSave[];
  const campaigns = reads.campaigns as readonly { readonly id?: string }[];
  return {
    ...reads,
    saves: saves.filter((save) => !ofRun(save, run, games)) as unknown as ProgressSaves,
    campaigns: campaigns.filter((campaign) => campaign.id !== run.id) as unknown as ProgressCampaigns,
  };
}

/** Time played in the run's games, or null when none of them kept it (games from before `playedMs`). */
export function runPlayedMsOf(reads: ProgressReads, run: RunRef): number | null {
  const games = new Set(run.gameIds);
  const timed = (reads.saves as readonly RunSave[]).filter(
    (save) => ofRun(save, run, games) && save.playedMs !== undefined && save.playedMs > 0,
  );
  return timed.length === 0 ? null : timed.reduce((sum, save) => sum + save.playedMs!, 0);
}

/** What the run added, from the full reads. */
export function runProgressOf(inputs: ProgressInputs, allReads: ProgressReads, run: RunRef): RunProgress {
  const reads = readsAsOf(allReads, run);
  const withRun = historyOf(inputs, reads);
  const without = historyOf(inputs, readsWithoutRun(reads, run));
  return {
    ...runProgressBetween(
      achievementStatuses(without),
      achievementStatuses(withRun),
      lifetimePointsOf(withRun) - lifetimePointsOf(without),
    ),
    playedMs: runPlayedMsOf(reads, run),
  };
}

/** The difference between the statuses without the run and with it. */
export function runProgressBetween(
  before: readonly AchievementStatus[],
  after: readonly AchievementStatus[],
  points: number,
): Omit<RunProgress, "playedMs"> {
  const was = new Map(before.map((status) => [status.def.id, status]));
  const earned: RunAchievement[] = [];
  const moved: (RunNearAchievement & { readonly left: number })[] = [];
  for (const status of after) {
    const prior = was.get(status.def.id);
    if (status.earned) {
      if (!prior?.earned) earned.push({ ...textOf(status), points: status.def.points });
      continue;
    }
    const now = status.progress;
    if (!now || now.target <= 0 || now.current <= (prior?.progress?.current ?? 0)) continue;
    moved.push({
      ...textOf(status),
      current: Math.min(now.current, now.target),
      target: now.target,
      left: 1 - Math.min(now.current, now.target) / now.target,
    });
  }
  // Closest to done first; a tie keeps definition order (the sort is stable).
  moved.sort((a, b) => a.left - b.left);
  return {
    points: Math.max(0, points),
    earned,
    nearest: moved.slice(0, NEAREST_LIMIT).map(({ left: _left, ...rest }) => rest),
  };
}

function textOf(status: AchievementStatus): RunAchievementText {
  const { id, name, description } = status.def;
  return status.def.pack === undefined ? { id, name, description } : { id, name, description, pack: true };
}
