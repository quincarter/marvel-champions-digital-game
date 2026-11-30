import { o as artFor } from "./art-source-BkYxbMUr.js";
import { o as promoFaceArt } from "./earned-items-BY3HUmF8.js";
// src/view/hero-art-choice.ts
/** The choices' names as catalog keys (#390), shared by Take your seats and Settings ▸ Cards. */
var HERO_ART_KEYS = {
	game: "seats.heroArt.game",
	card: "seats.heroArt.card",
	promo: "seats.heroArt.promo"
};
/** Whether Promo art is on offer: a hero's promo is earned and promo art is on. A villain's or event's is no tile's. */
var heroPromoShown = (earnedSets, promoArtOn) => promoArtOn && earnedSets.some(({ earn }) => earn.kind === "heroWins");
/** The choices on offer. */
var heroArtChoicesOf = (promoShown) => promoShown ? [
	"game",
	"card",
	"promo"
] : ["game", "card"];
/** The choice in force: Promo art left saved while it is not on offer reads as Game art. */
var heroArtInForce = (saved, promoShown) => heroArtChoicesOf(promoShown).includes(saved) ? saved : "game";
/** The choice a press of the art button moves to. */
function nextHeroArt(saved, promoShown) {
	const choices = heroArtChoicesOf(promoShown);
	return choices[(choices.indexOf(heroArtInForce(saved, promoShown)) + 1) % choices.length];
}
/** A card picture as a tile's picture. */
var tilePicture = (art) => ({
	key: `tile:${art.key}`,
	url: art.url
});
/**
* The tile's picture for a hero, or null for the game art. Card art is the card as it is drawn in play, so a promo in
* use shows there too. Promo art is the hero's promo in use, else its first earned printing; a hero with none earned
* keeps the game art.
*/
function heroTilePicture(choice, identity, earnedSets, inUse) {
	if (!identity) return null;
	if (choice === "card") {
		const art = artFor(identity, { kind: "hero" });
		return art ? tilePicture(art) : null;
	}
	if (choice !== "promo") return null;
	const own = earnedSets.filter(({ earn }) => earn.kind === "heroWins" && earn.identityCardId === identity.id);
	const set = own.find((one) => inUse.includes(one.id)) ?? own[0];
	return set ? tilePicture(promoFaceArt(set, set.faces[0])) : null;
}
export { heroTilePicture as a, heroPromoShown as i, heroArtChoicesOf as n, nextHeroArt as o, heroArtInForce as r, HERO_ART_KEYS as t };
