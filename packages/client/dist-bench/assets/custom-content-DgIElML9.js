import "./src-CjKF1qqL.js";
import { l as isCustomCardCode } from "./packs-Cx7JSjdH.js";
import { i as t } from "./translate-7QrPtBxA.js";
// src/view/custom-content.ts
/**
* What marks content from an installed custom pack (docs/custom-content-packs.md §7.4, §11.6): the small "Custom" badge a
* tile carries, and the one rule that keeps such a deck off MarvelCDB export. Pure functions of card codes, so the
* screens ask these rather than each testing for `x.` themselves.
*/
/** The badge's words: a text label, never color alone. "MOD PACK", the owner's pick (issue #734). */
var CUSTOM_BADGE = "MOD PACK";
/** The badge in the current language ("MOD PACK", "PACK MOD"). */
var customBadge = () => t("custom.badge");
/** Why a deck with custom cards cannot be exported (the button's `reason`). */
var CUSTOM_EXPORT_REASON = "This deck has custom pack cards, which MarvelCDB does not know.";
/** Whether a card code belongs to an installed custom pack. */
var isCustomCard = (code) => isCustomCardCode(code);
/** A deck that names a custom pack's hero or any of its cards. */
function deckUsesCustomCards(deck) {
	return isCustomCardCode(deck.identityCardId) || deck.cards.some((entry) => isCustomCardCode(entry.cardId));
}
/** The badge a deck's tile carries: for a deck with a custom hero or custom cards, else null. */
function customBadgeOf(deck) {
	return deckUsesCustomCards(deck) ? CUSTOM_BADGE : null;
}
/** The badge for a lone card or hero identity. */
var customCardBadgeOf = (code) => isCustomCardCode(code) ? CUSTOM_BADGE : null;
/** Whether a deck may be offered to MarvelCDB export (§7.4): not with any custom card in it. */
var canExportToMarvelCdb = (deck) => !deckUsesCustomCards(deck);
export { customCardBadgeOf as a, customBadgeOf as i, canExportToMarvelCdb as n, isCustomCard as o, customBadge as r, CUSTOM_EXPORT_REASON as t };
