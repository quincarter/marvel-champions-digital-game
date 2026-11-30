// src/view/table-game.ts
var held = null;
/** Set by the Board as the villain phase replay moves (null once it has caught up or closed). */
function holdTableGame(game) {
	held = game;
}
/** The game to read the table from: the held one while there is one, else `live`. Null without a live game. */
function tableGame(live) {
	if (!live) return null;
	return held ?? live;
}
export { tableGame as n, holdTableGame as t };
