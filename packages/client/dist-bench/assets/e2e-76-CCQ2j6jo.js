import { t as appSession } from "./session-DZB5jeGQ.js";
import { i as nextTurn, t as codeOf } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-work-life-game.ts
var WORK_LIFE = "61030";
var POTTERY = "60123";
/** Plays the game to the state above; returns Work-Life Balance's instance id, or null when the path did not get there. */
async function playToWorkLifeRefusal(store, seed = 15) {
	await store.start({
		scenarioId: "art-museum-heist",
		villainSetId: "hammerhead",
		difficulty: "standard",
		players: [{ starterDeckId: "jj-justice" }],
		seed
	});
	for (let round = 0; round < 8; round++) {
		let turn = await nextTurn(store);
		if (!turn) return null;
		const game = () => store.state.game;
		const find = (code) => Object.values(game().instances).find((i) => i.cardId === code);
		const me = () => game().players[0];
		const onHer = () => find(POTTERY).attachedTo === me().identity.instanceId;
		const workLifeIn = () => me().playArea.includes(find(WORK_LIFE).instanceId);
		if (onHer() && workLifeIn() && me().identity.form === "alterEgo") return find(WORK_LIFE).instanceId;
		if (!onHer() && me().identity.form === "alterEgo") {
			const flip = turn.legal.find((entry) => entry.action.kind === "changeForm");
			if (flip) await store.dispatch(flip.example);
			turn = await nextTurn(store);
		}
		const take = turn?.legal.find((entry) => entry.action.kind === "useAbility" && codeOf(game(), entry.action.instanceId) === POTTERY);
		if (!onHer() && take) {
			await store.dispatch(take.example);
			turn = await nextTurn(store);
		}
		if (workLifeIn() && me().identity.form === "hero") {
			const flip = turn?.legal.find((entry) => entry.action.kind === "changeForm");
			if (flip) {
				await store.dispatch(flip.example);
				continue;
			}
		}
		await store.dispatch({
			type: "endTurn",
			playerId: me().playerId
		});
	}
	return null;
}
async function startDevWorkLifeGame() {
	return playToWorkLifeRefusal(appSession().store);
}
/**
* The `?screen=board&fixture=work-life-ally` dev jump: the game above, then an ally played from hand and Work-Life
* Balance used, so the confuse option is barred while the ally option is taken on its own and the log says why (#412);
* `answer` false leaves the pick of which ally open.
* Returns the events of using it, or null when no ally could be played.
*/
async function playWorkLifeWithAlly(store, seed = 15, answer = true) {
	const workLife = await playToWorkLifeRefusal(store, seed);
	if (!workLife) return null;
	const game = () => store.state.game;
	const ally = (await nextTurn(store))?.legal.find((entry) => entry.action.kind === "playCard" && game().cardPool[codeOf(game(), entry.action.instanceId)]?.type === "ally");
	if (!ally) return null;
	await store.dispatch(ally.example);
	const use = (await nextTurn(store))?.legal.find((entry) => entry.action.kind === "useAbility" && entry.action.instanceId === workLife);
	if (!use) return null;
	await store.dispatch(use.example);
	const events = [...store.state.lastEvents];
	for (let guard = 0; answer && guard < 10 && store.state.legal?.actions.kind === "choice"; guard++) {
		const choice = store.state.legal.actions.choice;
		await store.resolveChoice(choice.options.slice(0, Math.max(1, choice.minSelections)).map((o) => o.optionId));
		events.push(...store.state.lastEvents);
	}
	return events;
}
async function startDevWorkLifeAllyGame() {
	return await playWorkLifeWithAlly(appSession().store, 15, false) !== null;
}
export { WORK_LIFE, playToWorkLifeRefusal, playWorkLifeWithAlly, startDevWorkLifeAllyGame, startDevWorkLifeGame };
