const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/trap-testing-DthdEYQe.js","assets/src-CjKF1qqL.js","assets/setup-DwgtlrGq.js","assets/src-Bd5ah3Vu.js","assets/setup-B2CYFpGG.js","assets/harness-Ks1JSbhq.js","assets/core-z89V8WXK.js","assets/testing-CyKNTtj1.js","assets/deadly-contraptions-D6uU7icy.js","assets/campaign-BkCTHFs4.js","assets/setup-DBR9_Mxt.js","assets/wave3-B4r5yA0Q.js","assets/corruption.testing-CuVCy25F.js","assets/wave11-DRQrzolw.js","assets/cards-DaRWqPGn.js"])))=>i.map(i=>d[i]);
import { r as POOL_DEPS } from "./pool-H7vPnMc2.js";
import { t as DevStateHost } from "./dev-state-host-BuV302vG.js";
import { s as useDevHost, t as appSession } from "./session-DZB5jeGQ.js";
import { t as __vitePreload } from "./preload-helper-BhofnfyO.js";
// src/store/dev-shadowland-game.ts
var TRAPS = /* #__PURE__ */ Object.assign({ "../../../cards/src/wave11/shadowland/trap-testing.ts": () => __vitePreload(() => import("./trap-testing-DthdEYQe.js"), __vite__mapDeps([0,1,2,3,4,5,6,7,8,9,10])) });
var WAVE3 = /* #__PURE__ */ Object.assign({ "../../../engine/src/testing/wave3.ts": () => __vitePreload(() => import("./wave3-B4r5yA0Q.js"), __vite__mapDeps([11,2,1])) });
var SHADOW = /* #__PURE__ */ Object.assign({ "../../../cards/src/wave11/shadowland/corruption.testing.ts": () => __vitePreload(() => import("./corruption.testing-CuVCy25F.js"), __vite__mapDeps([12,1,2,3,4,5,6,13,8,9,10,14,7])) });
var CREEPING_CORRUPTION = "65072a";
/** The TRAP! treacheries of Deadly Contraptions, in the order the fixture deals them. */
var TRAP_CARDS = [
	"65052",
	"65053",
	"65054",
	"65055",
	"65056"
];
var STREETS_BELOW = ["65003a", "65004a"];
/** The fixture's game state (`startDevShadowlandGame` hands it to a `DevStateHost`). Exported for the fixture's own test. */
async function shadowlandFixtureState(options) {
	const load = async (glob) => {
		const loader = Object.values(glob)[0];
		if (!loader) throw new Error("the cards package's test builder was not found");
		return await loader();
	};
	const traps = await load(TRAPS);
	const wave3 = await load(WAVE3);
	const shadow = await load(SHADOW);
	const dealt = TRAP_CARDS.slice(0, Math.max(2, Math.min(Number.isFinite(options.traps) ? options.traps : 5, TRAP_CARDS.length)));
	let state = traps.trapGame({
		trapCards: [
			...dealt,
			CREEPING_CORRUPTION,
			...STREETS_BELOW
		],
		passage: 7,
		seed: 3
	});
	for (const code of STREETS_BELOW) state = wave3.encounterCardInVillainArea(state, code).state;
	const pile = state.scenarioDecks["trap"];
	const sprung = pile.deck.slice(0, 2);
	state = {
		...state,
		instances: Object.fromEntries(Object.entries(state.instances).map(([id, instance]) => [id, sprung.includes(id) ? {
			...instance,
			faceup: true
		} : instance])),
		scenarioDecks: {
			...state.scenarioDecks,
			trap: {
				...pile,
				deck: pile.deck.slice(2),
				discard: [...sprung, ...pile.discard]
			}
		}
	};
	state = shadow.withCorruption(state, options.corruption);
	if (options.flip) state = flipEnvironments(state);
	return {
		state,
		deps: POOL_DEPS
	};
}
/** Flips each Streets Below to its Atop the Tenshu side (state surgery; the engine's own flip is a card effect). */
function flipEnvironments(state) {
	const instances = Object.fromEntries(Object.entries(state.instances).map(([id, instance]) => [id, STREETS_BELOW.includes(instance.cardId) ? {
		...instance,
		flipped: true
	} : instance]));
	return {
		...state,
		instances
	};
}
async function startDevShadowlandGame(options) {
	const { state, deps } = await shadowlandFixtureState(options);
	useDevHost(new DevStateHost(state, deps));
	window.__mcShadowland = { store: appSession().store };
	await appSession().store.start({
		scenarioId: "rhino",
		difficulty: "standard",
		players: [{ starterDeckId: "core-spider-man-justice" }],
		seed: 1
	});
}
export { shadowlandFixtureState, startDevShadowlandGame };
