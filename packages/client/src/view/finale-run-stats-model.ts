/**
 * The Finale's run panel (#1525): what the whole run took and what it earned, from what the game already stores. The
 * run's history gives the issues won and lost and the rewards its steps granted, its games' saves the time at the
 * table (`SaveMeta.playedMs`), and the progress worker what the run added to the player's progress (`RunProgress`,
 * `progression/run-progress.ts`). Plain data for `mc-finale-run`; nothing here is recorded.
 */
import type { CampaignRecord } from "../engine/campaign-storage.js";
import type { CardLanguage } from "../art/card-language.js";
import { t, tPlural } from "../i18n/translate.js";
import { achievementTextIn } from "../progression/achievements-es.js";
import type { RunProgress } from "../progression/run-progress.js";

export interface FinaleRunFact {
  readonly label: string;
  readonly value: string;
}

export interface FinaleRunAchievement {
  readonly key: string;
  readonly name: string;
  readonly description: string;
  /** "+10" for an earned one; "2/3" for one in progress. */
  readonly value: string;
  /** How far along, 0 to 1: 1 for an earned one. */
  readonly fraction: number;
}

export interface FinaleRunModel {
  readonly title: string;
  readonly facts: readonly FinaleRunFact[];
  /** Champion points the run added ("+60"), or null for an adjusted run or while progress is unknown. */
  readonly points: { readonly label: string; readonly value: string } | null;
  readonly earned: { readonly label: string; readonly items: readonly FinaleRunAchievement[] } | null;
  readonly nearest: { readonly label: string; readonly items: readonly FinaleRunAchievement[] } | null;
  /** A line in place of the achievements: why there are none (an adjusted run, or nothing earned or moved). */
  readonly note: string | null;
}

/** What the panel reads of the run's games: their ids and time played. */
export interface FinaleRunSave {
  readonly id: string;
  readonly playedMs?: number;
}

export interface FinaleRunInput {
  readonly record: Pick<CampaignRecord, "createdAt" | "history" | "adjusted">;
  readonly saves: readonly FinaleRunSave[];
  /** Null while it is being measured, or when measuring failed: the panel shows the run's own facts only. */
  readonly progress: RunProgress | null;
  /** Card ids that cost Market units (`PlayerCardCommon.unitCost`): their grants are Market buys. */
  readonly marketCards: ReadonlySet<string>;
  readonly lang: CardLanguage;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** A span as the panel words it: minutes under an hour, hours and minutes under a day's worth, else hours or days. */
export function spanWords(ms: number, lang: CardLanguage): string {
  const minutes = Math.max(1, Math.round(ms / MINUTE));
  if (minutes < 60) return t("finale.run.minutes", { minutes }, lang);
  const hours = Math.floor(minutes / 60);
  if (hours < 10) {
    const rest = minutes % 60;
    return rest === 0
      ? t("finale.run.hours", { hours }, lang)
      : t("finale.run.hoursMinutes", { hours, minutes: rest }, lang);
  }
  if (ms < 2 * DAY) return t("finale.run.hours", { hours: Math.round(ms / HOUR) }, lang);
  return tPlural("finale.run.days", Math.round(ms / DAY), undefined, lang);
}

export function finaleRunModelOf(input: FinaleRunInput): FinaleRunModel {
  const { record, lang } = input;
  const facts: FinaleRunFact[] = [];
  const history = record.history;
  const last = history.at(-1);
  if (last && last.at > record.createdAt) {
    facts.push({
      label: t("finale.run.timeToBeat", undefined, lang),
      value: spanWords(last.at - record.createdAt, lang),
    });
  }
  const games = new Set(history.flatMap((entry) => (entry.gameId ? [entry.gameId] : [])));
  const timed = input.saves.filter((save) => games.has(save.id) && save.playedMs !== undefined && save.playedMs > 0);
  if (timed.length > 0) {
    const played = timed.reduce((sum, save) => sum + save.playedMs!, 0);
    facts.push({ label: t("finale.run.atTable", undefined, lang), value: spanWords(played, lang) });
  }
  const won = history.filter((entry) => entry.outcome === "won").length;
  const lost = history.filter((entry) => entry.outcome === "lost").length;
  facts.push({ label: t("finale.run.won", undefined, lang), value: String(won) });
  facts.push({ label: t("finale.run.lost", undefined, lang), value: String(lost) });
  // Every card a step granted: a Market buy where the card costs units, a reward otherwise (MC16 p. 5).
  let market = 0;
  let rewards = 0;
  for (const entry of history) {
    for (const step of entry.steps) {
      for (const grant of step.grants) {
        if (input.marketCards.has(grant.cardId as string)) market++;
        else rewards++;
      }
    }
  }
  if (rewards > 0) facts.push({ label: t("finale.run.rewards", undefined, lang), value: String(rewards) });
  if (market > 0) facts.push({ label: t("finale.run.market", undefined, lang), value: String(market) });

  const base = { title: t("finale.run.title", undefined, lang), facts };
  if (record.adjusted) {
    return { ...base, points: null, earned: null, nearest: null, note: t("finale.run.adjusted", undefined, lang) };
  }
  const progress = input.progress;
  if (!progress) return { ...base, points: null, earned: null, nearest: null, note: null };
  const named = (one: RunProgress["earned"][number] | RunProgress["nearest"][number]) =>
    achievementTextIn(one.pack ? { ...one, pack: one.pack } : one, lang);
  const earned = progress.earned.map((one) => ({
    key: one.id,
    ...named(one),
    value: `+${one.points}`,
    fraction: 1,
  }));
  const nearest = progress.nearest.map((one) => ({
    key: one.id,
    ...named(one),
    value: `${one.current}/${one.target}`,
    fraction: one.target > 0 ? one.current / one.target : 0,
  }));
  return {
    ...base,
    points:
      progress.points > 0 ? { label: t("finale.run.points", undefined, lang), value: `+${progress.points}` } : null,
    earned: earned.length > 0 ? { label: t("finale.run.earned", undefined, lang), items: earned } : null,
    nearest: nearest.length > 0 ? { label: t("finale.run.nearest", undefined, lang), items: nearest } : null,
    note: earned.length === 0 && nearest.length === 0 ? t("finale.run.none", undefined, lang) : null,
  };
}
