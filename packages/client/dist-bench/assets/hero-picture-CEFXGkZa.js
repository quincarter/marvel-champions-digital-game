import { o as artFor } from "./art-source-BkYxbMUr.js";
import { r as heroArtForIdentity, t as HERO_ART } from "./hero-art-B0d4E6cL.js";
import { i as isPackArtKey, s as packPictureFor } from "./pack-art-B4J1_eE9.js";
import { T as POOL_CARDS } from "./pool-H7vPnMc2.js";
// src/dom/hero-picture.ts
/** Where the face usually is in a hero picture: the upper third. */
var FACE_FOCUS_Y = .22;
/** Where it usually is on the identity's card scan. */
var SCAN_FOCUS_Y = .3;
/** `identity`'s picture. A hero printed more than once shares the picture filed under any of its identity cards. */
function heroPictureOf(identity, leases, size = "tile", chosen) {
	const picture = chosen !== void 0 ? chosen : identity ? heroArtForIdentity(HERO_ART, identity.id, POOL_CARDS, () => 0) : null;
	if (picture) {
		const focus = picture.focus;
		return {
			src: size === "tile" ? picture.tileUrl ?? picture.url : picture.url,
			cover: focus?.y !== void 0 ? {
				x: focus.x ?? .5,
				y: focus.y,
				centered: true
			} : {
				x: focus?.x ?? .5,
				y: FACE_FOCUS_Y,
				centered: false
			}
		};
	}
	if (!identity) return {
		src: null,
		cover: {
			x: .5,
			y: SCAN_FOCUS_Y
		}
	};
	const held = leases.image(packPictureFor("hero", identity.id) ?? artFor(identity, { kind: "hero" }));
	return {
		src: held.src,
		cover: {
			x: .5,
			y: SCAN_FOCUS_Y
		},
		...held.retry !== void 0 ? { retry: held.retry } : {}
	};
}
/**
* A hero tile's picture where the screen has already chosen which one (Take your seats' art setting: the game's own,
* the card's or a promo; an installed pack's): the tile copy of it, cropped around its focal point (`fallbackY` down when
* the folder names none). A pack picture is held through `leases` and carries its key for a stale blob URL. With none
* chosen the identity's printed scan stands in, as `heroPictureOf` does.
*/
function heroTilePictureOf(chosen, identity, leases, fallbackY = .34) {
	if (chosen) {
		const focus = chosen.focus;
		const cover = focus?.y !== void 0 ? {
			x: focus.x ?? .5,
			y: focus.y,
			centered: true
		} : {
			x: focus?.x ?? .5,
			y: fallbackY,
			centered: false
		};
		if (isPackArtKey(chosen.key)) {
			const held = leases.image(chosen);
			return {
				src: held.src,
				cover,
				...held.retry !== void 0 ? { retry: held.retry } : {}
			};
		}
		return {
			src: chosen.tileUrl ?? chosen.url,
			cover
		};
	}
	if (!identity) return {
		src: null,
		cover: {
			x: .5,
			y: SCAN_FOCUS_Y
		}
	};
	const held = leases.image(artFor(identity, { kind: "hero" }));
	return {
		src: held.src,
		cover: {
			x: .5,
			y: SCAN_FOCUS_Y
		},
		...held.retry !== void 0 ? { retry: held.retry } : {}
	};
}
export { heroTilePictureOf as n, heroPictureOf as t };
