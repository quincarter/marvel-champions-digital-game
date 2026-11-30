import "./src-Bd5ah3Vu.js";
import { Wt as sharedVillain, xt as maxHitPoints } from "./setup-DwgtlrGq.js";
import { r as POOL_DEPS } from "./pool-H7vPnMc2.js";
import { t as DevStateHost } from "./dev-state-host-BuV302vG.js";
import { s as useDevHost, t as appSession } from "./session-DZB5jeGQ.js";
import { t as SessionStore } from "./session-store-Br3D6ePJ.js";
import { i as nextTurn } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-god-of-lies-game.ts
/**
* The `?screen=board&fixture=god-of-lies` dev jump (`scenes/boot.ts`): a real God of Lies game (Trickster Takeover,
* Spider-Man, Justice; Single Group Mode with the neutral play area, `pod.ts`) played forward through the store with
* the engine's own commands, never a state edit, so it replays byte for byte like any saved game.
*
* - `&at=start` (the default): round 1's player turn, Loki, God of Lies and Worlds Collide in the neutral area, the
*   Avatar in the villain slot, the four Synergy environments at 0 of 1.
* - `&at=ready`: round 1, Spider-Man in hero form and the Avatar one hit from falling with 2 shatter counters on it.
*   Attacking it places 5 more, flips it to its Fading Figment and shatters it: Loki's shared dial takes all 7, a
*   different Avatar is swapped in and the Synergy environment named on the Figment's reverse takes a counter. Built by
*   state surgery on a real game's first turn (`DevStateHost`), so unlike the other two it does not replay from a log.
* - `&at=swap`: the `ready` state plus one real basic attack on the Avatar, so the shatter has run: Loki's dial has the
*   damage, a different Avatar is in the villain slot and the log shows the swap. (The first version of this mode
*   played on with greedy basic attacks from round 1 and lost to Worlds Collide before the Avatar ever fell.) Same
*   state surgery as `ready`, so it does not replay from a log either.
*/
var GOD_OF_LIES_CONFIG = {
	scenarioId: "god-of-lies",
	difficulty: "standard",
	players: [{ starterDeckId: "core-spider-man-justice" }],
	seed: 7
};
/** Loki's dial has taken damage: the Avatar fell and the Shatter the Illusion ability ran. */
var lokiHasTakenDamage = (game) => (sharedVillain(game)?.damage ?? 0) > 0;
/** Starts `GOD_OF_LIES_CONFIG`; `until: "ready"` / `"swap"` build the state-surgery fixtures described above. */
async function startGodOfLiesGame(store, until = "start") {
	if (until === "ready") return startReadyGame(store, false);
	if (until === "swap") return startReadyGame(store, true);
	await store.start(GOD_OF_LIES_CONFIG);
	await nextTurn(store);
}
/** The Avatar one hit from falling with 2 shatter counters, the hero in hero form: state surgery on a real first turn. */
async function readyFixtureState(store) {
	await store.start(GOD_OF_LIES_CONFIG);
	const flip = (await nextTurn(store))?.legal.find((entry) => entry.action.kind === "changeForm");
	if (flip) await store.dispatch(flip.example);
	await nextTurn(store);
	const game = store.state.game;
	if (!game) throw new Error("the God of Lies game did not start");
	const avatar = game.activeVillainId;
	const instance = game.instances[avatar];
	const instances = {
		...game.instances,
		[avatar]: {
			...instance,
			damage: (maxHitPoints(game, avatar, POOL_DEPS) ?? 15) - 1,
			counters: {
				...instance.counters,
				shatter: 2
			}
		}
	};
	return {
		...game,
		instances
	};
}
/** The one real basic attack of the `swap` fixture, made through `store` (the hero is in hero form, not exhausted). */
async function attackTheAvatar(store) {
	const attack = (await nextTurn(store))?.legal.find((entry) => entry.action.kind === "basicAttack");
	if (!attack) throw new Error("the ready fixture offers no basic attack");
	await store.dispatch(attack.example);
	await nextTurn(store);
}
/**
* The ready state with one real basic attack made on the Avatar, played through a store on a `DevStateHost`: the attack
* does 1 damage, the Avatar's last hit point, so it flips, shatters and is swapped, all by the engine's own rules.
* Returns the state after the swap.
*/
async function swapFixtureState(store) {
	const playing = new SessionStore(new DevStateHost(await readyFixtureState(store), POOL_DEPS));
	await playing.start(GOD_OF_LIES_CONFIG);
	await attackTheAvatar(playing);
	const game = playing.state.game;
	if (!game) throw new Error("the God of Lies swap fixture lost its game");
	return game;
}
async function startReadyGame(store, swapped) {
	const state = await readyFixtureState(store);
	useDevHost(new DevStateHost(state, POOL_DEPS));
	const live = appSession().store;
	window.__mcGodOfLies = { store: live };
	await live.start(GOD_OF_LIES_CONFIG);
	if (swapped) await attackTheAvatar(live);
}
export { GOD_OF_LIES_CONFIG, lokiHasTakenDamage, readyFixtureState, startGodOfLiesGame, swapFixtureState };
