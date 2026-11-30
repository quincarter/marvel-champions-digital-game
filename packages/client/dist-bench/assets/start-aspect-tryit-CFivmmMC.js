import { t as appSession } from "./session-DZB5jeGQ.js";
import { cc as playerId } from "./setup-DwgtlrGq.js";
import { a as setGuideRunLevelOverride } from "./guide-store-BNm0s3vv.js";
import "./src-Bd5ah3Vu.js";
import { Rc as cardId } from "./src-CjKF1qqL.js";
playerId("p1");
/** One entry per aspect with a "Try it" game — `guide/aspect-lessons.ts` and `guide/start-aspect-tryit.ts` both key
* off this. */
var ASPECT_TRYIT_CONFIGS = {
	justice: {
		config: {
			scenarioId: "rhino",
			difficulty: "standard",
			modularSetIds: ["bomb_scare"],
			players: [{ starterDeckId: "core-spider-man-justice" }],
			seed: 4001,
			stack: { players: { 0: [
				cardId("01058"),
				cardId("01090"),
				cardId("01089"),
				cardId("01006"),
				cardId("01007"),
				cardId("01003")
			] } }
		},
		signatureCardId: cardId("01058")
	},
	aggression: {
		config: {
			scenarioId: "rhino",
			difficulty: "standard",
			modularSetIds: ["bomb_scare"],
			players: [{ starterDeckId: "core-she-hulk-aggression" }],
			seed: 4002,
			stack: { players: { 0: [
				cardId("01050"),
				cardId("01088"),
				cardId("01026"),
				cardId("01027"),
				cardId("01028"),
				cardId("01022")
			] } }
		},
		signatureCardId: cardId("01050")
	},
	leadership: {
		config: {
			scenarioId: "rhino",
			difficulty: "standard",
			modularSetIds: ["bomb_scare"],
			players: [{ starterDeckId: "core-captain-marvel-leadership" }],
			seed: 4003,
			stack: { players: { 0: [
				cardId("01067"),
				cardId("01089"),
				cardId("01015"),
				cardId("01016"),
				cardId("01017"),
				cardId("01018")
			] } }
		},
		signatureCardId: cardId("01067")
	},
	protection: {
		config: {
			scenarioId: "rhino",
			difficulty: "standard",
			modularSetIds: ["bomb_scare"],
			players: [{ starterDeckId: "core-black-panther-protection" }],
			seed: 4004,
			stack: { players: { 0: [
				cardId("01081"),
				cardId("01042"),
				cardId("01045"),
				cardId("01047"),
				cardId("01048"),
				cardId("01080")
			] } }
		},
		signatureCardId: cardId("01081")
	},
	pool: {
		config: {
			scenarioId: "rhino",
			difficulty: "standard",
			modularSetIds: ["bomb_scare"],
			players: [{ starterDeckId: "deadpool-pool" }],
			seed: 4301,
			stack: { players: { 0: [
				cardId("44013"),
				cardId("44004"),
				cardId("44003"),
				cardId("44006"),
				cardId("44021"),
				cardId("44005")
			] } }
		},
		signatureCardId: cardId("44013")
	}
};
// src/guide/start-aspect-tryit.ts
/**
* Starts an aspect's "Try it" game (guided mode G10d, `docs/guided-mode.md` §3.7, §4 G10d): the one call site
* `scenes/aspect-lesson.ts#onTryIt` uses, the same shape `guide/start-tutorial.ts#startTutorialGame` is for the
* five-lesson tutorial — loads `guide/aspect-tryit-config.ts`'s own `SessionConfig` for this aspect, answers its
* mulligan choice as dealt (keeping the stacked opening hand, same as the tutorial), and marks
* `appSession().guidedRun`/`guidedRunKind` so `BoardScene` mounts the guide controller against
* `guide/aspect-lessons.ts`'s own one-lesson run instead of the tutorial's five.
*
* **Forces Full guidance for this run only**, same as the tutorial (`guide/guide-store.ts#setGuideRunLevelOverride`)
* — an aspect "Try it" run is always launched from the aspect lesson page, never resumed at a guide level the
* player picked earlier.
*
* **Every setup choice past the mulligan, answered with its first option.** Unlike `TUTORIAL_CONFIG` (whose only
* pending choice after the mulligan is a nothing-to-discard one, so `resolveChoice([])` alone ever fires), Black
* Panther's own setup ability (`chooseCards`, "pick a starting upgrade") asks for exactly one — resolving with `[]`
* there would be an illegal `minSelections: 1` answer. None of the four heroes' own setup choices are anything
* `guide/aspect-lessons.ts` teaches, so picking whichever option the engine lists first is as good as any other
* (the game is still fully replay-safe: `ASPECT_TRYIT_CONFIGS`'s own seed pins the order every time).
*/
async function startAspectTryItGame(aspect) {
	setGuideRunLevelOverride("full");
	const { store } = appSession();
	const { config } = ASPECT_TRYIT_CONFIGS[aspect];
	await store.start({
		...config,
		guided: {
			kind: "aspect",
			aspect
		}
	});
	for (let pending = store.state.game?.pendingChoice; pending; pending = store.state.game?.pendingChoice) {
		const answer = pending.minSelections > 0 ? [pending.options[0].optionId] : [];
		if (!await store.resolveChoice(answer)) break;
	}
	appSession().guidedRun = true;
	appSession().guidedRunKind = {
		kind: "aspect",
		aspect
	};
	appSession().guidedRunAlreadyDone = void 0;
}
export { ASPECT_TRYIT_CONFIGS as n, startAspectTryItGame as t };
