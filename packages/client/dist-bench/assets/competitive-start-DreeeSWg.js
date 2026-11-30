// src/live/competitive-start.ts
/** A sealed scenario read from the room's opaque JSON, or null when it is not the shape `SealedScenario` names. */
function parseSealedScenario(raw) {
	if (typeof raw !== "object" || raw === null) return null;
	const v = raw;
	const strings = (x) => Array.isArray(x) && x.every((item) => typeof item === "string");
	if (typeof v.leaderScenarioId !== "string" || !strings(v.modularSetIds) || !strings(v.mainSchemeStageIds)) return null;
	if (v.extraModularSetIds !== void 0 && !strings(v.extraModularSetIds)) return null;
	return {
		leaderScenarioId: v.leaderScenarioId,
		modularSetIds: v.modularSetIds,
		mainSchemeStageIds: v.mainSchemeStageIds,
		...v.extraModularSetIds ? { extraModularSetIds: v.extraModularSetIds } : {}
	};
}
/**
* Builds the two-team game's `SessionConfig`, or null when something it needs is missing: a sealed scenario that does
* not read, a team without a seat's player, a team that is not 1 or 2 seats, teams of different sizes (MC56 p. 14).
* The engine's own checks (a modular set of the other side, a leader of the wrong side) throw when the game is
* created, which `startCompetitive` reports.
*/
function buildCompetitiveConfig(input) {
	const registration = parseSealedScenario(input.sealed.registration);
	const resistance = parseSealedScenario(input.sealed.resistance);
	if (!registration || !resistance) return null;
	const playerOf = new Map(input.setup.seats.map((s) => [s.seat, s.player]));
	const side = (seats) => {
		const players = seats.map((seat) => playerOf.get(seat));
		return players.length >= 1 && players.length <= 2 && players.every((p) => p !== void 0) ? players : null;
	};
	const registrationPlayers = side(input.teams.registration);
	const resistancePlayers = side(input.teams.resistance);
	if (!registrationPlayers || !resistancePlayers) return null;
	if (registrationPlayers.length !== resistancePlayers.length) return null;
	const team = (scenario, count) => ({
		leaderScenarioId: scenario.leaderScenarioId,
		playerCount: count,
		modularSetIds: scenario.modularSetIds,
		mainSchemeStageIds: scenario.mainSchemeStageIds,
		...scenario.extraModularSetIds?.length ? { extraModularSetIds: scenario.extraModularSetIds } : {}
	});
	return {
		scenarioId: registration.leaderScenarioId,
		difficulty: input.setup.expert ? "expert" : "standard",
		players: [...registrationPlayers, ...resistancePlayers],
		seed: input.setup.seed,
		competitive: {
			teams: [team(registration, registrationPlayers.length), team(resistance, resistancePlayers.length)],
			tieBreaks: input.tieBreaks
		}
	};
}
/**
* The seats that are on a team, in engine player order: registration's seats first, then resistance's, each in seat
* order. Seat n of this list plays engine player `p<n>`. A seat with no team is left out.
*/
function competitiveSeatOrder(state) {
	const onTeam = (team) => state.seats.filter((seat) => seat.team === team).map((seat) => seat.id);
	return [...onTeam("registration"), ...onTeam("resistance")];
}
/**
* The team of each engine player (`p1`..), from the lobby's seats, in `competitiveSeatOrder`: the one mapping
* `startCompetitive` sends the room at Start and uses here, so the gate and the lobby never disagree.
*/
function roomTeamsOf(state) {
	const teams = {};
	competitiveSeatOrder(state).forEach((id, index) => {
		const seat = state.seats.find((s) => s.id === id);
		if (seat?.team) teams[`p${index + 1}`] = seat.team;
	});
	return teams;
}
/** The engine players (`p1`..) of the seats `state` marks as mine, in `competitiveSeatOrder`. */
function localPlayersOf(state) {
	return competitiveSeatOrder(state).flatMap((id, index) => state.seats.find((s) => s.id === id)?.mine ? [`p${index + 1}`] : []);
}
/**
* The title an identity shares with `leaderName` (the identity's name or either face's name, as the engine's
* `civilWarCompetitive` compares them), or null. A team cannot field such an identity (MC56 pp. 14, 16).
*/
function titleSharedWithLeader(identity, leaderName) {
	if (identity?.type !== "hero_identity") return null;
	return [
		identity.name,
		identity.hero.faceName,
		identity.alterEgo.faceName
	].includes(leaderName) ? identity.name : null;
}
/**
* The seats whose hero shares a title with their own team's leader, each as a refusal for that seat's holder alone (the
* engine's `civilWarCompetitive` refuses the same at creation, without saying whose it is).
*/
function leaderClashRefusals(input) {
	const refusals = [];
	for (const team of ["registration", "resistance"]) {
		const sealed = parseSealedScenario(input.sealed[team]);
		const leader = sealed ? input.leaderName(sealed.leaderScenarioId) : void 0;
		if (leader === void 0) continue;
		for (const seat of input.teams[team]) {
			const hero = input.heroes.get(seat);
			const clash = hero === void 0 ? null : titleSharedWithLeader(input.card(hero), leader);
			if (clash) refusals.push({
				seat,
				code: "illegal",
				reason: `${clash} shares a title with your team's leader ${leader}: a team cannot field it (MC56 pp. 14, 16).`
			});
		}
	}
	return refusals;
}
export { roomTeamsOf as a, localPlayersOf as i, competitiveSeatOrder as n, titleSharedWithLeader as o, leaderClashRefusals as r, buildCompetitiveConfig as t };
