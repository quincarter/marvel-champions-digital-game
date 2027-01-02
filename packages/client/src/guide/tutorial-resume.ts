/**
 * Resuming a half-finished guided run (guided mode §3.12, `docs/guided-mode.md`): Title's Continue on a save whose
 * `SaveMeta.guided` (`engine/game-storage.ts`, stamped by `guide/start-tutorial.ts`/`guide/start-aspect-tryit.ts`)
 * marks it a guided run asks whether to resume guidance or just open the save as a plain game. Pure decision logic
 * only — `scenes/title.ts` is what actually shows the prompt and dispatches `startTutorialGame`/
 * `startAspectTryItGame`.
 *
 * A tutorial save prompts by lesson: the first of `TUTORIAL_LESSONS` (excluding `"how-to-win"`, which is its own
 * pre-game screen, never a board checkpoint — same exclusion `TutorialLessonId` already makes) not yet done in that
 * very game (`TutorialProgress.run`), whatever the player did in an earlier one. A tutorial that is over (stopped or
 * finished), or a game older than the newest one, has nothing left to resume: the save opens plainly, no prompt.
 * An aspect "Try it" save always prompts (there is only the one lesson, so "resume" and "restart" are the same thing);
 * "Include this only if it's trivial" per the brief — it is, so it's included.
 */
import type { GuidePrefs } from "./guide-prefs.js";
import type { SaveMeta } from "../engine/game-storage.js";
import { t, type MessageKey } from "../i18n/translate.js";
import { TUTORIAL_LESSONS } from "./tutorial-lessons.js";
import type { TutorialLessonId } from "./tutorial-checkpoints.js";
import type { AspectTryItId } from "./aspect-tryit-config.js";
import { MECHANIC_TRYITS, type MechanicTryItId } from "./mechanic-tryits.js";

export type TutorialResumeDecision =
  /** Not a guided save, or every lesson is already accounted for — open it as a plain game, no prompt. */
  | { readonly kind: "plain" }
  | { readonly kind: "tutorial"; readonly lessonId: TutorialLessonId; readonly title: string }
  | { readonly kind: "aspect"; readonly aspect: AspectTryItId }
  /** A hero-mechanic "Try it" save: like an aspect one, a short single lesson, so resuming means restarting it. */
  | { readonly kind: "mechanic"; readonly mechanic: MechanicTryItId };

/** The first tutorial lesson (in `TUTORIAL_LESSONS` order, `"how-to-win"` excluded) not in `lessonsDone` — the
 * lesson a resumed tutorial should fast-forward to. Null once every lesson is done. */
export function firstUnfinishedTutorialLesson(lessonsDone: readonly string[]): TutorialLessonId | null {
  for (const lesson of TUTORIAL_LESSONS) {
    if (lesson.id === "how-to-win") continue;
    if (!lessonsDone.includes(lesson.id)) return lesson.id as TutorialLessonId;
  }
  return null;
}

/** What Title's Continue should do with `save`, given the player's current guide prefs (`guide/guide-store.ts`'s
 * `guidePrefs()`). See this file's own header for the rules. */
export function tutorialResumeDecisionFor(save: SaveMeta, prefs: GuidePrefs): TutorialResumeDecision {
  const guided = save.guided;
  if (!guided) return { kind: "plain" };
  if (guided.kind === "aspect") return { kind: "aspect", aspect: guided.aspect as AspectTryItId };
  if (guided.kind === "mechanic") {
    // A lesson retired since the save was written has nothing to restart: open the save as an ordinary game.
    return MECHANIC_TRYITS.some((l) => l.id === guided.mechanic)
      ? { kind: "mechanic", mechanic: guided.mechanic as MechanicTryItId }
      : { kind: "plain" };
  }
  const { run } = prefs.tutorial;
  if (!run || run.over || run.gameId !== save.id) return { kind: "plain" };
  const lessonId = firstUnfinishedTutorialLesson(run.lessonsDone);
  if (!lessonId) return { kind: "plain" };
  return { kind: "tutorial", lessonId, title: t(`howToPlay.lesson.${lessonId}` as MessageKey) };
}
