import { t as CAMPAIGNS } from "./src-DScCXzM6.js";
import { Bt as frozenNonCampaignCardsOf, dt as legacyDeckFreezeOptIn, ut as rolledBackRecord, zt as deckFreezePolicyOf } from "./session-DZB5jeGQ.js";
// src/scenes/campaign/shared/read-only-record.ts
/**
* What a screen reads of a run before it has decided to write anything: the record as a fresh Briefing visit would recompose from, looked at
* in memory, and whether a seat's deck is frozen. Deck edit and Frozen deck share this derivation, so opening a frozen deck (or backing out,
* or an invalid seat) never touches storage: only an actual editing path discards a composed attempt or folds the legacy opt-in into the run.
*/
/** `record` with a composed-but-unplayed attempt looked past (its snapshot's seats and position); nothing is written. */
function viewWithoutAttempt(record) {
	return record.attempt ? rolledBackRecord(record) : record;
}
/** Whether the seat has opted into the optional freeze, in the run or (for a save from before) in the legacy key. */
function freezeOptedInOf(service, view, seatNumber) {
	return deckFreezePolicyOf(view.campaignId) === "optional" && (service.isDeckFreezeOptedIn(view, seatNumber) || legacyDeckFreezeOptIn(view.id, seatNumber));
}
/** The seat's frozen non-campaign cards (the deck is frozen), or null: read-only, from the in-memory view. */
function frozenCardsOf(service, view, seatNumber) {
	const definition = CAMPAIGNS[view.campaignId];
	if (!definition) return null;
	return frozenNonCampaignCardsOf(definition, view, seatNumber, freezeOptedInOf(service, view, seatNumber));
}
export { viewWithoutAttempt as n, frozenCardsOf as t };
