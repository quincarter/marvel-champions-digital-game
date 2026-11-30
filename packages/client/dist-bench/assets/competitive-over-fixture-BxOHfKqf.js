import { t as competitiveOverOf } from "./competitive-over-DrIYE7Mp.js";
// src/view/competitive-over-fixture.ts
var teams = [{
	teamId: "t1",
	side: "registration",
	playerIds: ["p1"],
	areaId: "a1"
}, {
	teamId: "t2",
	side: "resistance",
	playerIds: ["p2"],
	areaId: "a2"
}];
function competitiveOverFixture(kind) {
	return competitiveOverOf({
		outcome: kind === "tie" ? {
			result: "teams",
			reason: "competitiveEnded",
			decision: "win",
			teams: [{
				teamId: "t1",
				side: "registration",
				result: "win",
				conditions: ["enemyLeaderDefeated"]
			}, {
				teamId: "t2",
				side: "resistance",
				result: "loss",
				conditions: ["enemyLeaderDefeated"]
			}],
			tieBreak: {
				applied: true,
				decidedBy: "mainSchemeThreat",
				measures: [
					{
						measure: "mainSchemeAdvanced",
						values: {
							t1: 0,
							t2: 0
						}
					},
					{
						measure: "minionsAndSideSchemes",
						values: {
							t1: 2,
							t2: 2
						}
					},
					{
						measure: "mainSchemeThreat",
						values: {
							t1: 3,
							t2: 5
						}
					}
				]
			}
		} : {
			result: "teams",
			reason: "competitiveEnded",
			decision: "win",
			teams: [{
				teamId: "t1",
				side: "registration",
				result: "win",
				conditions: ["enemyLeaderDefeated"]
			}, {
				teamId: "t2",
				side: "resistance",
				result: "loss",
				conditions: []
			}]
		},
		teams
	}, ["p1"]);
}
/**
* The engine's per-team outcome for the dev game-over preview (`?screen=gameover&fixture=competitive&over=win|loss|tie`),
* for the real game's own two teams, the viewer (`p1`) being registration. Dev only.
*/
function competitiveFixtureOutcome(over, gameTeams) {
	const [registration, resistance] = gameTeams;
	const row = (team, result, conditions) => ({
		teamId: team.teamId,
		side: team.side,
		result,
		conditions
	});
	return {
		result: "teams",
		reason: "competitiveEnded",
		decision: over === "tie" ? "tie" : "win",
		teams: over === "win" ? [row(registration, "win", ["enemyLeaderDefeated"]), row(resistance, "loss", [])] : over === "loss" ? [row(registration, "loss", []), row(resistance, "win", ["leaderSchemeCompleted"])] : [row(registration, "tie", ["enemyLeaderDefeated"]), row(resistance, "tie", ["enemyLeaderDefeated"])],
		...over === "tie" ? { tieBreak: {
			applied: true,
			measures: [
				{
					measure: "mainSchemeAdvanced",
					values: {
						[registration.teamId]: 0,
						[resistance.teamId]: 0
					}
				},
				{
					measure: "minionsAndSideSchemes",
					values: {
						[registration.teamId]: 2,
						[resistance.teamId]: 2
					}
				},
				{
					measure: "mainSchemeThreat",
					values: {
						[registration.teamId]: 4,
						[resistance.teamId]: 4
					}
				}
			]
		} } : {}
	};
}
export { competitiveFixtureOutcome, competitiveOverFixture };
