import "./phaser.esm-BDwlYpnm.js";
import { S as typeRole, _ as signal, b as surface, d as hit, f as ink, o as border } from "./tokens-73oS1jOt.js";
import { l as textStyle } from "./theme-Cwdm7LOU.js";
import { n as onTap } from "./tap-Dadqy6dX.js";
import { n as termTextModelOf } from "./term-text-model-DQS9Vdfn.js";
// src/ui/term-text.ts
/** Splits a text run on whitespace, each word keeping its own trailing space (a leading pure-whitespace run becomes its own "word", dropped if it would open a line). */
function wordsOf(text) {
	const words = [];
	for (const match of text.matchAll(/\S+\s*|\s+/g)) words.push({
		kind: "word",
		text: match[0],
		term: null
	});
	return words;
}
/** Body text with dotted-underlined glossary terms, wrapped at a given width. */
var McTermText = class {
	container;
	#scene;
	#objects = [];
	#termZones = [];
	#focusRing;
	#options;
	#focusIndex = -1;
	#openTermId = null;
	#height = 0;
	constructor(scene, options) {
		this.#scene = scene;
		this.#options = options;
		this.container = scene.add.container(0, 0);
		this.#focusRing = scene.add.graphics();
		this.#objects.push(this.#focusRing);
		this.#layout(options);
		this.container.add(this.#objects);
	}
	/** The block's own measured height, once wrapped — a caller lays out whatever follows at `y + height`. */
	get height() {
		return this.#height;
	}
	#layout(options) {
		const spec = options.typeSpec ?? typeRole.body;
		const color = options.color ?? 1315086;
		const alpha = options.alpha ?? ink.body;
		const model = termTextModelOf(options.text, options.lookup, options.devMode);
		const tokens = [];
		for (const run of model.runs) if (run.kind === "text") tokens.push(...wordsOf(run.text));
		else if (run.kind === "term") tokens.push({
			kind: "word",
			text: run.label,
			term: run
		});
		else tokens.push({
			kind: "break",
			paragraph: run.paragraph
		});
		const lineHeight = Math.round(spec.size * spec.lineHeight * 1.4);
		const paragraphGap = Math.round(lineHeight * .6);
		let x = 0;
		let y = 0;
		for (const token of tokens) {
			if (token.kind === "break") {
				x = 0;
				y += lineHeight + (token.paragraph ? paragraphGap : 0);
				continue;
			}
			const word = token;
			const isBlank = word.term === null && word.text.trim() === "";
			const label = this.#scene.add.text(0, 0, word.text, textStyle(spec, color, alpha));
			const wordWidth = label.width;
			if (isBlank && x === 0) {
				label.destroy();
				continue;
			}
			if (x + wordWidth > options.width && x > 0) {
				x = 0;
				y += lineHeight;
				if (isBlank) {
					label.destroy();
					continue;
				}
			}
			label.setPosition(options.x + x, options.y + y);
			this.#objects.push(label);
			if (word.term) this.#addTerm(word.term, label, options.x + x, options.y + y, wordWidth);
			x += wordWidth;
		}
		this.#height = y + lineHeight;
	}
	#addTerm(term, label, x, y, width) {
		const underline = this.#scene.add.graphics();
		const color = this.#options.color ?? 1315086;
		dottedUnderline(underline, x, y + label.height - 1, width, color);
		this.#objects.push(underline);
		const rect = {
			x,
			y,
			width,
			height: label.height
		};
		const zoneHeight = Math.max(hit.target, rect.height);
		const zone = this.#scene.add.zone(rect.x, rect.y + rect.height / 2 - zoneHeight / 2, Math.max(width, 1), zoneHeight).setOrigin(0, 0).setInteractive({ useHandCursor: true });
		this.#objects.push(zone);
		this.#termZones.push({
			term,
			rect,
			zone
		});
		zone.on("pointerover", (pointer) => {
			if (pointer.wasTouch) return;
			this.#open(term, rect);
		});
		onTap(zone, () => {
			if (this.#openTermId === term.id) this.#close();
			else this.#open(term, rect);
		});
	}
	#open(term, rect) {
		this.#openTermId = term.id;
		this.#options.onTermOpen(term, this.#worldRect(rect), this.#worldRect({
			x: this.#options.x,
			y: this.#options.y,
			width: this.#options.width,
			height: this.#height
		}));
	}
	/**
	* A term's rect is laid out local to `this.container`'s own frame (`#addTerm`'s `x`/`y` are relative
	* to the constructor's `options.x`/`options.y`, not the screen) — every real caller repositions that
	* container as a whole once its host (a guide callout, the desktop rail) knows its final on-screen
	* box (`body.container.setPosition(...)`), so a term opened *after* that move sits somewhere the
	* container isn't. `onTermOpen`'s contract promises a rect "in this scene's own coordinates", so this
	* converts through the container's actual world transform (translation today, but this stays correct
	* if a future host ever nests or scales it) rather than leaving every caller to remember the offset
	* by hand — a `McTooltip` anchored at the un-converted rect was found opening near the screen's top
	* whenever the callout/rail had moved its body container down the page.
	*/
	#worldRect(rect) {
		const matrix = this.container.getWorldTransformMatrix();
		const topLeft = matrix.transformPoint(rect.x, rect.y);
		const bottomRight = matrix.transformPoint(rect.x + rect.width, rect.y + rect.height);
		return {
			x: topLeft.x,
			y: topLeft.y,
			width: bottomRight.x - topLeft.x,
			height: bottomRight.y - topLeft.y
		};
	}
	/**
	* Enables/disables every term zone this block owns for which `keep(id)` is false — used while a shared
	* `McTooltip` is open so a term whose hit area happens to sit *underneath* the open tooltip (the tooltip
	* draws on top, but a zone it visually covers is still hit-testable unless disabled) can't steal the
	* pointer away from the tooltip's own "RULES GLOSSARY ▸" link, and can't reopen a different term's
	* tooltip out from under a mouse only passing over that covered area on its way to the link. The host
	* (`onTermOpen`'s caller, coordinating every `McTermText` block sharing one tooltip) calls this with
	* `keep: (id) => id === openTerm.id` on open and `keep: () => true` on close.
	*/
	setTermsEnabled(keep) {
		for (const { term, zone } of this.#termZones) if (keep(term.id)) zone.setInteractive({ useHandCursor: true });
		else zone.disableInteractive();
	}
	#close() {
		this.#openTermId = null;
		this.#options.onTermClose();
	}
	/** Every term this block resolved, in reading order — the count `focusNext` cycles over. */
	get termCount() {
		return this.#termZones.length;
	}
	/** Every term's own id and on-screen rect, for a headless click-through driving real pointer events against canvas-drawn terms (`scenes/term-text-demo.ts`'s dev-only hook). */
	debugTermRects() {
		return this.#termZones.map((zone) => ({
			id: zone.term.id,
			rect: zone.rect
		}));
	}
	/**
	* Every term as a focus stop for a screen's own route: its id, its rect in the scene's coordinates right now, and
	* what pressing it does (open its tooltip, or close it when it is the one open).
	*/
	termStops() {
		return this.#termZones.map(({ term, rect }) => ({
			id: term.id,
			rect: () => this.#worldRect(rect),
			activate: () => this.#openTermId === term.id ? this.#close() : this.#open(term, rect)
		}));
	}
	/**
	* Moves keyboard focus to the next (or, `direction: -1`, previous) term, drawing a focus ring around
	* it, and returns whether there was one to focus (false when this block has no terms at all).
	*/
	focusNext(direction = 1) {
		if (this.#termZones.length === 0) return false;
		this.#focusIndex = (this.#focusIndex + direction + this.#termZones.length) % this.#termZones.length;
		this.#drawFocusRing();
		return true;
	}
	/** Opens the tooltip for whichever term keyboard focus is currently on, if any. */
	activateFocused() {
		const zone = this.#termZones[this.#focusIndex];
		if (zone) this.#open(zone.term, zone.rect);
	}
	/** Clears keyboard focus and its ring, without closing an already-open tooltip. */
	blur() {
		this.#focusIndex = -1;
		this.#focusRing.clear();
	}
	#drawFocusRing() {
		this.#focusRing.clear();
		const zone = this.#termZones[this.#focusIndex];
		if (!zone) return;
		this.#focusRing.lineStyle(border.control, 1315086, 1).strokeRect(zone.rect.x - 2, zone.rect.y - 2, zone.rect.width + 4, zone.rect.height + 4);
	}
	destroy() {
		this.container.destroy(true);
	}
};
/** A dotted horizontal rule under a term — the design's dash rhythm (`border.dashSegment`/`border.dashGap`), one line rather than a whole rect. */
function dottedUnderline(g, x, y, width, color) {
	const step = border.dashSegment + border.dashGap;
	g.lineStyle(1.5, color, 1);
	for (let at = 0; at < width; at += step) {
		const end = Math.min(at + border.dashSegment, width);
		g.lineBetween(x + at, y, x + end, y);
	}
}
// src/view/tooltip-hover.ts
/**
* Where a hover-opened glossary tooltip (`ui/tooltip.ts`) stays open. A dotted term's hit zone
* (`ui/term-text.ts#addTerm`) is grown to at least `hit.target` tall around its word, so a mouse coming in from
* above or below opens the tooltip while it's still outside the word's own label. Holding only over the label
* closed it on the very next move, and the zone never fired `pointerover` again while the mouse stayed inside it:
* the tooltip flickered and never stayed. So the hold area is the word grown the same way, plus the corridor
* between it and the panel, so moving toward "RULES GLOSSARY ▸" never crosses a gap that closes it.
*/
/** The rects a pointer can be over while the tooltip stays open (the panel itself is checked separately). */
function tooltipHoldRects(anchor, panel) {
	const height = Math.max(hit.target, anchor.height);
	const grown = {
		x: anchor.x,
		y: anchor.y + anchor.height / 2 - height / 2,
		width: anchor.width,
		height
	};
	const top = Math.min(grown.y + grown.height, panel.y + panel.height);
	const bottom = Math.max(grown.y, panel.y);
	return [grown, {
		x: anchor.x,
		y: Math.min(top, bottom),
		width: anchor.width,
		height: Math.abs(bottom - top)
	}];
}
// src/ui/tooltip.ts
var PANEL_WIDTH = 280;
var PAD = 12;
var GAP_FROM_ANCHOR = 10;
var ARROW_SIZE = 8;
var BOTTOM_RULE_HEIGHT = 3;
var McTooltip = class {
	#scene;
	#container;
	#panel;
	#title;
	#definition;
	#link;
	#linkZone;
	#outsidePointerDown;
	#trackPointer;
	#open = false;
	#rect = {
		x: 0,
		y: 0,
		width: PANEL_WIDTH,
		height: 0
	};
	#anchor = {
		x: 0,
		y: 0,
		width: 0,
		height: 0
	};
	#onClose = null;
	constructor(scene) {
		this.#scene = scene;
		this.#panel = scene.add.graphics();
		this.#title = scene.add.text(0, 0, "", textStyle(typeRole.sectionHeader, surface.paper.hex)).setFontSize(16);
		this.#definition = scene.add.text(0, 0, "", {
			...textStyle({
				...typeRole.body,
				size: 13
			}, surface.paper.hex, ink.secondary),
			wordWrap: {
				width: 256,
				useAdvancedWrap: true
			}
		});
		this.#link = scene.add.text(0, 0, "RULES GLOSSARY ▸", textStyle(typeRole.label, signal.caution.hex));
		this.#linkZone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setInteractive({ useHandCursor: true });
		this.#container = scene.add.container(0, 0, [
			this.#panel,
			this.#title,
			this.#definition,
			this.#link,
			this.#linkZone
		]).setVisible(false).setDepth(1e3);
		const inside = (pointer, rect) => pointer.x >= rect.x && pointer.x <= rect.x + rect.width && pointer.y >= rect.y && pointer.y <= rect.y + rect.height;
		this.#outsidePointerDown = (pointer) => {
			if (!this.#open) return;
			if (inside(pointer, this.#rect) || inside(pointer, this.#anchor)) return;
			this.hide();
		};
		scene.input.on("pointerdown", this.#outsidePointerDown);
		this.#trackPointer = (pointer) => {
			if (!this.#open || pointer.wasTouch) return;
			if (inside(pointer, this.#rect) || tooltipHoldRects(this.#anchor, this.#rect).some((r) => inside(pointer, r))) return;
			this.hide();
		};
		scene.input.on("pointermove", this.#trackPointer);
	}
	get isOpen() {
		return this.#open;
	}
	/** The "RULES GLOSSARY ▸" link's own on-screen rect, while open — a headless click-through's only way to find it (`scenes/term-text-demo.ts`'s dev-only hook; canvas-drawn, so there's no DOM selector for it). */
	get linkRect() {
		return this.#open ? {
			x: this.#linkZone.x,
			y: this.#linkZone.y,
			width: this.#linkZone.width,
			height: this.#linkZone.height
		} : null;
	}
	/**
	* Opens the tooltip anchored at `anchor` (a term's own on-screen rect, in this scene's coordinates),
	* flipping above/below and clamping horizontally so the whole panel stays inside `viewport`.
	* `onOpenGlossary` is what "RULES GLOSSARY ▸" does — the caller owns the actual scene launch.
	* `onClose`, if given, runs once whenever this tooltip next closes for *any* reason (hover-out,
	* outside click/tap, Escape, or opening a different term) — a host coordinating several `McTermText`
	* blocks that shared this tooltip uses it to undo whatever it disabled while this one was open.
	* `avoid`, when given, is the whole text block the term sits in: the panel goes above or below that block so it
	* never covers the sentence it explains (the side with room wins; above when both fit).
	*/
	show(anchor, content, viewport, onOpenGlossary, onClose, avoid) {
		if (this.#open) this.#fireClose();
		this.#anchor = anchor;
		this.#onClose = onClose ?? null;
		this.#title.setText(content.title);
		this.#definition.setText(`${content.definition} (${content.citeLabel})`);
		this.#definition.setWordWrapWidth(256, true);
		const contentHeight = PAD + this.#title.height + 6 + this.#definition.height + 8 + this.#link.height + PAD + BOTTOM_RULE_HEIGHT;
		const anchorCenterX = anchor.x + anchor.width / 2;
		let panelX = anchorCenterX - PANEL_WIDTH / 2;
		panelX = Math.max(viewport.x + 4, Math.min(panelX, viewport.x + viewport.width - PANEL_WIDTH - 4));
		const need = contentHeight + GAP_FROM_ANCHOR + ARROW_SIZE;
		const clear = avoid ?? anchor;
		const spaceAbove = clear.y - viewport.y;
		const spaceBelow = viewport.y + viewport.height - (clear.y + clear.height);
		const flipBelow = avoid ? spaceAbove < need && (spaceBelow >= need || spaceBelow > spaceAbove) : spaceAbove < need;
		const panelY = flipBelow ? clear.y + clear.height + GAP_FROM_ANCHOR + ARROW_SIZE : clear.y - GAP_FROM_ANCHOR - ARROW_SIZE - contentHeight;
		this.#rect = {
			x: panelX,
			y: panelY,
			width: PANEL_WIDTH,
			height: contentHeight
		};
		this.#draw(this.#rect, anchorCenterX, flipBelow);
		this.#title.setPosition(panelX + PAD, panelY + PAD);
		this.#definition.setPosition(panelX + PAD, panelY + PAD + this.#title.height + 6);
		this.#link.setPosition(panelX + PAD, panelY + PAD + this.#title.height + 6 + this.#definition.height + 8);
		const linkZoneHeight = Math.max(this.#link.height, 20);
		this.#linkZone.setPosition(this.#link.x, this.#link.y).setSize(this.#link.width, linkZoneHeight);
		this.#linkZone.input?.hitArea.setSize(this.#link.width, linkZoneHeight);
		this.#linkZone.removeAllListeners();
		this.#linkZone.on("pointerup", () => {
			onOpenGlossary();
			this.hide();
		});
		this.#container.setVisible(true);
		this.#scene.children.bringToTop(this.#container);
		this.#open = true;
	}
	#draw(rect, anchorCenterX, flipBelow) {
		const g = this.#panel;
		g.clear();
		g.fillStyle(surface.ink.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
		g.fillStyle(signal.caution.hex, 1).fillRect(rect.x, rect.y + rect.height - BOTTOM_RULE_HEIGHT, rect.width, BOTTOM_RULE_HEIGHT);
		g.lineStyle(border.detail, surface.ink.hex, 1).strokeRect(rect.x, rect.y, rect.width, rect.height);
		const tipX = Math.max(rect.x + ARROW_SIZE, Math.min(anchorCenterX, rect.x + rect.width - ARROW_SIZE));
		g.fillStyle(surface.ink.hex, 1);
		if (flipBelow) g.fillTriangle(tipX - ARROW_SIZE, rect.y, tipX + ARROW_SIZE, rect.y, tipX, rect.y - ARROW_SIZE);
		else {
			const by = rect.y + rect.height;
			g.fillTriangle(tipX - ARROW_SIZE, by, tipX + ARROW_SIZE, by, tipX, by + ARROW_SIZE);
		}
	}
	hide() {
		if (!this.#open) return;
		this.#open = false;
		this.#container.setVisible(false);
		this.#fireClose();
	}
	#fireClose() {
		const onClose = this.#onClose;
		this.#onClose = null;
		onClose?.();
	}
	/** The host scene's own Escape handling: closes the tooltip and reports whether it took the key. */
	handleEscape() {
		if (!this.#open) return false;
		this.hide();
		return true;
	}
	destroy() {
		this.#scene.input.off("pointerdown", this.#outsidePointerDown);
		this.#scene.input.off("pointermove", this.#trackPointer);
		this.#container.destroy(true);
	}
};
export { McTermText as n, McTooltip as t };
