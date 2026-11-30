import "./src-CjKF1qqL.js";
import "./src-Bd5ah3Vu.js";
import "./setup-B2CYFpGG.js";
import { o as applyOk } from "./harness-Ks1JSbhq.js";
import "./deadly-contraptions-D6uU7icy.js";
import "./setup-DBR9_Mxt.js";
// ../cards/src/testing/staging.ts
/** `driveEvents` answering every choice with `pick` instead of `firstLegal` (an optional response to accept, a card to choose). */
function driveEventsPicking(deps, state, pick, ...commands) {
	let current = state;
	const events = [];
	const settleOne = () => {
		while (current.pendingChoice && !current.outcome) {
			const choice = current.pendingChoice;
			const result = applyOk(current, {
				type: "resolveChoice",
				playerId: choice.playerId,
				choiceId: choice.choiceId,
				selectedOptionIds: pick(current)
			}, deps);
			current = result.state;
			events.push(...result.events);
		}
	};
	settleOne();
	for (const command of commands) {
		const result = applyOk(current, command, deps);
		current = result.state;
		events.push(...result.events);
		settleOne();
	}
	return {
		state: current,
		events
	};
}
// ../cards/src/wave9/testing.ts
var SPIDER_MAN = { starterDeckId: "core-spider-man-justice" };
var codeOf = (s, id) => s.instances[id].cardId;
export { codeOf as n, driveEventsPicking as r, SPIDER_MAN as t };
