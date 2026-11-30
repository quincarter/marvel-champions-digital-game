import "./translate-7QrPtBxA.js";
import "./pictures-WLbUCBA8.js";
import { S as typeRole, _ as signal, a as accent, b as surface, f as ink } from "./tokens-73oS1jOt.js";
import { o as cardFaces } from "./lazy-text-Co7sUOnp.js";
import { n as isDesktopType } from "./desktop-type-DeH1_BYe.js";
import { i as faceFontOf, n as cssOf, r as currentTextResolution } from "./theme-Cwdm7LOU.js";
import { t as CAPTION_FLOOR } from "./widgets-BW_6LTr4.js";
import "./virtual-list-dESazUIb.js";
import "./phaser.esm-BDwlYpnm.js";
import "./keys-cAzz-xfx.js";
import "./tap-Dadqy6dX.js";
import "./chip-layout--ZqKBO8k.js";
// src/scenes/roster-panel.ts
/** The baked face of `renderArtThumb`, as a spec: `fit` "contain" keeps a whole card visible instead of cropping it. */
function artThumbSpec(rect, artUrl, focusY = .2, fit = "cover", focus) {
	return {
		...shelfCardSpec(rect, {
			artUrl,
			artFit: fit,
			titleRole: typeRole.label,
			title: "",
			subtitle: "",
			blockedBy: null,
			warning: null,
			tag: null,
			selected: false,
			...focus ? { artFocus: focus } : {}
		}),
		artFocusY: focusY,
		artOnly: true
	};
}
/**
* Just a picture, cover-cropped into `rect` with a thin border: the shelf card's art window on its own, baked the
* same way (`CardFaceSpec.artOnly`), so a long list of thumbnails never decodes full-size hero art on the main
* thread. Until the face arrives it is a parchment placeholder; a caller redraws on `cardFaces(scene).onBaked`.
*/
function renderArtThumb(scene, rect, artUrl, focusY = .2, focus, fit = "cover") {
	const faces = cardFaces(scene);
	const spec = artThumbSpec(rect, artUrl, focusY, fit, focus);
	const key = faces.request(spec);
	if (key) {
		const image = scene.add.image(rect.x, rect.y, key).setOrigin(0, 0).setDisplaySize(rect.width, rect.height);
		faces.hold(key, image);
		return image;
	}
	const placeholder = scene.add.graphics();
	placeholder.fillStyle(surface.parchment.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
	placeholder.lineStyle(1.5, surface.ink.hex, ink.label).strokeRect(rect.x + .75, rect.y + .75, rect.width - 1.5, rect.height - 1.5);
	return placeholder;
}
/**
* `renderArtThumb` for a row that stays drawn while its art bakes: the row calls `refresh` on
* `cardFaces(scene).onBaked` (`McVirtualList#refreshRows`) rather than being redrawn around the new picture.
*/
function renderLiveArtThumb(scene, rect, artUrl, focusY = .2, fit = "cover", focus) {
	const thumb = renderArtThumb(scene, rect, artUrl, focusY, focus, fit);
	if (thumb.type === "Image") return {
		object: thumb,
		refresh: () => void 0
	};
	const holder = scene.add.container(0, 0, [thumb]);
	let waiting = true;
	const refresh = () => {
		if (!waiting) return;
		const faces = cardFaces(scene);
		const key = faces.request(artThumbSpec(rect, artUrl, focusY, fit, focus));
		if (!key) return;
		waiting = false;
		const image = scene.add.image(rect.x, rect.y, key).setOrigin(0, 0).setDisplaySize(rect.width, rect.height);
		faces.hold(key, image);
		holder.removeAll(true).add(image);
	};
	return {
		object: holder,
		refresh
	};
}
/** `renderShelfCard`'s options as the plain-data face spec the baker paints. */
function shelfCardSpec(rect, options) {
	const dim = options.blockedBy ? ink.illegal : 1;
	return {
		width: rect.width,
		height: rect.height,
		resolution: currentTextResolution(),
		desktop: isDesktopType(),
		artUrl: options.artUrl === null ? null : new URL(options.artUrl, document.baseURI).href,
		...options.artFallbackUrl ? { artFallbackUrl: new URL(options.artFallbackUrl, document.baseURI).href } : {},
		artFit: options.artFit ?? "cover",
		artFocusY: options.artFocusY ?? .34,
		...options.artFocus ? { artFocus: options.artFocus } : {},
		dim,
		title: options.title,
		titleFont: faceFontOf(options.titleRole),
		subtitle: options.warning ?? options.subtitle,
		subtitleFont: faceFontOf(typeRole.label),
		subtitleFitStart: typeRole.rowTitle.size,
		subtitleColor: cssOf(options.warning ? signal.caution.hex : surface.ink.hex),
		subtitleAlpha: options.warning ? 1 : ink.label * dim,
		...options.subtitleLines === 2 ? { subtitleLines: 2 } : {},
		stamps: (options.stamps ?? []).map((stamp) => ({
			label: stamp.label,
			fill: cssOf(stamp.fill),
			ink: cssOf(stamp.ink)
		})),
		stampFont: faceFontOf(typeRole.stamp),
		tag: options.tag,
		tagFont: faceFontOf(typeRole.label),
		selected: options.selected,
		blocked: options.blockedBy !== null,
		captionFloor: CAPTION_FLOOR,
		colors: {
			card: cssOf(surface.card.hex),
			parchment: cssOf(surface.parchment.hex),
			ink: cssOf(surface.ink.hex),
			heroRed: cssOf(accent.heroRed.hex),
			paper: cssOf(surface.paper.hex)
		},
		inkLabel: ink.label
	};
}
export { renderLiveArtThumb as n, artThumbSpec as t };
