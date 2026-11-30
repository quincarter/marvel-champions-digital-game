import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { S as typeRole, b as surface, c as font } from "./tokens-73oS1jOt.js";
import { a as glyphOutsideButton, d as legendHeightFor, f as legendLayout, g as specsSignature, h as scaledGlyphHeight, i as glyphHeightFor, m as legendSegments, n as glyphBesideLabel, o as glyphRect, p as legendRect, r as glyphHangingBelow, s as glyphRightInRow, u as hangIsClear, v as bindInputHints } from "./glyph-placement-Coi3m9df.js";
import { _ as glyphArtSize, b as isColoredGlyphArt, f as GLYPH_ART_OUTLINE, h as glyphArtDrawSize, m as glyphArtColors, p as PAD_GLYPH_ARTS, r as glyphsForShortcut, y as glyphArtSvg } from "./input-glyph-model-Bok7nXPn.js";
import { c as glyphSetOf } from "./input-shortcuts-BDd0Axu9.js";
import { l as textStyle } from "./theme-Cwdm7LOU.js";
// src/ui/pad-glyph-textures.ts
/** Pixel height the pictures are rasterized at: crisp at the largest hint size on a 2x screen. */
var RASTER_HEIGHT = 128;
function padGlyphTextureKey(id, ground) {
	return `pad-glyph:${id}:${ground}`;
}
var baking = /* @__PURE__ */ new WeakSet();
/** Starts baking every picture on both grounds into this game's textures; a no-op after the first call. */
function ensurePadGlyphTextures(textures) {
	if (baking.has(textures)) return;
	baking.add(textures);
	const palette = {
		ink: surface.ink.hex,
		paper: surface.paper.hex,
		card: surface.card.hex
	};
	for (const id of PAD_GLYPH_ARTS) {
		const size = glyphArtSize(id);
		const scale = RASTER_HEIGHT / size.height;
		const pad = isColoredGlyphArt(id) ? 0 : Math.round(GLYPH_ART_OUTLINE * scale);
		for (const ground of ["ink", "paper"]) {
			const key = padGlyphTextureKey(id, ground);
			if (textures.exists(key)) continue;
			const svg = glyphArtSvg(id, glyphArtColors(id, ground, palette)).replace(/width="[\d.]+" height="[\d.]+"/, `width="${Math.round(size.width * scale)}" height="${RASTER_HEIGHT}"`);
			const image = new Image();
			image.onload = () => {
				if (!textures.game || textures.exists(key)) return;
				if (pad === 0) textures.addImage(key, image);
				else textures.addCanvas(key, outlined(image, pad, surface.ink.hex));
			};
			image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
		}
	}
}
/** The picture on a canvas `pad` px larger all round, ringed by a `pad`-wide outline of its own silhouette. */
function outlined(image, pad, color) {
	const width = image.width + pad * 2;
	const height = image.height + pad * 2;
	const silhouette = document.createElement("canvas");
	silhouette.width = width;
	silhouette.height = height;
	const sil = silhouette.getContext("2d");
	sil.drawImage(image, pad, pad);
	sil.globalCompositeOperation = "source-in";
	sil.fillStyle = `#${color.toString(16).padStart(6, "0")}`;
	sil.fillRect(0, 0, width, height);
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext("2d");
	for (let step = 0; step < 48; step++) {
		const angle = step / 48 * Math.PI * 2;
		ctx.drawImage(silhouette, Math.cos(angle) * pad, Math.sin(angle) * pad);
	}
	ctx.drawImage(image, pad, pad);
	return canvas;
}
/** Emitted when a picture lands and the glyph's width changes: whoever laid it out lays it out again. */
var INPUT_GLYPH_RESIZED = "inputglyphresized";
var CHORD_GAP = 4;
var type = (family, size, weight) => ({
	family,
	size,
	weight,
	lineHeight: 1,
	letterSpacing: 0,
	uppercase: false
});
var McInputGlyph = class extends __webpack_exports__default.GameObjects.Container {
	gfx;
	cells = [];
	glyphHeight;
	specs = [];
	ground;
	openness;
	/** Texture keys this glyph is waiting on: it measures again when one lands. */
	pending = /* @__PURE__ */ new Set();
	onTextureAdded = (key) => {
		if (!this.pending.has(key)) return;
		this.setSpecs(this.specs);
		this.emit(INPUT_GLYPH_RESIZED, this);
	};
	/** The drawn width at the current openness. */
	glyphWidth = 0;
	constructor(scene, x, y, specs, options = {}) {
		super(scene, x, y);
		this.glyphHeight = options.height ?? 24;
		this.ground = options.ground ?? "ink";
		this.openness = options.openness ?? 1;
		this.gfx = scene.add.graphics();
		this.add(this.gfx);
		scene.add.existing(this);
		scene.textures.on(__webpack_exports__default.Textures.Events.ADD, this.onTextureAdded);
		this.once(__webpack_exports__default.GameObjects.Events.DESTROY, () => scene.textures.off(__webpack_exports__default.Textures.Events.ADD, this.onTextureAdded));
		this.setSpecs(specs);
	}
	/** Resizes the glyph (the hint size setting): the cells are measured again at the new height. */
	setGlyphHeight(height) {
		if (height === this.glyphHeight) return this;
		this.glyphHeight = height;
		return this.setSpecs(this.specs);
	}
	setSpecs(specs) {
		this.specs = specs;
		for (const cell of this.cells) {
			cell.text?.destroy();
			cell.image?.destroy();
		}
		this.pending.clear();
		this.cells = specs.map((spec) => this.measure(spec));
		this.redraw();
		return this;
	}
	setOpenness(openness) {
		const next = Math.min(1, Math.max(0, openness));
		if (next !== this.openness) {
			this.openness = next;
			this.redraw();
		}
		return this;
	}
	setGround(ground) {
		if (ground !== this.ground) {
			this.ground = ground;
			if (this.specs.some((spec) => spec.kind === "pad" && spec.art !== void 0)) this.setSpecs(this.specs);
			else this.redraw();
		}
		return this;
	}
	/** The width when fully open, for a button that reserves room for it. */
	get fullWidth() {
		return this.cells.reduce((sum, cell, i) => sum + cell.width + (i > 0 ? CHORD_GAP : 0), 0);
	}
	measure(spec) {
		const h = this.glyphHeight;
		const inkHex = surface.ink.hex;
		if (spec.kind === "pad" && spec.art !== void 0) {
			const key = padGlyphTextureKey(spec.art, this.ground);
			if (this.scene.textures.exists(key)) {
				const size = glyphArtDrawSize(spec.art, h);
				const image = this.scene.add.image(0, 0, key).setName(`glyph:${spec.label}`);
				this.add(image);
				return {
					spec,
					width: size.width,
					height: size.height,
					round: false,
					symbol: null,
					text: null,
					image
				};
			}
			this.pending.add(key);
			ensurePadGlyphTextures(this.scene.textures);
		}
		if (spec.kind === "pad" && spec.shape === "face") {
			const text = spec.symbol ? null : this.scene.add.text(0, 0, spec.label, textStyle(type(font.body, Math.round(h * .55), 800), spec.color ?? inkHex)).setOrigin(.5);
			if (text) this.add(text);
			return {
				spec,
				width: h,
				height: h,
				round: true,
				symbol: spec.symbol,
				text,
				image: null
			};
		}
		const pillH = spec.kind === "key" ? h : Math.round(h * .85);
		const text = this.scene.add.text(0, 0, spec.label, textStyle(type(font.body, Math.max(8, Math.round(pillH * .55)), 800), inkHex)).setOrigin(.5);
		this.add(text);
		const minWidth = spec.kind === "key" ? pillH : 0;
		return {
			spec,
			width: Math.max(minWidth, Math.ceil(text.width) + Math.round(pillH * .6)),
			height: pillH,
			round: false,
			symbol: null,
			text,
			image: null
		};
	}
	redraw() {
		const g = this.gfx;
		g.clear();
		const o = this.openness;
		const gaps = Math.max(0, this.cells.length - 1);
		const full = this.fullWidth;
		const gap = CHORD_GAP * o;
		const width = 6 + (full - 6) * o;
		this.glyphWidth = width;
		const bodyFill = this.ground === "ink" ? surface.paper.hex : surface.card.hex;
		const inkHex = surface.ink.hex;
		const cellsWidth = width - gap * gaps;
		const cellsFull = full - CHORD_GAP * gaps;
		let x = 0;
		this.cells.forEach((cell, i) => {
			if (i > 0) x += gap;
			const w = cellsFull > 0 ? cell.width / cellsFull * cellsWidth : cell.width;
			const top = -cell.height / 2;
			if (cell.image) {
				cell.image.setPosition(x + w / 2, 0).setDisplaySize(Math.max(1, w), cell.height).setAlpha(Math.min(1, Math.max(0, (o - .4) / .6)));
				x += w;
				return;
			}
			const colored = cell.spec.kind === "pad" && cell.spec.color !== void 0;
			g.fillStyle(colored ? inkHex : bodyFill, 1);
			g.lineStyle(2, colored && this.ground === "ink" ? surface.paper.hex : inkHex, 1);
			if (cell.round && o >= 1) {
				const r = cell.height / 2;
				g.fillCircle(x + r, 0, r);
				g.strokeCircle(x + r, 0, r);
			} else if (cell.round) {
				const radius = Math.min(cell.height / 2, w / 2);
				g.fillRoundedRect(x, top, w, cell.height, radius);
				g.strokeRoundedRect(x, top, w, cell.height, radius);
			} else {
				g.fillRect(x, top, w, cell.height);
				g.strokeRect(x, top, w, cell.height);
				if (cell.spec.kind === "key") {
					g.lineStyle(4, inkHex, 1);
					g.lineBetween(x, top + cell.height - 1, x + w, top + cell.height - 1);
				}
			}
			const fade = Math.min(1, Math.max(0, (o - .4) / .6));
			if (cell.symbol && fade > 0) this.drawSymbol(cell.symbol, x + w / 2, cell.height * .25, fade);
			cell.text?.setPosition(x + w / 2, 0).setAlpha(fade);
			x += w;
		});
	}
	drawSymbol(symbol, cx, r, alpha) {
		const g = this.gfx;
		g.lineStyle(2, surface.ink.hex, alpha);
		switch (symbol) {
			case "cross":
				g.lineBetween(cx - r, -r, cx + r, r);
				g.lineBetween(cx - r, r, cx + r, -r);
				break;
			case "circle":
				g.strokeCircle(cx, 0, r);
				break;
			case "square":
				g.strokeRect(cx - r, -r, r * 2, r * 2);
				break;
			case "triangle": g.strokeTriangle(cx, -r, cx + r, r * .8, cx - r, r * .8);
		}
	}
};
// src/ui/glyph-hints.ts
/** Above the table's own objects, below the overlays' scrims (those sit in other scenes). */
var HINT_DEPTH = 950;
/** The specs for several shortcuts side by side: each one's keys, skipping any with no glyph on this input. */
function specsForShortcuts(ids, snapshot, layer = null) {
	const out = [];
	for (const id of ids) out.push(...glyphsForShortcut(id, snapshot.state, snapshot.settings, layer) ?? []);
	return out.length > 0 ? out : null;
}
var GlyphHints = class {
	#scene;
	#entries = [];
	#listeners = [];
	#snapshot = null;
	#binding;
	#legend = null;
	/** The pad's hold layer (LT / RT), null at rest. Kept across `reset()`: a redraw does not release a trigger. */
	#layer = null;
	/** The bumper held as a pick modifier, null at rest. */
	#bumper = null;
	#legendCard = null;
	#obstacles;
	/** Draws nothing while set: a screen whose own keys are held by another scene (a replay's board) must not promise them. */
	#muted = false;
	/** `obstacles`: the rects a hanging glyph must not cover (cards, piles, panels), read when it is placed. */
	constructor(scene, obstacles = () => []) {
		this.#scene = scene;
		this.#obstacles = obstacles;
		this.#binding = bindInputHints(scene, (snapshot) => {
			this.#snapshot = snapshot;
			this.#apply();
		});
	}
	/** Forget every registered hint: call just before the scene destroys its children for a redraw. */
	reset() {
		this.#entries = [];
		this.#listeners = [];
		this.#legend = null;
	}
	/**
	* A trigger was pulled or let go. While one is held every base hint steps aside (the legend strip too) and only the
	* layer's own glyphs show, each on what its button now presses; on release the base hints return.
	*/
	setLayer(layer) {
		if (layer === this.#layer) return;
		this.#layer = layer;
		this.#binding.refresh();
	}
	/**
	* A bumper was held or let go as a pick modifier: the pick glyphs of its slots drop their bumper and show the bare
	* button.
	*/
	setBumper(bumper) {
		if (bumper === this.#bumper) return;
		this.#bumper = bumper;
		this.#binding.refresh();
	}
	get layer() {
		return this.#layer;
	}
	/** Shows no glyph and no legend while muted. */
	setMuted(muted) {
		if (this.#muted === muted) return;
		this.#muted = muted;
		this.#binding.refresh();
	}
	/** Re-applies now (a setting, or something a `when` reads, changed). */
	refresh() {
		this.#binding.refresh();
	}
	dispose() {
		this.#binding.dispose();
	}
	/** How many hints are registered (tests and the performance check). */
	get count() {
		return this.#entries.length;
	}
	/**
	* Hears the input snapshot on every change, ahead of the glyphs, until the next `reset()`: for a label that
	* depends on the input in use. Called at once if a snapshot already exists.
	*/
	onSnapshot(listener) {
		this.#listeners.push(listener);
		if (this.#snapshot) listener(this.#snapshot);
	}
	/** A glyph beside `button`'s word (or hung outside it when the pair does not fit). */
	button(button, ids, ground = "ink", options = {}) {
		const rect = button.rect;
		const baseHeight = glyphHeightFor(rect.height);
		const idsNow = options.idsNow;
		this.#add(ids, ground, baseHeight, {
			...options.specs ? { custom: options.specs } : idsNow ? { custom: (set, snapshot, layer) => {
				const now = idsNow(set);
				return now ? specsForShortcuts(now, snapshot, set === "pad" ? layer : null) : null;
			} } : {},
			place: ({ width, full, openness, height }) => {
				const beside = glyphBesideLabel(rect, button.labelBox, full, width, openness);
				if (beside) return beside;
				const view = this.#scene.scale.gameSize;
				const point = glyphOutsideButton(rect, width, height, {
					x: 0,
					y: 0,
					width: view.width,
					height: view.height
				});
				return hangIsClear(glyphRect(point, width, height), this.#obstacles()) ? point : null;
			},
			when: options.when ?? null,
			shift: (dx) => {
				if (button.container.active) button.nudgeLabel(dx);
			}
		});
	}
	/**
	* A glyph drawn from `custom` (no shortcut of its own: a trigger, a layer's button on a card) at `place`. `custom` is
	* asked on every apply with the input set and the hold layer, and decides when the glyph shows. A `word` shows with it.
	*/
	custom(custom, height, place, options = {}) {
		const placed = options.avoidObstacles ? (size) => {
			const point = place(size);
			if (!point) return null;
			return hangIsClear(glyphRect(point, size.width, size.height), this.#obstacles()) ? point : null;
		} : place;
		this.#add([], options.ground ?? "ink", height, {
			place: placed,
			word: options.word ?? null,
			custom
		});
	}
	/** A glyph at a fixed left edge, vertically centered on `y`: the hand caption's "[ ] Zones". */
	inline(x, y, ids, height, options = {}) {
		this.#add(ids, options.ground ?? "ink", height, {
			place: () => ({
				x,
				y
			}),
			word: options.word ?? null,
			when: options.when ?? null
		});
	}
	/** A glyph hanging just below `anchor`, its right edge on the anchor's (the chrome's MENU button), if clear. */
	hang(anchor, ids, height, options = {}) {
		this.#add(ids, options.ground ?? "paper", height, {
			place: ({ width, height }) => {
				const point = glyphHangingBelow(anchor, width, height);
				return hangIsClear(glyphRect(point, width, height), this.#obstacles()) ? point : null;
			},
			when: options.when ?? null
		});
	}
	/** A glyph on the right edge of a panel's header row (the log's line in the title bar). */
	rightInRow(panel, top, row, padX, ids, height, ground = "paper") {
		this.#add(ids, ground, height, { place: ({ width }) => glyphRightInRow(panel, top, row, width, padX) });
	}
	/**
	* Shows the legend strip beside `card` (where focus is), or hides it for `null`. `cancelMeans` is what Esc / B does
	* right now: "back" out of something, or "pause". An unchanged strip is only moved, never rebuilt.
	*/
	legend(card, viewport, cancelMeans = "back", activateText = "Select") {
		this.#legendCard = card ? {
			rect: card,
			viewport,
			cancelMeans,
			activateText
		} : null;
		if (!card) {
			this.#legend?.destroy();
			this.#legend = null;
			return;
		}
		this.#syncLegend();
	}
	#add(ids, ground, height, parts) {
		const word = parts.word ?? null;
		word?.setDepth(HINT_DEPTH).setVisible(false);
		const entry = {
			ids,
			custom: parts.custom ?? null,
			ground,
			height,
			glyph: null,
			place: parts.place,
			word,
			when: parts.when ?? null,
			shift: parts.shift ?? null,
			signature: ""
		};
		this.#entries.push(entry);
		if (this.#snapshot) this.#applyEntry(entry, this.#snapshot);
	}
	#apply() {
		const snapshot = this.#snapshot;
		if (!snapshot) return;
		for (const listener of this.#listeners) listener(snapshot);
		for (const entry of this.#entries) this.#applyEntry(entry, snapshot);
		this.#syncLegend();
	}
	#hide(entry) {
		entry.glyph?.setVisible(false);
		entry.word?.setVisible(false);
		entry.shift?.(0);
	}
	#applyEntry(entry, snapshot) {
		if (entry.glyph && !entry.glyph.active) return;
		if (this.#muted) {
			this.#hide(entry);
			return;
		}
		const set = glyphSetOf(snapshot.state, snapshot.settings.inputGlyphs, snapshot.settings.glyphSource);
		const specs = set !== null && (entry.when?.(set) ?? true) ? entry.custom ? entry.custom(set, snapshot, this.#layer, this.#layer ?? this.#bumper) : specsForShortcuts(entry.ids, snapshot, set === "pad" ? this.#layer : null) : null;
		if (!specs || snapshot.openness <= .01) {
			this.#hide(entry);
			return;
		}
		const height = scaledGlyphHeight(entry.height, snapshot.settings.glyphSize);
		if (!entry.glyph) {
			entry.glyph = new McInputGlyph(this.#scene, 0, 0, specs, {
				height,
				ground: entry.ground
			});
			entry.glyph.setDepth(HINT_DEPTH).setVisible(false);
			entry.signature = specsSignature(specs);
		}
		const glyph = entry.glyph;
		glyph.setGlyphHeight(height);
		const signature = specsSignature(specs);
		if (signature !== entry.signature) {
			entry.signature = signature;
			glyph.setSpecs(specs);
		}
		glyph.setOpenness(snapshot.openness).setAlpha(snapshot.openness);
		entry.word?.setAlpha(snapshot.openness);
		const placed = entry.place({
			width: glyph.glyphWidth,
			full: glyph.fullWidth,
			openness: snapshot.openness,
			height
		});
		if (!placed) {
			this.#hide(entry);
			return;
		}
		if (glyph.x !== placed.x || glyph.y !== placed.y) glyph.setPosition(placed.x, placed.y);
		glyph.setVisible(true);
		entry.word?.setPosition(placed.x + glyph.fullWidth + 6, placed.y).setVisible(true);
		entry.shift?.(placed.labelShift ?? 0);
	}
	#syncLegend() {
		const target = this.#legendCard;
		const snapshot = this.#snapshot;
		const set = snapshot ? glyphSetOf(snapshot.state, snapshot.settings.inputGlyphs, snapshot.settings.glyphSource) : null;
		if (!target || !snapshot || set === null || this.#muted || set === "pad" && this.#layer !== null) {
			this.#legend?.destroy();
			this.#legend = null;
			return;
		}
		const zoom = snapshot.settings.cardHoverScale !== "off";
		const segments = legendSegments(target.cancelMeans, zoom, target.activateText);
		const specs = segments.map((segment) => glyphsForShortcut(segment.id, snapshot.state, snapshot.settings));
		const scale = snapshot.settings.glyphSize;
		const signature = `${set}/${target.cancelMeans}/${target.activateText}/${zoom}/${scale}/${specs.map(specsSignature).join(";")}`;
		if (!this.#legend || this.#legend.signature !== signature || this.#legend.stale || !this.#legend.container.active) {
			this.#legend?.destroy();
			this.#legend = new LegendStrip(this.#scene, signature, segments.map((segment, index) => ({
				text: segment.text,
				specs: specs[index] ?? null
			})), scale);
		}
		this.#legend.place(legendRect(target.rect, this.#legend.size, target.viewport), snapshot.openness);
	}
};
/** The small ink strip above the focused card: each item's glyph and its words. Rebuilt only when the keys change. */
var LegendStrip = class {
	signature;
	container;
	size;
	/** A glyph's picture landed after the strip was laid out, so it is built again. */
	stale = false;
	constructor(scene, signature, items, scale) {
		this.signature = signature;
		const style = textStyle(typeRole.label, surface.paper.hex);
		const stripHeight = legendHeightFor(scale);
		const glyphHeight = scaledGlyphHeight(16, scale);
		const glyphs = items.map((item) => item.specs ? new McInputGlyph(scene, 0, 0, item.specs, {
			height: glyphHeight,
			ground: "ink"
		}) : null);
		for (const glyph of glyphs) glyph?.once(INPUT_GLYPH_RESIZED, () => this.stale = true);
		const texts = items.map((item) => scene.add.text(0, 0, item.text, { ...style }).setOrigin(0, .5));
		const { slots, width } = legendLayout(items.map((_item, index) => ({
			glyphWidth: glyphs[index]?.fullWidth ?? 0,
			textWidth: texts[index].width
		})));
		this.size = {
			width,
			height: stripHeight
		};
		const bg = scene.add.graphics();
		bg.fillStyle(surface.ink.hex, 1).fillRect(0, 0, width, stripHeight);
		bg.lineStyle(1, surface.paper.hex, .5).strokeRect(.5, .5, width - 1, stripHeight - 1);
		const mid = stripHeight / 2;
		slots.forEach((slot, index) => {
			glyphs[index]?.setPosition(slot.glyphX, mid);
			texts[index].setPosition(slot.textX, mid);
		});
		this.container = scene.add.container(0, 0, [
			bg,
			...glyphs.filter((g) => g !== null),
			...texts
		]);
		this.container.setDepth(HINT_DEPTH).setSize(width, stripHeight);
	}
	place(rect, openness) {
		if (this.container.x !== rect.x || this.container.y !== rect.y) this.container.setPosition(rect.x, rect.y);
		this.container.setAlpha(openness).setVisible(openness > .02);
	}
	destroy() {
		if (this.container.active) this.container.destroy();
	}
};
export { padGlyphTextureKey as a, ensurePadGlyphTextures as i, specsForShortcuts as n, McInputGlyph as r, GlyphHints as t };
