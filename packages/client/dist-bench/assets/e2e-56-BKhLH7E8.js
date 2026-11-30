import { i as nextTurn } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-red-house-game.ts
var RED_HOUSE = "04139";
var redHouseConfig = () => ({
	scenarioId: "red-skull",
	difficulty: "standard",
	players: [{ starterDeckId: "core-spider-man-justice" }],
	seed: 1
});
/** Starts the game and flips Peter Parker to Spider-Man (an alter-ego cannot thwart). */
async function startRedHouseGame(store) {
	await store.start(redHouseConfig());
	const flip = (await nextTurn(store))?.legal.find((entry) => entry.action.kind === "changeForm");
	if (flip) await store.dispatch(flip.example);
	await nextTurn(store);
}
export { RED_HOUSE, redHouseConfig, startRedHouseGame };
