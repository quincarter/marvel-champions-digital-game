import { r as ensurePictureLoaded } from "./pictures-WLbUCBA8.js";
import { S as typeRole, _ as signal, a as accent, b as surface } from "./tokens-73oS1jOt.js";
import { d as teamUpBlurbFor, l as ringLabel } from "./team-up-model-BZr7LaEb.js";
import { l as textStyle } from "./theme-Cwdm7LOU.js";
import { h as fitWrapped } from "./widgets-BW_6LTr4.js";
import { t as badgeLabelRect } from "./team-up-layout-DEujMxPe.js";
import { i as badgeFocusFor, l as badgeCropRect } from "./team-up-art-DvWSinwI.js";
// src/scenes/board/team-up-badge.ts
var RING_WIDTH = 3;
var LABEL_DEPTH = 900;
/** The edge of the baked square: at least twice the largest circle's diameter, so it is only ever scaled down a little. */
var BAKED_SIZE = 128;
/**
* The closeup, cropped to a square (the whole picture centered, unless `art/team-up-art.ts#badgeFocusFor` says
* otherwise for this pair, or `square` when given) and downscaled by halves into its own small texture, once per
* picture, size and crop. Returns that texture's key.
*/
function bakedBadge(scene, key, source, bakedSize = BAKED_SIZE, disc = false, square) {
	const cropTag = square ? `:${[
		square.x,
		square.y,
		square.width
	].map(Math.round).join(",")}` : "";
	const bakedKey = `${key}:badge:${bakedSize}${disc ? ":disc" : ""}${cropTag}`;
	if (scene.textures.exists(bakedKey)) return bakedKey;
	const image = scene.textures.get(key).getSourceImage();
	const crop = square ?? badgeCropRect(source, badgeFocusFor(key));
	const side = crop.width;
	let size = Math.round(side);
	let canvas = document.createElement("canvas");
	canvas.width = canvas.height = size;
	canvas.getContext("2d").drawImage(image, crop.x, crop.y, side, side, 0, 0, size, size);
	while (size > bakedSize) {
		const next = Math.max(bakedSize, Math.round(size / 2));
		const half = document.createElement("canvas");
		half.width = half.height = next;
		const context = half.getContext("2d");
		context.imageSmoothingQuality = "high";
		context.drawImage(canvas, 0, 0, size, size, 0, 0, next, next);
		canvas = half;
		size = next;
	}
	if (disc) {
		const round = document.createElement("canvas");
		round.width = round.height = size;
		const context = round.getContext("2d");
		context.beginPath();
		context.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
		context.clip();
		context.drawImage(canvas, 0, 0);
		canvas = round;
	}
	scene.textures.addCanvas(bakedKey, canvas);
	return bakedKey;
}
/**
* The closeup alone, in a circle on an ink ground, with the accent ring: what a ring is made of, and what the seat
* screens' Team-Up pill wears. Nothing is interactive; `onReady` fires once a closeup still loading arrives.
*/
function drawRingImage(scene, slot, picture, _masks, onReady, quiet = false) {
	scene.add.graphics().fillStyle(quiet ? surface.paper.hex : surface.ink.hex, 1).fillCircle(slot.cx, slot.cy, slot.radius);
	const key = ensurePictureLoaded(scene, picture, onReady);
	if (key) {
		const source = scene.textures.get(key).getSourceImage();
		const box = {
			x: slot.cx - slot.radius,
			y: slot.cy - slot.radius,
			width: slot.radius * 2,
			height: slot.radius * 2
		};
		const baked = bakedBadge(scene, key, source, BAKED_SIZE, true);
		const image = scene.add.image(box.x, box.y, baked).setOrigin(0, 0).setDisplaySize(box.width, box.height);
		if (quiet) image.setTint(13684944).setAlpha(.8);
	}
	const ring = scene.add.graphics();
	ring.lineStyle(RING_WIDTH, accent.heroRed.hex, quiet ? .75 : 1);
	if (quiet) strokeDashedCircle(ring, slot.cx, slot.cy, slot.radius - RING_WIDTH / 2);
	else ring.strokeCircle(slot.cx, slot.cy, slot.radius - RING_WIDTH / 2);
}
/** A circle drawn as evenly spaced arcs with gaps: the quiet ring, the same size and place as the solid one. */
function strokeDashedCircle(g, cx, cy, r) {
	const dashes = 12;
	const step = Math.PI * 2 / dashes;
	for (let i = 0; i < dashes; i++) {
		g.beginPath();
		g.arc(cx, cy, r, i * step, i * step + step * .58);
		g.strokePath();
	}
}
/**
* The caution-yellow blurb ("Team-Up: needs hero form") for the seat whose alter-ego is up while its partner is
* present. A chip in the app's caution yellow with ink text on one line: the short wording ("Team-Up:
* hero form") when the full sentence does not fit, then two lines in a very narrow chip, never clipped.
* Returns the height it took.
*/
function drawTeamUpBlurb(scene, x, y, width, dim = 1) {
	const inner = Math.max(40, width - 10);
	const style = textStyle(typeRole.label, surface.ink.hex, dim);
	const text = scene.add.text(x + 5, y + 3, "X", style).setLetterSpacing(0);
	text.setText(teamUpBlurbFor((candidate) => (text.setText(candidate.toUpperCase()), text.width <= inner)));
	text.setText(text.text.toUpperCase());
	text.setFontSize(typeRole.label.size);
	if (text.width > inner) fitWrapped(text, inner, 2, typeRole.label.size);
	const height = Math.ceil(text.height) + 6;
	const chip = scene.add.graphics();
	chip.fillStyle(signal.caution.hex, dim).fillRect(x, y, width, height);
	chip.lineStyle(2, surface.ink.hex, dim).strokeRect(x, y, width, height);
	scene.children.moveBelow(chip, text);
	return height;
}
/**
* One ring: the closeup in a circle with the accent ring, a hover label, and a click target. The label is always
* built and only shown or hidden: a hover must never redraw the board, because the redraw rebuilds this very hit
* zone, and a click that follows the hover instantly would land on the destroyed one.
*/
function drawTeamUpRing(scene, slot, badge, options) {
	const viewport = scene.scale.gameSize;
	drawRingImage(scene, slot, badge.picture, options.masks, options.onReady, !badge.playable);
	const text = scene.add.text(0, 0, ringLabel(badge), textStyle(typeRole.label, surface.paper.hex)).setPadding(8, 5, 8, 5).setName(`teamUpRingLabel:${slot.key}`).setDepth(901);
	const rect = badgeLabelRect(slot, {
		width: text.width,
		height: text.height
	}, viewport);
	text.setPosition(rect.x, rect.y);
	const plate = scene.add.graphics().setDepth(LABEL_DEPTH).fillStyle(surface.ink.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height).lineStyle(2, surface.paper.hex, 1).strokeRect(rect.x, rect.y, rect.width, rect.height);
	const showLabel = (visible) => {
		text.setVisible(visible);
		plate.setVisible(visible);
	};
	showLabel(options.hoverId === slot.key);
	const hit = Math.max(slot.radius * 2, 32);
	options.onFocusRect?.(badge.key, {
		x: slot.cx - slot.radius - 2,
		y: slot.cy - slot.radius - 2,
		width: slot.radius * 2 + 4,
		height: slot.radius * 2 + 4
	});
	scene.add.zone(slot.cx - hit / 2, slot.cy - hit / 2, hit, hit).setOrigin(0, 0).setName(`teamUpRing:${slot.key}`).setInteractive({ useHandCursor: true }).on("pointerover", (pointer) => {
		if (pointer.wasTouch) return;
		showLabel(true);
		options.onHover(slot.key);
	}).on("pointerout", () => {
		showLabel(false);
		options.onHover(null);
	}).on("pointerdown", () => {
		showLabel(false);
		options.onOpen(badge.key);
	});
}
export { drawTeamUpBlurb as n, drawTeamUpRing as r, bakedBadge as t };
