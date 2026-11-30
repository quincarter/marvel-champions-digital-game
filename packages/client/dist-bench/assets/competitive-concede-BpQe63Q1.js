// src/view/competitive-concede.ts
/**
* What Pause's Concede opens: `sheet` (the competitive sheet: the team's forfeit, or leaving alone, for the engine's owner
* and for a seated guest, who proposes it to the host), `leave` (an ordinary room's guest leaves their seat, #881) or
* `confirm` (the one-line confirm).
*/
function concedeRouteOf(game, seatGame) {
	if (game?.teams) return "sheet";
	return seatGame ? "leave" : "confirm";
}
/** The concede choices for `playerId`; empty in a game with no teams (the ordinary single confirm applies). */
function concedeChoicesOf(state, playerId) {
	const team = state.teams?.find((candidate) => candidate.playerIds.includes(playerId));
	if (!team) return [];
	const choices = [{
		id: "team",
		labelKey: "comp.concede.team",
		detailKey: "comp.concede.teamDetail",
		command: {
			type: "concede",
			playerId
		}
	}];
	if (state.players.filter((player) => player.playerId !== playerId && team.playerIds.includes(player.playerId) && !player.eliminated).length > 0) choices.push({
		id: "alone",
		labelKey: "comp.concede.alone",
		detailKey: "comp.concede.aloneDetail",
		command: {
			type: "concede",
			playerId,
			alone: true
		}
	});
	return choices;
}
export { concedeRouteOf as n, concedeChoicesOf as t };
