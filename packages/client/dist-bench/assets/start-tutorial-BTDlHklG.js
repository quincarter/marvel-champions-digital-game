const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/e2e-11-B1CJwtCW.js","assets/tutorial-config-Bic_Y3Z3.js","assets/src-Bd5ah3Vu.js","assets/setup-DwgtlrGq.js","assets/src-CjKF1qqL.js"])))=>i.map(i=>d[i]);
import { t as appSession } from "./session-DZB5jeGQ.js";
import { a as setGuideRunLevelOverride } from "./guide-store-BNm0s3vv.js";
import { t as TUTORIAL_LESSONS } from "./tutorial-lessons-DysqgprR.js";
import { r as TUTORIAL_SCRIPT } from "./tutorial-config-Bic_Y3Z3.js";
import { t as __vitePreload } from "./preload-helper-BhofnfyO.js";
// src/guide/tutorial-checkpoints.ts
/**
* Starting the tutorial partway through (guided mode G6c part 2, `docs/guided-mode.md` §4 G6c: "Any later lesson
* starts the same `TUTORIAL_CONFIG` game and replays `TUTORIAL_SCRIPT` up to that lesson's start point before
* handing over"). A pure mapping only — `guide/start-tutorial.ts` is what actually replays commands through the
* store; this module just says how many.
*
* **How the prefixes were picked** (cross-checked against `tutorial-config.test.ts`'s own dispatch trace; owner's
* lesson reorder 2026-09-29 swapped lessons 2 and 3 — paying for cards, as Peter Parker, now comes before the
* flip, not after; the same day's "Attack Rhino" addition inserted two more commands between the flip and end
* turn, shifting every checkpoint at or after `villain-phase` by 2):
* - `paying-for-cards` (lesson 2): 0 — nothing replayed. `startTutorialGame`'s existing "if a choice is pending,
*   resolve it empty" step answers the mulligan (`TUTORIAL_SCRIPT[0]`) on its own, same as starting from the top.
* - `hero-and-alter-ego` (lesson 3): 4 — mulligan, then lesson 2's three plays as Peter Parker
*   (`TUTORIAL_SCRIPT[0..3]`). Nothing is left pending after them, so lesson 3 opens exactly "ready to flip".
* - `villain-phase` (lesson 4): 8 — through ending the turn (`TUTORIAL_SCRIPT[0..7]`: mulligan, three plays,
*   flip, Black Cat attacks Rhino, Spider-Man attacks Rhino, end turn). That leaves the end-of-player-phase
*   discard choice pending (trivial: nothing to discard with this stacked hand) — the same "if a choice is
*   pending, resolve it empty" step in `startTutorialGame` answers it, which is what actually flips
*   `GameState.step.phase` to `"villain"` and rolls the villain's boost/attack setup forward to the next *real*
*   decision (Spider-Sense), left for the player to make live rather than scripted away.
* - `threat-and-thwarting` (lesson 5): `TUTORIAL_SCRIPT.length` (11) — the whole script, including the two real
*   round-1 decisions (decline Spider-Sense, defend with Black Cat) a player replaying from lesson 2 would have
*   already made. Declaring Black Cat as defender resolves Rhino's attack and rolls straight into round 2's
*   player phase, with nothing left pending.
*/
/**
* How many of `TUTORIAL_SCRIPT`'s commands, from index 0, `guide/start-tutorial.ts#startTutorialGame` replays so
* that `lessonId` is the lesson-model's own current lesson (or, where a trivial pending choice is still owed, one
* `resolveChoice([])` away from it) the moment replay hands back to the player. See this file's own header for how
* each number was picked, and `tutorial-checkpoints.test.ts` for the proof against a real session core.
*/
var TUTORIAL_CHECKPOINTS = {
	"paying-for-cards": 0,
	"hero-and-alter-ego": 4,
	"villain-phase": 8,
	"threat-and-thwarting": TUTORIAL_SCRIPT.length
};
/** `TUTORIAL_SCRIPT`'s prefix to replay for `lessonId` (`TUTORIAL_CHECKPOINTS`, above). */
function tutorialCheckpointFor(lessonId) {
	return TUTORIAL_CHECKPOINTS[lessonId];
}
/**
* Lesson ids to mark done, for this run only, when starting straight at `lessonId` — every lesson before it in
* `TUTORIAL_LESSONS`'s own order, `"how-to-win"` included: `scenes/board.ts` already marks that one done
* unconditionally, since "How to win" is its own pre-game screen (G6b) rather than a board step. A no-op empty
* list if `lessonId` isn't found (shouldn't happen — `TutorialLessonId` is drawn from the same list).
*/
function tutorialLessonsDoneBefore(lessonId) {
	const index = TUTORIAL_LESSONS.findIndex((lesson) => lesson.id === lessonId);
	return index < 0 ? [] : TUTORIAL_LESSONS.slice(0, index).map((lesson) => lesson.id);
}
// src/guide/start-tutorial.ts
/**
* Starts the tutorial game (guided mode G6b, `docs/guided-mode.md` §4): the one call site that loads
* `TUTORIAL_CONFIG` (`guide/tutorial-config.ts`), answers its mulligan choice as dealt, and marks
* `appSession().guidedRun` — so `BoardScene` mounts the guide controller (G5c) the moment it opens.
*
* Shared by `scenes/guide-chooser.ts` (before How to win existed, this was its own `#startLearnAsYouPlay`),
* `scenes/how-to-win.ts`'s "Start the fight", and `scenes/how-to-play.ts`'s hub (guided mode G6c). All three go
* through this one function so the tutorial game is always started the exact same way, whichever screen the
* player pressed the button on.
*
* **Forces Full guidance for this run only** (`docs/guided-mode.md` §4 G6c: "Modules always run at Full for that
* run only, the saved level is untouched"): sets `guide/guide-store.ts`'s run-level override before starting, so
* every guide surface — hints, opportunistic tips, the scripted lessons themselves — reads Full for this game
* without writing anything to `mc-guide`. Title's "New game"/"Continue" and Game over's "Run it back" clear the
* override alongside `appSession().guidedRun`, the same reset that already ends a still-running guided session.
*
* **Starting partway through (G6c part 2, `docs/guided-mode.md` §4 G6c).** `options.startAtLesson` replays
* `TUTORIAL_SCRIPT`'s prefix `guide/tutorial-checkpoints.ts#tutorialCheckpointFor` names for that lesson, through
* the normal `store.dispatch` path — the same commands a player would issue, so this stays replay-safe the same
* way a save's own log-replay is. The trailing "if a choice is still pending, resolve it empty" step then does
* double duty: with no `startAtLesson` it answers the mulligan (`TUTORIAL_SCRIPT[0]`), and with one it answers
* whatever trivial choice a checkpoint's own prefix leaves owed (lesson 4's: the end-of-player-phase discard,
* which is what actually flips the game into the villain phase — see `tutorial-checkpoints.ts`'s own header).
* The lessons before `startAtLesson` are recorded on `appSession().guidedRunAlreadyDone`, for this run only —
* nothing here writes the saved tutorial progress (`guide/guide-prefs.ts`). **Needs a one-line consumer change in
* `scenes/board.ts`**: `#syncGuide`'s `BoardGuideMount` construction hardcodes `alreadyDone: ["how-to-win"]`; it
* should read `alreadyDone: appSession().guidedRunAlreadyDone ?? ["how-to-win"]` instead, so a mid-tutorial start
* opens the guide on the right lesson rather than lesson 2.
*/
async function startTutorialGame(options = {}) {
	setGuideRunLevelOverride("full");
	const { store } = appSession();
	const { TUTORIAL_CONFIG, TUTORIAL_SCRIPT } = await __vitePreload(async () => {
		const { TUTORIAL_CONFIG, TUTORIAL_SCRIPT } = await import("./e2e-11-B1CJwtCW.js");
		return {
			TUTORIAL_CONFIG,
			TUTORIAL_SCRIPT
		};
	}, __vite__mapDeps([0,1,2,3,4]));
	await store.start({
		...TUTORIAL_CONFIG,
		guided: { kind: "tutorial" }
	});
	const prefix = options.startAtLesson ? tutorialCheckpointFor(options.startAtLesson) : 0;
	for (let i = 0; i < prefix; i++) {
		const command = TUTORIAL_SCRIPT[i];
		if (!command) break;
		if (!await store.dispatch(command)) break;
	}
	if (store.state.game?.pendingChoice) await store.resolveChoice([]);
	appSession().guidedRun = true;
	appSession().guidedRunKind = { kind: "tutorial" };
	appSession().guidedRunAlreadyDone = options.startAtLesson ? tutorialLessonsDoneBefore(options.startAtLesson) : void 0;
}
export { startTutorialGame as t };
