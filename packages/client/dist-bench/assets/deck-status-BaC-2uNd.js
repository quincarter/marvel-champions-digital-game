import { n as NOT_LEGAL_REASON, r as NOT_READY_REASON, t as CHECKING_REASON } from "./deck-list-model-JTT_Ej7y.js";
import { i as t } from "./translate-7QrPtBxA.js";
// src/view/deck-status.ts
/**
* One `DeckOption` (`view/deck-list-model.ts`) reduced to what the Decks
* screen's status chip shows: a short label and which of the design's signal
* hues it reads in. Every fact behind it — legal, seatable, unscripted, pool
* moved — already came from the engine (`validateDeck`/`unscriptedCards`);
* this only picks the words and the tone, never a rule.
*/
var REASON_KEYS = {
	[NOT_READY_REASON]: "deckStatus.notReady",
	[CHECKING_REASON]: "deckStatus.checkingDeck",
	[NOT_LEGAL_REASON]: "deckStatus.notLegal"
};
/**
* Priority order when more than one is true: illegal is the only one that
* blocks *editing* meaningfully being about something else, then unscripted
* (legal but this build can't play it yet), then a pool-version change worth
* flagging even on an otherwise-fine deck, then plain legal.
*/
function deckStatusOf(option, lang = "en") {
	if (option.checking) return {
		text: t("deckStatus.checking", void 0, lang),
		tone: "poolChanged"
	};
	if (option.blockedReason === "Not ready yet") return {
		text: reasonLabelOf(NOT_READY_REASON, lang),
		tone: "illegal"
	};
	if (!option.legal) return {
		text: t("deckStatus.illegal", void 0, lang),
		tone: "illegal"
	};
	if (option.unscripted.length > 0) return {
		text: t("deckStatus.partly", void 0, lang),
		tone: "unscripted"
	};
	if (option.poolChanged) return {
		text: t("deckStatus.poolChanged", void 0, lang),
		tone: "poolChanged"
	};
	return {
		text: t("deckStatus.legal", void 0, lang),
		tone: "legal"
	};
}
/** The short tag a blocked hero tile on Take your seats wears: "NOT READY" for a not-ready hero, else "AT THE TABLE" (a duplicate hero). */
/**
* A deck's blocked reason in the player's language, for display only: the canonical English reasons
* (`NOT_READY_REASON`, the checking and not-legal fallbacks) stay the values code compares. Any other reason (an
* engine legality message, a lock caption already worded by its own catalog) passes through as it is.
*/
function reasonLabelOf(reason, lang = "en") {
	const key = REASON_KEYS[reason];
	return key ? t(key, void 0, lang) : reason;
}
var blockedTagOf = (blockedBy) => blockedBy === "Not ready yet" ? t("seats.notReadyTag") : t("seats.atTableTag");
export { deckStatusOf as n, reasonLabelOf as r, blockedTagOf as t };
