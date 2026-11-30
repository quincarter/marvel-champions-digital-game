import { tr as cardsInPlay } from "./setup-DwgtlrGq.js";
import "./src-Bd5ah3Vu.js";
import { t as loadedPacks } from "./pack-registry-v1TXLJl5.js";
import { i as nextTurn, r as ids, t as codeOf } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-combat-sense-game.ts
/**
* The `?screen=board&fixture=combat-sense` dev jump (`scenes/boot-dev-jump.ts`): a solo Rhino game with the Mod Store's
* Spider-Punisher (`spider-punisher-tw`, installed first) in hero form, two Weapon upgrades in play and Enhanced Combat
* Sense in hand on round 2, so paying for it shows one tile per upgrade its star exhausts (issue #966). Played forward through the
* store with the engine's own commands, never a state edit; the upgrades are paid for with the other cards in hand.
* Without the pack installed it starts nothing.
*/
var PACK = "spider-punisher-tw";
var P = `x.${PACK}.`;
var COMBAT_SENSE = `${P}02`;
/** EMP Rounds (cost 1) and Armor-Piercing Rounds (cost 2): Tech Weapon upgrades. */
var UPGRADES = {
	[`${P}09`]: 1,
	[`${P}08`]: 2
};
/** The cards that pay for the upgrades: never Combat Sense or another upgrade. */
var FILLERS = [
	"20022",
	"08031",
	"01071"
];
async function startCombatSenseGame(store) {
	const packs = loadedPacks().filter((pack) => pack.id === PACK);
	const deck = packs[0]?.decks[0];
	if (!deck) return;
	await store.start({
		scenarioId: "rhino",
		difficulty: "standard",
		players: [{ starterDeckId: deck.id }],
		seed: 3,
		packs,
		stack: { players: { 0: ids(`${P}09`, `${P}08`, COMBAT_SENSE, ...FILLERS) } }
	});
	for (let step = 0; step < 20; step++) {
		const turn = await nextTurn(store);
		const game = store.state.game;
		if (!turn || !game) return;
		const me = game.players[0];
		if (me.identity.form === "alterEgo") {
			const flip = turn.legal.find((entry) => entry.action.kind === "changeForm");
			if (!flip) return;
			await store.dispatch(flip.example);
			continue;
		}
		if ([...new Set(cardsInPlay(game))].filter((id) => codeOf(game, id) in UPGRADES).length >= 2) {
			const end = turn.legal.find((entry) => entry.action.kind === "endTurn");
			if (!end) return;
			if (game.round > 1) {
				await store.dispatch(end.example);
				await toCombatSenseWindow(store);
				return;
			}
			await store.dispatch(end.example);
			continue;
		}
		const play = turn.legal.find((entry) => entry.action.kind === "playCard" && codeOf(game, entry.action.instanceId) in UPGRADES);
		if (!play || play.action.kind !== "playCard" || play.example.type !== "playCard") return;
		const cost = UPGRADES[codeOf(game, play.action.instanceId)];
		const payers = me.hand.filter((id) => FILLERS.includes(codeOf(game, id))).slice(0, cost);
		await store.dispatch({
			...play.example,
			payment: payers.map((fromHand) => ({ fromHand }))
		});
	}
}
/**
* Ends on the window Enhanced Combat Sense's interrupt answers ("When an encounter card is revealed from the encounter
* deck"), with its trigger picked, so the board asks for its payment. Every other choice takes its minimum.
*/
async function toCombatSenseWindow(store) {
	for (let step = 0; step < 40; step++) {
		const game = store.state.game;
		const actions = store.state.legal?.actions;
		if (!game || game.outcome || actions?.kind !== "choice") return;
		const { choice } = actions;
		if (choice.options.find((option) => JSON.stringify(option).includes(COMBAT_SENSE))) return;
		const picks = choice.prompt.kind === "discardDownToHandSize" ? choice.options.slice(choice.options.length - choice.minSelections) : choice.options.slice(0, choice.minSelections);
		await store.resolveChoice(picks.map((o) => o.optionId));
	}
}
export { startCombatSenseGame };
