import { i as t } from "./translate-7QrPtBxA.js";
import { n as seatResultOf, t as seatResultLabel } from "./team-outcome-ZLUncJd6.js";
// src/view/competitive-over.ts
var MEASURE_KEYS = {
	mainSchemeAdvanced: "comp.measure.mainSchemeAdvanced",
	minionsAndSideSchemes: "comp.measure.minionsAndSideSchemes",
	mainSchemeThreat: "comp.measure.mainSchemeThreat",
	identityHitPoints: "comp.measure.identityHitPoints",
	leaderAttachments: "comp.measure.leaderAttachments"
};
var CONDITION_KEYS = {
	enemyLeaderDefeated: "comp.cond.enemyLeaderDefeated",
	leaderSchemeCompleted: "comp.cond.leaderSchemeCompleted",
	opponentsDefeated: "comp.cond.opponentsDefeated",
	opponentsLost: "comp.cond.opponentsLost"
};
var sideLabel = (side) => t(side === "registration" ? "comp.side.registration" : "comp.side.resistance");
/** The panel for a finished competitive game, or null for any other game or while it runs. */
function competitiveOverOf(state, viewer) {
	const outcome = state.outcome;
	if (!outcome || outcome.result !== "teams" || !state.teams) return null;
	const teams = state.teams;
	const mineIds = new Set(teams.filter((team) => viewer?.some((id) => team.playerIds.includes(id))).map((team) => team.teamId));
	const sideOfTeam = (teamId) => teams.find((team) => team.teamId === teamId)?.side ?? "registration";
	const conceded = outcome.reason === "teamConceded";
	const rows = outcome.teams.map((team) => {
		const side = team.side ?? sideOfTeam(team.teamId);
		const result = conceded && outcome.concededBy !== void 0 && teams.find((x) => x.teamId === team.teamId)?.playerIds.includes(outcome.concededBy) ? "conceded" : team.result;
		return {
			side,
			sideLabel: sideLabel(side),
			result,
			resultLabel: seatResultLabel(result),
			conditions: team.conditions.map((condition) => t(CONDITION_KEYS[condition] ?? "comp.cond.opponentsLost")),
			mine: mineIds.has(team.teamId)
		};
	});
	const reason = conceded ? t("comp.over.conceded") : outcome.decision === "bothLose" ? t("comp.over.both") : null;
	return {
		headline: seatResultLabel(seatResultOf(outcome, teams, viewer)),
		rows,
		reason,
		tieBreak: tieBreakPanel(outcome, sideOfTeam)
	};
}
function tieBreakPanel(outcome, sideOfTeam) {
	const tie = outcome.tieBreak;
	if (!tie) return null;
	if (!tie.applied) return {
		summary: t("comp.over.off"),
		measures: []
	};
	const measures = (tie.measures ?? []).map((entry) => ({
		label: t(MEASURE_KEYS[entry.measure] ?? "comp.measure.mainSchemeThreat"),
		values: Object.entries(entry.values).map(([teamId, value]) => ({
			side: sideOfTeam(teamId),
			value
		})).sort((a, b) => a.side === b.side ? 0 : a.side === "registration" ? -1 : 1).map(({ side, value }) => ({
			sideLabel: sideLabel(side),
			value
		})),
		decided: tie.decidedBy === entry.measure
	}));
	const decided = measures.find((m) => m.decided);
	return {
		summary: decided ? t("comp.over.decided", { measure: decided.label }) : t("comp.over.undecided"),
		measures
	};
}
export { competitiveOverOf as t };
