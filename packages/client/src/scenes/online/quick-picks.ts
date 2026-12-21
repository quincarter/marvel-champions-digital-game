/** Quick match's picks as plain data (#1599): changing one, and saying them in words. */
import { TABLE_PLAN_DIFFICULTIES, type TablePlanDifficulty } from "@mc/sync-worker/room-protocol";
import { currentScenarios } from "../../content/pool.js";
import { t } from "../../i18n/translate.js";
import { QUICK_KINDS, type QuickKind, type QuickPicks } from "./quick-match.js";

/** One pick changed (a value that is not one of its choices is "any"). */
export function pickOf(picks: QuickPicks, pick: "scenario" | "difficulty" | "kind", value: string | null): QuickPicks {
  if (pick === "scenario") return { ...picks, scenario: value };
  if (pick === "difficulty")
    return { ...picks, difficulty: TABLE_PLAN_DIFFICULTIES.find((d): d is TablePlanDifficulty => d === value) ?? null };
  return { ...picks, kind: QUICK_KINDS.find((k): k is QuickKind => k === value) ?? null };
}

/** The picks in words ("Rhino, Expert, Standard mode"), for the offer to host. */
export function picksSentence(picks: QuickPicks): string {
  const scenario = picks.scenario
    ? (currentScenarios().find((s) => (s.id as string) === picks.scenario)?.name ?? picks.scenario)
    : t("online.quickAnyScenario");
  const difficulty = picks.difficulty ? t(`room.table.difficulty.${picks.difficulty}`) : t("online.quickAnyDifficulty");
  const kind = picks.kind ? t(`online.quickKind.${picks.kind}`) : t("online.quickAnyMode");
  return `${scenario} · ${difficulty} · ${kind}`;
}
