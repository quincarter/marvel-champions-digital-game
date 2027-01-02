import type { GuideControllerOptions } from "./guide-controller.js";
import { endTutorialRun, markLessonDone, markTutorialFinished } from "./guide-prefs.js";
import { guidePrefs, setGuidePrefs } from "./guide-store.js";

/** What the tutorial game `gameId` writes to the guide prefs as it is played: its mount passes these, a Try-it's doesn't. */
export const tutorialRecord = (
  gameId: string | null,
): Required<Pick<GuideControllerOptions, "onLessonDone" | "onComplete" | "onStop">> => ({
  onLessonDone: (id) => setGuidePrefs(markLessonDone(guidePrefs(), id, gameId)),
  onComplete: () => setGuidePrefs(markTutorialFinished(guidePrefs(), gameId)),
  onStop: () => setGuidePrefs(endTutorialRun(guidePrefs(), gameId)),
});
