/**
 * Starting the tutorial partway through (guided mode G6c part 2, `docs/guided-mode.md` §4 G6c: "Any later lesson
 * starts the same `TUTORIAL_CONFIG` game and replays `TUTORIAL_SCRIPT` up to that lesson's start point before
 * handing over"). A pure mapping only — `guide/start-tutorial.ts` is what actually replays commands through the
 * store; this module just says how many.
 *
 * Each prefix stops right where its lesson starts, with no real decision left unanswered (`tutorial-checkpoints.test.ts`
 * replays them all). Two stop on a question with one harmless answer, which `startTutorialGame`'s own "if a choice is
 * pending, resolve it empty" step gives: the opening mulligan (0), and round 1's end-of-turn discard (the villain phase
 * lesson), which leaves Spider-Sense to the player.
 */
import { TUTORIAL_LESSONS } from "./tutorial-lessons.js";

/** Lesson ids reachable from `scenes/how-to-play.ts`'s hub, rows 2 and up — every `TUTORIAL_LESSONS` id except
 * `"how-to-win"`, which is its own pre-game screen (G6b) and never a board checkpoint. */
export type TutorialLessonId = Exclude<(typeof TUTORIAL_LESSONS)[number]["id"], "how-to-win">;

/**
 * How many of `TUTORIAL_SCRIPT`'s commands, from index 0, `guide/start-tutorial.ts#startTutorialGame` replays so
 * that `lessonId` is the lesson-model's own current lesson (or, where a trivial pending choice is still owed, one
 * `resolveChoice([])` away from it) the moment replay hands back to the player. See this file's own header for how
 * each number was picked, and `tutorial-checkpoints.test.ts` for the proof against a real session core.
 */
export const TUTORIAL_CHECKPOINTS: Readonly<Record<TutorialLessonId, number>> = {
  "the-table": 0,
  // The same point: "The table" only points at things.
  "paying-for-cards": 0,
  "hero-and-alter-ego": 4,
  "end-your-turn": 7,
  "villain-phase": 8,
  // Round 2, his first villain phase over.
  "threat-and-thwarting": 11,
  events: 12,
  "acting-on-his-turn": 14,
  // Round 3, Hydra Bomber in play.
  "minions-and-allies": 20,
  "back-to-peter": 25,
};

/** `TUTORIAL_SCRIPT`'s prefix to replay for `lessonId` (`TUTORIAL_CHECKPOINTS`, above). */
export function tutorialCheckpointFor(lessonId: TutorialLessonId): number {
  // `noUncheckedIndexedAccess` widens the lookup to `number | undefined` even though `TutorialLessonId` is exactly
  // `TUTORIAL_CHECKPOINTS`'s key type — every key is present by construction, above.
  return TUTORIAL_CHECKPOINTS[lessonId] as number;
}

/**
 * Lesson ids to mark done, for this run only, when starting straight at `lessonId` — every lesson before it in
 * `TUTORIAL_LESSONS`'s own order, `"how-to-win"` included: `scenes/board.ts` already marks that one done
 * unconditionally, since "How to win" is its own pre-game screen (G6b) rather than a board step. A no-op empty
 * list if `lessonId` isn't found (shouldn't happen — `TutorialLessonId` is drawn from the same list).
 */
export function tutorialLessonsDoneBefore(lessonId: TutorialLessonId): readonly string[] {
  const index = TUTORIAL_LESSONS.findIndex((lesson) => lesson.id === lessonId);
  return index < 0 ? [] : TUTORIAL_LESSONS.slice(0, index).map((lesson) => lesson.id);
}
