/**
 * The Log tab/panel's tutorial gate (guided mode G8 part 2, `docs/guided-mode.md` §3 decision 11, §3.11): "The Log
 * tab and the Log chip unlock after "Threat & thwarting". They stay visible, dashed, with that lesson's number as the
 * reason." Only a guided tutorial run is ever gated — a normal game, or a guided run whose guidance has already stopped (§3.10
 * "Stop tutorial"), always reads unlocked.
 */
import { t } from "../i18n/translate.js";
import type { LessonListEntry } from "./lesson-model.js";

export interface LogGate {
  readonly locked: boolean;
  /** Non-null exactly when `locked` is true — the reason to show beside the dashed control. */
  readonly reason: string | null;
}

export function logGateFor(guidedRunActive: boolean, lessons: readonly LessonListEntry[]): LogGate {
  if (!guidedRunActive || lessons.length === 0) return { locked: false, reason: null };
  const { lesson, done } = logLessonOf(lessons);
  return done ? { locked: false, reason: null } : { locked: true, reason: t("lesson.numbered", { n: lesson }) };
}

/** The number of the lesson that unlocks the Log, and whether it is done. The last one, in a run without it. */
export function logLessonOf(lessons: readonly LessonListEntry[]): { readonly lesson: number; readonly done: boolean } {
  const at = lessons.findIndex((entry) => entry.lesson.id === "threat-and-thwarting");
  const index = at < 0 ? lessons.length - 1 : at;
  return { lesson: index + 1, done: lessons[index]?.status === "done" };
}
