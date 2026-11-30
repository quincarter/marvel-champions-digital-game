// src/view/global-ask.ts
var GLOBAL_ASK_TITLE = "Share your results?";
var GLOBAL_ASK_BODY = "Share your finished games to build win rates for everyone? This sends the villain, modular sets, difficulty, heroes, aspects, the cards in your deck, the result and why a game was lost. It sends no name, account or device, and nothing from games you have already finished. You can change this in Settings.";
var GLOBAL_ASK_BUTTONS = {
	share: "Share",
	decline: "No thanks"
};
var askAnswerAllowed = (openedAt, now) => now - openedAt >= 400;
/**
* Whether the one-time ask is due: only once the player has finished a game, never after an answer, and never in a
* visit where the sync question was put (one question at a time).
*/
function shouldAskGlobal(inputs) {
	return inputs.consent === "unset" && inputs.finishedGames > 0 && !inputs.syncAskedThisVisit;
}
export { shouldAskGlobal as a, askAnswerAllowed as i, GLOBAL_ASK_BUTTONS as n, GLOBAL_ASK_TITLE as r, GLOBAL_ASK_BODY as t };
