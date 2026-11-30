import { D as layoutGlyph, O as measureGlyphText, p as uiSpecOf } from "./dom-ring-DIjOu6gq.js";
import { c as font } from "./tokens-73oS1jOt.js";
import { g as specsSignature, h as scaledGlyphHeight, i as glyphHeightFor, v as bindInputHints } from "./glyph-placement-Coi3m9df.js";
import { a as layerTriggerGlyph, r as glyphsForShortcut } from "./input-glyph-model-Bok7nXPn.js";
import { c as glyphSetOf, l as glyphsExpanded } from "./input-shortcuts-BDd0Axu9.js";
// src/dom/control-glyphs.ts
/** Keys measured in the font `mc-glyph` draws with (`--mc-font-body`). */
var BODY_MEASURE = (label, size) => measureGlyphText(label, size, `"${font.body}", sans-serif`);
function specsFor(ids, snapshot, custom) {
	const set = glyphSetOf(snapshot.state, snapshot.settings.inputGlyphs, snapshot.settings.glyphSource);
	if (custom) return set === null ? null : custom(set, snapshot);
	if (set === null) return null;
	const out = [];
	for (const id of ids) out.push(...glyphsForShortcut(id, snapshot.state, snapshot.settings, null) ?? []);
	return out.length > 0 ? out : null;
}
var ControlGlyphs = class {
	#redraw;
	#binding;
	#snapshot = null;
	/** What each glyph asked for in the last model, by control: its shortcuts and the control's height. */
	#asked = /* @__PURE__ */ new Map();
	#drawn = "";
	constructor(scene, redraw) {
		this.#redraw = redraw;
		this.#binding = bindInputHints(scene, (snapshot) => {
			this.#snapshot = snapshot;
			if (this.#asked.size === 0) return;
			if (this.#signature(snapshot) !== this.#drawn) this.#redraw();
		});
	}
	#signature(snapshot) {
		const parts = [glyphsExpanded(snapshot.state) ? "open" : "shut", String(snapshot.settings.glyphSize)];
		for (const [key, { ids, custom }] of this.#asked) {
			const specs = specsFor(ids, snapshot, custom);
			parts.push(`${key}=${specs ? specsSignature(specs) : ""}`);
		}
		return parts.join("|");
	}
	/** Forget every glyph asked for: call at the start of building a model. */
	reset() {
		this.#asked = /* @__PURE__ */ new Map();
	}
	/** Call once the model is built, so a later device change is compared with what it drew. */
	settled() {
		this.#drawn = this.#snapshot ? this.#signature(this.#snapshot) : "";
	}
	/** The glyph for the control `key` showing `ids`, hung under it, or undefined while none shows. */
	glyph(key, ids, ground, controlHeight, place = "inside", custom) {
		this.#asked.set(key, {
			ids,
			height: controlHeight,
			...custom ? { custom } : {}
		});
		const snapshot = this.#snapshot;
		const specs = snapshot ? specsFor(ids, snapshot, custom) : null;
		if (!snapshot || !specs) return void 0;
		const height = scaledGlyphHeight(glyphHeightFor(controlHeight), snapshot.settings.glyphSize);
		const uiSpecs = specs.map(uiSpecOf);
		return {
			specs: uiSpecs,
			width: layoutGlyph(uiSpecs, height, BODY_MEASURE).fullWidth,
			height,
			ground,
			openness: glyphsExpanded(snapshot.state) ? 1 : 0,
			still: snapshot.settings.reducedMotion,
			place
		};
	}
	/** The glyph of a trigger (LT / RT) for the control `key`, on a pad only; undefined while none shows. */
	triggerGlyph(key, layer, ground, controlHeight, place = "inside") {
		this.#asked.set(key, {
			ids: [],
			height: controlHeight
		});
		const snapshot = this.#snapshot;
		const onPad = snapshot !== null && glyphSetOf(snapshot.state, snapshot.settings.inputGlyphs, snapshot.settings.glyphSource) === "pad";
		const spec = snapshot && onPad ? layerTriggerGlyph(layer, snapshot.state, snapshot.settings) : null;
		if (!snapshot || !spec) return void 0;
		const height = scaledGlyphHeight(glyphHeightFor(controlHeight), snapshot.settings.glyphSize);
		const uiSpecs = [uiSpecOf(spec)];
		return {
			specs: uiSpecs,
			width: layoutGlyph(uiSpecs, height, BODY_MEASURE).fullWidth,
			height,
			ground,
			openness: glyphsExpanded(snapshot.state) ? 1 : 0,
			still: snapshot.settings.reducedMotion,
			place
		};
	}
	/** The last input snapshot (the device, the settings), for a screen that places glyphs of its own. */
	get snapshot() {
		return this.#snapshot;
	}
	dispose() {
		this.#binding.dispose();
	}
};
export { ControlGlyphs as t };
