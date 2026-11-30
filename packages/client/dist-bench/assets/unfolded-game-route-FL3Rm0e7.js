import { qt as unfoldedGameOf, t as appSession } from "./session-DZB5jeGQ.js";
import { a as requestScreenAsync } from "./transitions-BhnwY3dE.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/scenes/campaign/unfolded-game-route.ts
/** Recovers a finished, unfolded campaign game and hands over to Aftermath; see `UnfoldedRoute` for the three outcomes. */
async function routeUnfoldedGame(scene, record, guard) {
	if (!record.attempt) return { kind: "none" };
	const alive = () => guard ? guard.alive() : scene.sys.isActive();
	const { store } = appSession();
	const saves = await store.listSaves();
	if (!alive()) return { kind: "routed" };
	const game = unfoldedGameOf(record, saves);
	if (!game) return { kind: "none" };
	await store.resume(game.id, guard?.signal ? { signal: guard.signal } : {});
	if (!alive()) return { kind: "routed" };
	if (store.state.status === "failed" || !store.state.game?.outcome) return { kind: "none" };
	const go = () => requestScreenAsync(scene, SCENES.campaignAftermath, { runId: record.id });
	if ((guard ? await guard.navigate(go) : await go()) || !alive()) return { kind: "routed" };
	return {
		kind: "refused",
		gameId: game.id,
		error: "the Aftermath screen would not open"
	};
}
export { routeUnfoldedGame as t };
