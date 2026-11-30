import { T as POOL_CARDS, r as POOL_DEPS } from "./pool-H7vPnMc2.js";
import { t as DevStateHost } from "./dev-state-host-BuV302vG.js";
import { t as LocalEngineHost } from "./local-host-CO-wET4u.js";
import { s as useDevHost, t as appSession } from "./session-DZB5jeGQ.js";
import { E as PLAY_AREA_ORDER_VALUES } from "./input-shortcuts-BDd0Axu9.js";
import { o as startCrowdedGame } from "./dev-crowded-game-jYQf7Wjk.js";
import { i as nextTurn } from "./dev-game-steps-nteB0R_Y.js";
import { t as SessionStore } from "./session-store-Br3D6ePJ.js";
// src/store/dev-order-surge-game.ts
var SURGE_CONFIG = {
	scenarioId: "rhino",
	difficulty: "standard",
	players: [{ starterDeckId: "core-spider-man-justice" }],
	seed: 7
};
async function startDevPlayAreaOrderGame(order) {
	const picked = PLAY_AREA_ORDER_VALUES.find((value) => value === order);
	const session = appSession();
	if (picked) session.settings = {
		...session.settings,
		playAreaOrder: picked
	};
	await startCrowdedGame(session.store);
}
async function endTurn(store) {
	const end = (await nextTurn(store))?.legal.find((entry) => entry.action.kind === "endTurn");
	if (end) await store.dispatch(end.example);
	await nextTurn(store);
}
/** The game with the first villain-phase card swapped to a printed-surge treachery; ends the turn once the board is up. */
async function startDevSurgeGame() {
	const probe = new SessionStore(new LocalEngineHost());
	await probe.start(SURGE_CONFIG);
	const state = probe.state.game;
	const events = [];
	const watcher = new SessionStore(new DevStateHost(state, POOL_DEPS));
	await watcher.start(SURGE_CONFIG);
	watcher.subscribe((s) => events.push(...s.lastEvents));
	await endTurn(watcher);
	const first = events.find((e) => e.type === "encounterCardDealt" && e.source === "villainPhase");
	if (!first || first.type !== "encounterCardDealt") throw new Error("no encounter card dealt");
	const surgeCard = POOL_CARDS.find((card) => card.type === "treachery" && card.keywords?.some((keyword) => keyword.name === "surge"));
	const staged = {
		...state,
		instances: {
			...state.instances,
			[first.instanceId]: {
				...state.instances[first.instanceId],
				cardId: surgeCard.id
			}
		}
	};
	useDevHost(new DevStateHost(staged, POOL_DEPS));
	const store = appSession().store;
	await store.start(SURGE_CONFIG);
	await nextTurn(store);
	return () => endTurn(store);
}
export { SURGE_CONFIG, startDevPlayAreaOrderGame, startDevSurgeGame };
