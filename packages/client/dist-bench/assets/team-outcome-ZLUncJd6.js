// src/view/team-outcome.ts
/** The result of `outcome` for the seats `viewer` (engine player ids) on one device. */
function seatResultOf(outcome, teams, viewer) {
	if (outcome.result !== "teams") return outcome.result;
	const held = new Set((teams ?? []).filter((team) => viewer?.some((id) => team.playerIds.includes(id))).map((team) => team.teamId));
	if (held.size === 1) {
		const [teamId] = held;
		return outcome.teams.find((team) => team.teamId === teamId)?.result ?? "tie";
	}
	if (outcome.reason === "teamConceded") return "conceded";
	return outcome.decision === "bothLose" ? "loss" : "tie";
}
/** `seatResultOf` for a state, or null while the game is still going. */
var seatResultOfState = (state, viewer) => state.outcome ? seatResultOf(state.outcome, state.teams, viewer) : null;
/** The status line word for a finished game: three cooperative results, plus a competitive tie. */
var seatResultLabel = (result) => result === "win" ? "Victory" : result === "conceded" ? "Conceded" : result === "tie" ? "Tie" : "Defeat";
export { seatResultOf as n, seatResultOfState as r, seatResultLabel as t };
