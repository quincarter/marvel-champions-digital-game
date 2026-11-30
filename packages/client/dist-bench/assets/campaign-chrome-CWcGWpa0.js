import "./phaser.esm-BDwlYpnm.js";
import { a as campaignArtboardFor, i as CAMPAIGN_ART, n as heroArtFor, o as campaignCoverFor, s as campaignPageFor, t as HERO_ART } from "./hero-art-B0d4E6cL.js";
import { o as artFor } from "./art-source-BkYxbMUr.js";
import "./src-CjKF1qqL.js";
import { l as isCustomCardCode } from "./packs-Cx7JSjdH.js";
import { t as campaignCardsById } from "./campaign-pool-Ddw6KGNO.js";
import { n as ensureBakedPictureLoaded, r as ensurePictureLoaded, t as coverFit } from "./pictures-WLbUCBA8.js";
import { a as graySlotOf } from "./picture-bake-client-DwJB9Jvy.js";
import { C as currentRenderScale } from "./widgets-BW_6LTr4.js";
import { t as ART_CATALOG } from "./scenario-art-C13ueZXn.js";
import { S as typeRole, _ as signal, a as accent, b as surface, f as ink, o as border } from "./tokens-73oS1jOt.js";
import { d as formFactorFor } from "./layout-DGbpO-ga.js";
import { a as fontFamilyOf, l as textStyle, n as cssOf } from "./theme-Cwdm7LOU.js";
// src/ui/campaign-chrome.ts
/** Heights the canvases draw at: 60px chrome on desktop/tablet ("60px chrome to match Screens - Desktop"), 52 on phone. */
var CAMPAIGN_TOP_BAR = {
	wide: 60,
	phone: 52
};
/** The ink action bar at the bottom: one 62px CTA with its padding. */
var CAMPAIGN_ACTION_BAR = {
	wide: 88,
	phone: 80
};
var isPhoneWidth = (formFactor) => formFactor === "phone" || formFactor === "phoneLandscape";
/** The screen's form factor and the two bar heights it gets. */
function campaignFrame(scene) {
	const { width, height } = scene.scale.gameSize;
	const formFactor = formFactorFor(width, height);
	const phone = isPhoneWidth(formFactor);
	return {
		width,
		height,
		formFactor,
		phone,
		topBar: phone ? CAMPAIGN_TOP_BAR.phone : CAMPAIGN_TOP_BAR.wide,
		actionBar: phone ? CAMPAIGN_ACTION_BAR.phone : CAMPAIGN_ACTION_BAR.wide,
		gutter: phone ? 16 : 24
	};
}
/** Bangers at an arbitrary size — the canvases letter titles well past `typeRole.screenTitle`. */
var bangers = (size, lineHeight = .9) => ({
	...typeRole.barTitle,
	size,
	lineHeight
});
/**
* The yellow caption box: ink border, uppercase italic Public Sans 800 — the narrator's voice
* ("THE ADIRONDACKS. 4 A.M. …"). Returns the objects and the box's rect.
*/
function captionBox(scene, x, y, maxWidth, text, options = {}) {
	const size = options.size ?? 12;
	const pad = 12;
	const label = scene.add.text(x + pad, y + pad * .75, text.toUpperCase(), {
		fontFamily: fontFamilyOf(typeRole.label),
		fontSize: `${size}px`,
		fontStyle: "italic 800",
		color: cssOf(surface.inkOnHue.hex),
		wordWrap: {
			width: maxWidth - 24,
			useAdvancedWrap: true
		},
		lineSpacing: 2
	}).setOrigin(0, 0);
	const rect = {
		x,
		y,
		width: Math.min(maxWidth, label.width + 24),
		height: label.height + pad * 1.5
	};
	const box = scene.add.graphics();
	box.fillStyle(options.ground ?? signal.caution.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
	box.lineStyle(border.object, surface.inkOnHue.hex, 1).strokeRect(rect.x, rect.y, rect.width, rect.height);
	scene.children.bringToTop(label);
	return {
		objects: [box, label],
		rect
	};
}
/** A white speech bubble with a 3px ink border and an offset shadow (C04, C05, C07, C09, C11). */
function speechBubble(scene, x, y, maxWidth, text, options = {}) {
	const size = options.size ?? 14;
	const padX = 16;
	const padY = 12;
	const objects = [];
	const graphics = scene.add.graphics();
	objects.push(graphics);
	let top = y + padY;
	let speaker = null;
	if (options.speaker) {
		speaker = scene.add.text(x + padX, top, options.speaker.toUpperCase(), textStyle(typeRole.label, accent.heroRed.hex)).setLetterSpacing(1.2);
		objects.push(speaker);
		top += speaker.height + 4;
	}
	const body = scene.add.text(x + padX, top, text, {
		fontFamily: fontFamilyOf(typeRole.emphasis),
		fontSize: `${size}px`,
		fontStyle: "700",
		color: cssOf(surface.ink.hex),
		wordWrap: {
			width: maxWidth - 32,
			useAdvancedWrap: true
		},
		lineSpacing: 3
	});
	objects.push(body);
	const contentWidth = Math.max(body.width, speaker?.width ?? 0);
	const rect = {
		x,
		y,
		width: Math.min(maxWidth, contentWidth + 32),
		height: top - y + body.height + padY
	};
	const radius = Math.min(16, rect.height / 2);
	const pointer = options.pointAt ? pointerTail(rect, radius, options.pointAt) : null;
	const shadow = options.shadow ?? surface.ink.hex;
	graphics.fillStyle(shadow, 1).fillRoundedRect(rect.x + 5, rect.y + 5, rect.width, rect.height, radius);
	if (pointer) {
		const [a, b, tip] = pointer;
		graphics.fillTriangle(a.x + 5, a.y + 5, b.x + 5, b.y + 5, tip.x + 5, tip.y + 5);
		graphics.lineStyle(border.object * 2, surface.ink.hex, 1).strokeTriangle(a.x, a.y, b.x, b.y, tip.x, tip.y);
	}
	graphics.fillStyle(surface.card.hex, 1).fillRoundedRect(rect.x, rect.y, rect.width, rect.height, radius);
	graphics.lineStyle(border.object, surface.ink.hex, 1).strokeRoundedRect(rect.x, rect.y, rect.width, rect.height, radius);
	if (pointer) {
		const [a, b, tip] = pointer;
		graphics.fillStyle(surface.card.hex, 1).fillTriangle(a.x, a.y, b.x, b.y, tip.x, tip.y);
	} else if (options.tail === "left") {
		const ty = rect.y + Math.min(rect.height / 2, 22);
		graphics.fillStyle(surface.card.hex, 1).fillTriangle(rect.x + 2, ty - 8, rect.x + 2, ty + 8, rect.x - 12, ty);
		graphics.lineStyle(border.object, surface.ink.hex, 1).lineBetween(rect.x, ty - 8, rect.x - 12, ty);
		graphics.lineBetween(rect.x - 12, ty, rect.x, ty + 8);
	} else if (options.tail === "bottom") {
		const tx = rect.x + Math.min(rect.width * .3, 60);
		const by = rect.y + rect.height;
		graphics.fillStyle(surface.card.hex, 1).fillTriangle(tx - 8, by - 2, tx + 8, by - 2, tx - 2, by + 12);
		graphics.lineStyle(border.object, surface.ink.hex, 1).lineBetween(tx - 8, by, tx - 2, by + 12);
		graphics.lineBetween(tx - 2, by + 12, tx + 8, by);
	}
	return {
		objects,
		rect
	};
}
/**
* A pointing tail's triangle for `speechBubble`'s `pointAt`: its base on the bubble's edge facing `target`, slid
* along that edge clear of the rounded corners (a base on a curve can't join the outline cleanly) and sunk a few
* pixels inside so its fill can open the border; its tip just short of `target`. Null when the target is inside or
* touching the bubble.
*/
function pointerTail(rect, radius, target) {
	const half = 10;
	const inset = 6;
	const cx = rect.x + rect.width / 2;
	const cy = rect.y + rect.height / 2;
	const dx = target.x - cx;
	const dy = target.y - cy;
	const tx = Math.abs(dx) > 1e-6 ? rect.width / 2 / Math.abs(dx) : Infinity;
	const ty = Math.abs(dy) > 1e-6 ? rect.height / 2 / Math.abs(dy) : Infinity;
	const t = Math.min(tx, ty);
	if (!Number.isFinite(t) || t >= 1) return null;
	const clampTo = (lo, hi, v) => lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v));
	const keep = radius + half + 4;
	let base;
	let inward;
	if (ty <= tx) {
		const edgeY = dy > 0 ? rect.y + rect.height : rect.y;
		base = {
			x: clampTo(rect.x + keep, rect.x + rect.width - keep, cx + dx * t),
			y: edgeY
		};
		inward = {
			x: 0,
			y: dy > 0 ? -1 : 1
		};
	} else {
		base = {
			x: dx > 0 ? rect.x + rect.width : rect.x,
			y: clampTo(rect.y + keep, rect.y + rect.height - keep, cy + dy * t)
		};
		inward = {
			x: dx > 0 ? -1 : 1,
			y: 0
		};
	}
	const distance = Math.hypot(target.x - base.x, target.y - base.y);
	if (distance < 16) return null;
	const ux = (target.x - base.x) / distance;
	const uy = (target.y - base.y) / distance;
	const tip = {
		x: target.x - ux * 4,
		y: target.y - uy * 4
	};
	const along = {
		x: Math.abs(inward.y),
		y: Math.abs(inward.x)
	};
	const sunk = {
		x: base.x + inward.x * inset,
		y: base.y + inward.y * inset
	};
	return [
		{
			x: sunk.x - along.x * half,
			y: sunk.y - along.y * half
		},
		{
			x: sunk.x + along.x * half,
			y: sunk.y + along.y * half
		},
		tip
	];
}
/** The design's "Panel art: …" placeholder: a small picture glyph over a centered note. */
function artNote(scene, rect, note, onInk = false) {
	const color = onInk ? surface.paper.hex : surface.ink.hex;
	const cx = rect.x + rect.width / 2;
	const cy = rect.y + rect.height / 2;
	const g = scene.add.graphics();
	g.lineStyle(2, color, .55).strokeRoundedRect(cx - 12, cy - 30, 24, 22, 3);
	g.fillStyle(color, .55).fillCircle(cx - 5, cy - 23, 2.5);
	g.lineBetween(cx - 10, cy - 11, cx - 2, cy - 18);
	g.lineBetween(cx - 2, cy - 18, cx + 10, cy - 11);
	return [g, scene.add.text(cx, cy + 4, note, {
		...textStyle(typeRole.body, color, ink.secondary),
		fontSize: "13px",
		align: "center"
	}).setOrigin(.5, 0).setWordWrapWidth(Math.max(80, rect.width - 24))];
}
/** A villain's picture for a campaign node's scenario (`art/scenarios/<id>/villain.*`), or null. */
function villainPicture(scenarioId) {
	return ART_CATALOG.scenarios.get(scenarioId)?.villain[0] ?? null;
}
/** A campaign story panel's picture (`art/campaigns/<campaignId>/artboards/<name>.*`), the first variant so redraws don't flicker. */
function artboardPicture(campaignId, name) {
	return campaignArtboardFor(CAMPAIGN_ART, campaignId, name, () => 0);
}
/** A box's own cover art (`art/campaigns/<campaignId>/cover.*`), or null for a box that hasn't shipped one yet. */
function campaignCoverPicture(campaignId) {
	return campaignCoverFor(CAMPAIGN_ART, campaignId);
}
/** A comic page's full art (`art/campaigns/<campaignId>/pages/<file>.*`), by `ComicPage.file`. */
function campaignPagePicture(campaignId, file) {
	return campaignPageFor(CAMPAIGN_ART, campaignId, file);
}
/**
* A hero's picture by identity card id (`art/heroes/<id>-*`), always the first variant so redraws don't flicker. A
* custom (Mod Store) hero has no such picture: it shows its identity card's hero side, from the installed pack or the
* copy a campaign run carries (#978).
*/
function heroPicture(identityId) {
	const art = heroArtFor(HERO_ART, identityId, () => 0);
	if (art || !isCustomCardCode(identityId)) return art;
	return artFor(campaignCardsById().get(identityId), { kind: "hero" });
}
/**
* Draws `picture` cover-fitted into `rect` (cropped, never stretched). `focusY` is the vertical focal point, 0 top
* to 1 bottom (`focusX` the horizontal one, 0 left to 1 right) — portraits want faces (0.15), not belts. Returns null while the picture loads; `onReady` fires once it
* has, and the caller redraws.
*/
function drawPicture(scene, picture, rect, onReady, options = {}) {
	if (!picture || rect.width <= 0 || rect.height <= 0) return null;
	const key = loadDrawn(scene, picture, rect, onReady, options.grayscale ?? false, options.scaleToSlot ?? false);
	if (!key) return null;
	const source = scene.textures.get(key).getSourceImage();
	const fit = coverFit(source, rect, picture.focus);
	const focusY = options.focusY ?? .5;
	const cropY = picture.focus?.y !== void 0 ? fit.cropY : Math.max(0, Math.min(source.height - fit.cropHeight, (source.height - fit.cropHeight) * focusY));
	const cropX = picture.focus?.x !== void 0 ? fit.cropX : (source.width - fit.cropWidth) * (options.focusX ?? .5);
	return scene.add.image(rect.x - cropX * fit.scale, rect.y - cropY * fit.scale, key).setOrigin(0, 0).setScale(fit.scale).setCrop(cropX, cropY, fit.cropWidth, fit.cropHeight).setAlpha(options.alpha ?? 1);
}
/** What `drawPicture` loads: the full picture, or a copy baked for the slot when gray or asked to scale. */
function loadDrawn(scene, picture, rect, onReady, grayscale, scaleToSlot) {
	if (!grayscale && !scaleToSlot) return ensurePictureLoaded(scene, picture, onReady);
	return ensureBakedPictureLoaded(scene, picture, graySlotOf(rect, currentRenderScale()), grayscale, onReady);
}
export { campaignFrame as a, drawPicture as c, speechBubble as d, villainPicture as f, campaignCoverPicture as i, heroPicture as l, artboardPicture as n, campaignPagePicture as o, bangers as r, captionBox as s, artNote as t, isPhoneWidth as u };
