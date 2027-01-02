/**
 * Which of a run's lessons a short list shows: the tutorial has more lessons than the guide rail or the round debrief
 * has room for, so both show this many around the one that matters, and name its place ("Lesson 7 of 11") beside it.
 * How to play lists them all.
 */
export const LESSON_WINDOW = 5;

/** The first lesson to show of `count`, keeping `focus` in view with what comes next after it. */
export function lessonWindowStart(count: number, focus: number): number {
  return Math.max(0, Math.min(focus - 1, count - LESSON_WINDOW));
}
