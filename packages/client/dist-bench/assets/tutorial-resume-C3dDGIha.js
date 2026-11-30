import { t as TUTORIAL_LESSONS } from "./tutorial-lessons-DysqgprR.js";
import { s as MECHANIC_TRYITS } from "./new-in-box-model-sPZAM-62.js";
// src/guide/tutorial-resume.ts
/** The first tutorial lesson (in `TUTORIAL_LESSONS` order, `"how-to-win"` excluded) not in `lessonsDone` — the
* lesson a resumed tutorial should fast-forward to. Null once every lesson is done. */
function firstUnfinishedTutorialLesson(prefs) {
	for (const lesson of TUTORIAL_LESSONS) {
		if (lesson.id === "how-to-win") continue;
		if (!prefs.tutorial.lessonsDone.includes(lesson.id)) return lesson.id;
	}
	return null;
}
/** What Title's Continue should do with `save`, given the player's current guide prefs (`guide/guide-store.ts`'s
* `guidePrefs()`). See this file's own header for the rules. */
function tutorialResumeDecisionFor(save, prefs) {
	const guided = save.guided;
	if (!guided) return { kind: "plain" };
	if (guided.kind === "aspect") return {
		kind: "aspect",
		aspect: guided.aspect
	};
	if (guided.kind === "mechanic") return MECHANIC_TRYITS.some((l) => l.id === guided.mechanic) ? {
		kind: "mechanic",
		mechanic: guided.mechanic
	} : { kind: "plain" };
	if (prefs.tutorial.skipped || prefs.tutorial.finished) return { kind: "plain" };
	const lessonId = firstUnfinishedTutorialLesson(prefs);
	if (!lessonId) return { kind: "plain" };
	return {
		kind: "tutorial",
		lessonId,
		title: TUTORIAL_LESSONS.find((lesson) => lesson.id === lessonId)?.title ?? lessonId
	};
}
export { tutorialResumeDecisionFor as t };
