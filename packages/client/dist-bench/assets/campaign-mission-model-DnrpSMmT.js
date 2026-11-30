import { f as AOA_OVERSEERS, l as AOA_DEFEATED, p as AOA_PROTECT_THE_PROFESSOR, u as AOA_MISSIONS } from "./src-DScCXzM6.js";
// src/view/campaign-mission-model.ts
/**
* Missions and Overseers (Age of Apocalypse, MC45 pp. 5 and 24) as the Briefing and the Dossier show them.
*
* Every scenario draws one [MISSION] side scheme and one [OVERSEER] minion at random from what the log has not struck,
* and the log sheet keeps four mission rows with a Setup, a Defeated and a Not Defeated cell. The generic log views
* skip the draw (`currentMission` and `currentOverseer` are `working` fields: the printed sheet has no box for them),
* so this module reads them explicitly: the draw of the composed attempt, the draws of lost attempts of the same
* scenario (`CampaignChoiceRecord.attempt`; a retry draws again, owner Q22), which Prelate is absent in scenario 3
* (`mc45.s3.setup.prelate`, traced in the attempt), and the four rows' results as the sheet prints them.
*
* MC45 p. 24 prints the Defeated cell as the reward and the Not Defeated cell as the penalty; the short lines below say
* what each cell does in a few words, and the rulebook's own sentence stays in Inspect and the step list.
*
* Found by shape: a definition whose log has the `missions` and `overseers` strike lists and the `currentMission` and
* `currentOverseer` working fields. Any other box gets null from every function here. The row data (names, card ids,
* result fields) is the definition's own, exported by `@mc/cards`; nothing is computed that the engine decides.
*/
/** The instruction that removes the drawn Overseer's Prelate in scenario 3 (MC45 p. 14). */
var PRELATE_INSTRUCTION = "mc45.s3.setup.prelate";
/** True for a definition with the mission and Overseer log fields. */
function hasMissions(definition) {
	const ids = new Set(definition.logFields.map((field) => field.id));
	return [
		"missions",
		"overseers",
		"currentMission",
		"currentOverseer"
	].every((id) => ids.has(id));
}
/** What a row's result does, in a few words, per MC45 p. 24 (the Defeated cell rewards, the Not Defeated cell costs). */
var CELL_WORDS = {
	liberate: {
		defeated: "Each game, a player may add Desperate Measures.",
		notDefeated: "Desperate Measures is gone."
	},
	evacuate: {
		defeated: "Panicked Refugees gone · each player takes an upgrade.",
		notDefeated: "Panicked Refugees in every deck."
	},
	sabotage: {
		defeated: "North American Sea Wall gone · each player takes a support.",
		notDefeated: "Sea Wall in every encounter deck."
	},
	find: {
		defeated: "Each player takes a campaign ally.",
		notDefeated: "The campaign allies are gone."
	}
};
/** The rows whose Not Defeated cell lasts "for the rest of the campaign" in every later game (MC45 p. 24). */
var CARRIED_ROWS = /* @__PURE__ */ new Set(["evacuate", "sabotage"]);
/** What the row does when it is drawn (its Setup cell), in a few words. */
var SETUP_WORDS = {
	liberate: "Desperate Measures is set aside this game.",
	evacuate: "Each player shuffles in a Panicked Refugees.",
	sabotage: "The North American Sea Wall joins the encounter deck.",
	find: "The campaign allies are set aside this game."
};
/**
* One mission row's result write in words ("Evacuate Survivors" and "not defeated", with what it did in a few words), or
* null for any field or value that is not a mission result. The log stores the options `defeated` and `notDefeated`;
* a screen never shows those ids.
*/
function missionResultWordsOf(field, option) {
	const row = AOA_MISSIONS.find((candidate) => candidate.resultField === field);
	if (!row || option !== "defeated" && option !== "notDefeated") return null;
	const defeated = option === AOA_DEFEATED;
	const words = CELL_WORDS[row.id];
	return {
		name: row.name,
		result: defeated ? "defeated" : "not defeated",
		detail: defeated ? words.defeated : words.notDefeated
	};
}
var STATE_WORD = {
	available: "AVAILABLE",
	drawn: "DRAWN THIS ISSUE",
	defeated: "DEFEATED",
	notDefeated: "NOT DEFEATED"
};
var optionOf = (value) => value?.kind === "choice" && value.option !== "" ? value.option : "";
var struckOf = (value) => value?.kind === "strikeList" ? value.struck : [];
/**
* The four mission rows and the five Overseers as the log sheet stands (MC45 p. 24). `attempting` is true while a
* composed attempt holds a draw not yet played, which marks that row (and Overseer) as drawn.
*/
function missionTableOf(log, definition) {
	if (!hasMissions(definition)) return null;
	const drawnMission = log.attempt ? optionOf(log.shared.currentMission) : "";
	const drawnOverseer = log.attempt ? optionOf(log.shared.currentOverseer) : "";
	const missionsStruck = struckOf(log.shared.missions);
	const overseersStruck = struckOf(log.shared.overseers);
	return {
		label: "Missions",
		citation: "MC45 p. 24",
		missions: AOA_MISSIONS.map((row) => {
			const result = optionOf(log.shared[row.resultField]);
			const words = CELL_WORDS[row.id];
			const state = result === "defeated" ? "defeated" : result === "notDefeated" ? "notDefeated" : drawnMission === row.name && !missionsStruck.includes(row.name) ? "drawn" : "available";
			return {
				id: row.id,
				name: row.name,
				cardId: row.cardId,
				state,
				stateWord: STATE_WORD[state],
				detail: state === "defeated" ? words.defeated : state === "notDefeated" ? words.notDefeated : SETUP_WORDS[row.id] ?? "",
				printed: {
					setup: row.setup,
					defeated: row.defeated,
					notDefeated: row.notDefeated
				}
			};
		}),
		overseersLabel: "Overseers",
		overseers: AOA_OVERSEERS.map((overseer) => {
			const state = overseersStruck.includes(overseer.name) ? "defeated" : drawnOverseer === overseer.name ? "drawn" : "available";
			return {
				name: overseer.name,
				cardId: overseer.cardId,
				state,
				stateWord: STATE_WORD[state]
			};
		})
	};
}
function drawOf(steps, slot) {
	for (const step of steps) {
		if (step.skipped) continue;
		const choice = step.choices.find((candidate) => candidate.slot === slot && candidate.random);
		if (choice) return choice;
	}
}
/**
* The composed attempt's mission and Overseer, which Prelate is absent, and the draws of this scenario's lost attempts.
* Null for a box without missions, or while nothing is composed.
*/
function missionBriefingOf(record, definition) {
	const attempt = record.attempt;
	if (!attempt || !hasMissions(definition)) return null;
	const missionName = optionOf(record.shared.currentMission);
	const overseerName = optionOf(record.shared.currentOverseer);
	const row = AOA_MISSIONS.find((candidate) => candidate.name === missionName);
	const mission = missionName === "" ? null : {
		name: missionName,
		cardId: row?.cardId ?? AOA_PROTECT_THE_PROFESSOR.cardId,
		setup: row ? SETUP_WORDS[row.id] ?? "" : "Protect the Professor wins the campaign."
	};
	const overseerRow = AOA_OVERSEERS.find((candidate) => candidate.name === overseerName);
	const overseer = overseerRow ? {
		name: overseerRow.name,
		cardId: overseerRow.cardId
	} : null;
	const lost = record.history.filter((entry) => entry.nodeId === attempt.nodeId && entry.outcome !== "won");
	const earlier = lost.map((entry, index) => {
		const mission = drawOf(entry.steps, "mission");
		const overseer = drawOf(entry.steps, "overseer");
		return {
			attempt: mission?.attempt ?? overseer?.attempt ?? index + 1,
			mission: mission?.picked[0] ?? missionNameOfFixedStep(entry.steps),
			overseer: overseer?.picked[0] ?? null
		};
	});
	const prelateRan = attempt.steps.some((step) => step.instructionId === PRELATE_INSTRUCTION && !step.skipped);
	return {
		nodeId: attempt.nodeId,
		attempt: lost.length + 1,
		mission,
		overseer,
		prelateAbsent: prelateRan && overseer ? `${overseer.name} (Prelate)` : null,
		earlier,
		carried: AOA_MISSIONS.filter((candidate) => CARRIED_ROWS.has(candidate.id) && optionOf(record.shared[candidate.resultField]) === "notDefeated").map((candidate) => CELL_WORDS[candidate.id].notDefeated),
		fixed: mission !== null && drawOf(attempt.steps, "mission") === void 0
	};
}
/** A scenario whose mission is fixed (scenario 5) has no draw to read back from a lost attempt's steps. */
function missionNameOfFixedStep(steps) {
	return steps.find((step) => step.instructionId === "mc45.setup.protect-the-professor" && !step.skipped) ? AOA_PROTECT_THE_PROFESSOR.name : null;
}
export { missionResultWordsOf as n, missionTableOf as r, missionBriefingOf as t };
