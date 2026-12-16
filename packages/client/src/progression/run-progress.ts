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
}

/** How many achievements in progress the panel lists. */
export const NEAREST_LIMIT = 3;

/** The reads without the run: its record and its games left out. */
export function readsWithoutRun(reads: ProgressReads, run: RunRef): ProgressReads {
  const games = new Set(run.gameIds);
  // The saves are `SaveMeta` rows (every one has its id), the runs `CampaignRecord`s; the progress types name only
  // what the math reads.
  const saves = reads.saves as readonly { readonly id?: string }[];
  const campaigns = reads.campaigns as readonly { readonly id?: string }[];
  return {
    ...reads,
    saves: saves.filter((save) => save.id === undefined || !games.has(save.id)) as unknown as ProgressSaves,
    campaigns: campaigns.filter((campaign) => campaign.id !== run.id) as unknown as ProgressCampaigns,
  };
}

/** What the run added, from the full reads. */
export function runProgressOf(inputs: ProgressInputs, reads: ProgressReads, run: RunRef): RunProgress {
  const withRun = historyOf(inputs, reads);
  const without = historyOf(inputs, readsWithoutRun(reads, run));
  return runProgressBetween(
    achievementStatuses(without),
    achievementStatuses(withRun),
    lifetimePointsOf(withRun) - lifetimePointsOf(without),
  );
}

/** The difference between the statuses without the run and with it. */
export function runProgressBetween(
  before: readonly AchievementStatus[],
  after: readonly AchievementStatus[],
  points: number,
): RunProgress {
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
