import { o as artFor } from "./art-source-BkYxbMUr.js";
import { t as campaignCardsById } from "./campaign-pool-Ddw6KGNO.js";
import { t as heroPictureOf } from "./hero-picture-CEFXGkZa.js";
// src/scenes/campaign/briefing/pictures.ts
var FACE = {
	x: .5,
	y: .15
};
/** The crop of a picture whose focus may be set: faces sit in the upper part. */
function coverOf(focus) {
	return focus?.y !== void 0 ? {
		x: focus.x ?? .5,
		y: focus.y,
		centered: true
	} : {
		x: focus?.x ?? .5,
		y: FACE.y
	};
}
/** A card scan (the front), `missing` in its place while it loads or when there is none. */
function cardPicture(leases, cardId, missing) {
	const held = leases.image(artFor(campaignCardsById().get(cardId), { kind: "front" }));
	return {
		src: held.src,
		missing,
		...held.retry !== void 0 ? { retry: held.retry } : {}
	};
}
/** A picture with a source key (a box cover, a villain), cropped toward the face; null when there is none. */
function sourcePicture(leases, source, cover) {
	const held = leases.image(source);
	if (held.src === null) return null;
	return {
		src: held.src,
		cover: cover ?? coverOf(source?.focus),
		...held.retry !== void 0 ? { retry: held.retry } : {}
	};
}
/** A hero face for the seat header and the speaker, cropped toward the face; null for an identity with none. */
function heroFace(leases, identityId) {
	const hero = heroPictureOf(campaignCardsById().get(identityId), leases);
	if (hero.src === null) return null;
	return {
		src: hero.src,
		cover: hero.cover,
		...hero.retry !== void 0 ? { retry: hero.retry } : {}
	};
}
export { sourcePicture as i, coverOf as n, heroFace as r, cardPicture as t };
