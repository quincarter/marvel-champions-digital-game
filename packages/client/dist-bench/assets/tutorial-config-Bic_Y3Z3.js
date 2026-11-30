import "./src-Bd5ah3Vu.js";
import { cc as playerId, rc as choiceId, sc as instanceId } from "./setup-DwgtlrGq.js";
import { Ic as abilityId, Rc as cardId } from "./src-CjKF1qqL.js";
// src/guide/tutorial-config.ts
/** The lone seat in the tutorial game. */
var TUTORIAL_PLAYER_ID = playerId("p1");
/**
* Rhino, standard, solo Spider-Man (Justice), `bomb_scare` modular, stacked opening (see file header). The seed
* (2024) is otherwise arbitrary — the stack pins every card either lesson reads, and nothing in §5.1 depends on an
* unstacked draw.
*/
var TUTORIAL_CONFIG = {
	scenarioId: "rhino",
	difficulty: "standard",
	modularSetIds: ["bomb_scare"],
	players: [{ starterDeckId: "core-spider-man-justice" }],
	seed: 2024,
	stack: {
		players: { 0: [
			cardId("01006"),
			cardId("01002"),
			cardId("01088"),
			cardId("01063"),
			cardId("01060"),
			cardId("01003"),
			cardId("01089"),
			cardId("01008"),
			cardId("01064"),
			cardId("01062"),
			cardId("01005")
		] },
		encounter: [cardId("01098"), cardId("01186")]
	}
};
/**
* The command a tutorial player issues to walk `TUTORIAL_CONFIG` from setup through round 1's villain phase to
* round 2's player phase, one command per lesson beat (docs/guided-mode.md §5.1). Every command here needs no
* further input from the engine (no ability choices, no ordering prompts) except the ones this list itself answers,
* so a test can dispatch them in order and assert each lesson's precondition after the matching step.
*
* Reused by later boxes (G5b/G7) so the lesson model and controller drive the exact same path this file proves.
* `instanceId`s are what `createGame` assigns this stacked setup, in this order, every time (replay-safe): `i1` is
* Rhino (the villain), `i3` is Spider-Man's identity, `i4` is Black Cat, `i12` is Aunt May, `i22` is For Justice!,
* `i27` is Interrogation Room, `i38` is Energy.
*/
var TUTORIAL_SCRIPT = [
	{
		type: "resolveChoice",
		playerId: TUTORIAL_PLAYER_ID,
		choiceId: choiceId("c1"),
		selectedOptionIds: []
	},
	{
		type: "playCard",
		playerId: TUTORIAL_PLAYER_ID,
		cardInstanceId: instanceId("i12"),
		payment: [{ ability: {
			instanceId: instanceId("i3"),
			abilityId: abilityId("01001b.scientist")
		} }],
		attachToInstanceId: null
	},
	{
		type: "playCard",
		playerId: TUTORIAL_PLAYER_ID,
		cardInstanceId: instanceId("i4"),
		payment: [{ fromHand: instanceId("i38") }],
		attachToInstanceId: null
	},
	{
		type: "playCard",
		playerId: TUTORIAL_PLAYER_ID,
		cardInstanceId: instanceId("i27"),
		payment: [{ fromHand: instanceId("i22") }],
		attachToInstanceId: null
	},
	{
		type: "changeForm",
		playerId: TUTORIAL_PLAYER_ID
	},
	{
		type: "basicAttack",
		playerId: TUTORIAL_PLAYER_ID,
		attackerInstanceId: instanceId("i4"),
		targetInstanceId: instanceId("i1")
	},
	{
		type: "basicAttack",
		playerId: TUTORIAL_PLAYER_ID,
		attackerInstanceId: instanceId("i3"),
		targetInstanceId: instanceId("i1")
	},
	{
		type: "endTurn",
		playerId: TUTORIAL_PLAYER_ID
	},
	{
		type: "resolveChoice",
		playerId: TUTORIAL_PLAYER_ID,
		choiceId: choiceId("c2"),
		selectedOptionIds: []
	},
	{
		type: "resolveChoice",
		playerId: TUTORIAL_PLAYER_ID,
		choiceId: choiceId("c3"),
		selectedOptionIds: []
	},
	{
		type: "resolveChoice",
		playerId: TUTORIAL_PLAYER_ID,
		choiceId: choiceId("c4"),
		selectedOptionIds: ["i4"]
	}
];
export { TUTORIAL_PLAYER_ID as n, TUTORIAL_SCRIPT as r, TUTORIAL_CONFIG as t };
