import { s as artLanguageNow } from "./art-source-BkYxbMUr.js";
import { i as t } from "./translate-7QrPtBxA.js";
import "./deck-list-model-JTT_Ej7y.js";
// src/view/deck-reason.ts
/**
* The words for why a deck cannot be seated, in the card language. `DeckOption.blockedReason` is the engine's or the deck
* list's own English; the known short verdicts are translated here at presentation time. A legality problem's own
* message (`validateDeck`, free English from the engine) is passed through as it is: localizing those needs structured
* problem codes from the engine, which is deferred (deferred).
*/
function deckReasonText(reason, lang = artLanguageNow()) {
	if (reason === null) return null;
	if (reason === "Not ready yet") return t("deckPicker.reason.notReady", void 0, lang);
	if (reason === "This deck is not legal.") return t("deckPicker.reason.notLegal", void 0, lang);
	if (reason === "Checking this deck…") return t("room.picker.checking", void 0, lang);
	return reason;
}
export { deckReasonText as t };
