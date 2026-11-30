import { T as POOL_CARDS, t as CARDS_BY_ID } from "./pool-H7vPnMc2.js";
import { s as packPictureFor } from "./pack-art-B4J1_eE9.js";
import { o as isCustomCard } from "./custom-content-DgIElML9.js";
import { o as artFor } from "./art-source-BkYxbMUr.js";
import { r as heroArtForIdentity, t as HERO_ART } from "./hero-art-B0d4E6cL.js";
import { a as villainArtFor, t as ART_CATALOG } from "./scenario-art-C13ueZXn.js";
import { i as cardInPacks } from "./game-label-names-Q7auDcyv.js";
// src/art/matchup-pictures.ts
/**
* The picture that stands for a game's villain and each of its heroes: the hero's or scenario's own artwork, else the
* card's scan; for a custom hero or villain, its pack's picture or scan from the game's own packs (#758). Past games'
* covers (`scenes/past-games.ts`) and a shared replay's versus screen (`scenes/replay-versus.ts`, #858) both use it.
*/
/** Each hero's picture by identity, kept while the app runs (finding one walks the pool). */
var heroPictures = /* @__PURE__ */ new Map();
/**
* A hero's picture as its source (the key a DOM screen leases and re-resolves a pack picture by, and its URL), by
* identity card id, or null when there is none.
*/
function heroSourceOf(identityCardId, packs) {
	if (isCustomCard(identityCardId)) {
		const card = cardInPacks(packs, identityCardId);
		return packPictureFor("hero", identityCardId) ?? artFor(card, { kind: "front" });
	}
	if (!heroPictures.has(identityCardId)) {
		const art = heroArtForIdentity(HERO_ART, identityCardId, POOL_CARDS, () => 0);
		heroPictures.set(identityCardId, art ?? artFor(CARDS_BY_ID.get(identityCardId), { kind: "front" }));
	}
	return heroPictures.get(identityCardId) ?? null;
}
/** A hero's picture URL by identity card id, or null: for a consumer that draws it once (Phaser), not a mounted `<img>`. */
function heroPictureOf(identityCardId, packs) {
	return heroSourceOf(identityCardId, packs)?.url ?? null;
}
/** Where the hero is in its own artwork (its `focus.json`), when the art says. */
function heroFocusOf(identityCardId) {
	if (isCustomCard(identityCardId)) return null;
	return heroArtForIdentity(HERO_ART, identityCardId, POOL_CARDS, () => 0)?.focus ?? null;
}
/** A scenario's villain picture as its source (`villainCardId` is the card that pictures it), or null when there is none. */
function villainSourceOf(scenarioId, villainCardId, packs) {
	if (villainCardId && isCustomCard(villainCardId)) {
		const card = cardInPacks(packs, villainCardId);
		return packPictureFor("villain", villainCardId) ?? artFor(card, { kind: "front" });
	}
	return villainArtFor(ART_CATALOG, scenarioId, () => 0) ?? (villainCardId ? artFor(CARDS_BY_ID.get(villainCardId), { kind: "front" }) : null);
}
/** A scenario's villain picture URL, or null: for a consumer that draws it once (Phaser), not a mounted `<img>`. */
function villainPictureOf(scenarioId, villainCardId, packs) {
	return villainSourceOf(scenarioId, villainCardId, packs)?.url ?? null;
}
export { villainSourceOf as a, villainPictureOf as i, heroPictureOf as n, heroSourceOf as r, heroFocusOf as t };
