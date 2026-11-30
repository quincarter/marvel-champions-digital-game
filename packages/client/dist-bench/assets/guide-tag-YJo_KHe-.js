import "./phaser.esm-BDwlYpnm.js";
import { S as typeRole, b as surface, o as border, u as guideTag } from "./tokens-73oS1jOt.js";
import { l as textStyle } from "./theme-Cwdm7LOU.js";
import { o as skipEntrance } from "./transitions-BhnwY3dE.js";
// src/ui/guide-tag.ts
var LABEL = {
	tryThis: "TRY THIS",
	guidePick: "GUIDE PICK"
};
var STAMP_TYPE = {
	...typeRole.label,
	size: 10
};
var McGuideTag = class {
	#box;
	#label;
	#scene;
	#variant;
	constructor(scene, variant = "tryThis") {
		this.#scene = scene;
		this.#variant = variant;
		this.#box = scene.add.graphics();
		this.#label = scene.add.text(0, 0, LABEL[variant], textStyle(STAMP_TYPE, surface.inkOnHue.hex)).setOrigin(.5, .5).setVisible(false);
		this.#box.setVisible(false);
	}
	setVariant(variant) {
		if (this.#variant === variant) return;
		this.#variant = variant;
		this.#label.setText(LABEL[variant]);
	}
	get variant() {
		return this.#variant;
	}
	/** Repositions the stamp centered on `targetRect`'s top edge — straddling it, the way a real stamp sits on a
	* card's corner. Safe to call every draw: it only ever moves existing objects, never rebuilds them. */
	update(targetRect) {
		this.moveTo(targetRect);
		this.#scene.children.bringToTop(this.#box);
		this.#scene.children.bringToTop(this.#label);
	}
	/** `update`, keeping the stamp's place in the display list: a glide's frames on the board, where the rail and the
	* callout sit above it. */
	/** The box the stamp fills while it sits on `targetRect` (what a panel over the canvas leaves open to show it). */
	rectOn(targetRect) {
		const { height, pad } = guideTag;
		const width = this.#label.width + pad * 2;
		return {
			x: targetRect.x + targetRect.width / 2 - width / 2,
			y: targetRect.y - height / 2,
			width,
			height
		};
	}
	moveTo(targetRect) {
		const { fill } = guideTag;
		const { x, y, width, height } = this.rectOn(targetRect);
		this.#box.clear().setVisible(true).fillStyle(fill.hex, 1).fillRect(x, y, width, height).lineStyle(border.object, surface.inkOnHue.hex, 1).strokeRect(x, y, width, height);
		this.#label.setPosition(x + width / 2, y + height / 2).setVisible(true);
	}
	setAlpha(alpha) {
		this.#box.setAlpha(alpha);
		this.#label.setAlpha(alpha);
	}
	/** Keeps the stamp out of its sheet's entrance, which would fight a glide over its position. */
	skipEntrance() {
		skipEntrance(this.#box, this.#label);
	}
	/** False once the host scene's redraw has destroyed the stamp. */
	get alive() {
		return this.#box.scene !== void 0;
	}
	hide() {
		this.#box.clear().setVisible(false);
		this.#label.setVisible(false);
	}
	destroy() {
		this.#box.destroy();
		this.#label.destroy();
	}
};
export { McGuideTag as t };
