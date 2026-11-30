import "./dom-ring-DIjOu6gq.js";
import { d as hit } from "./tokens-73oS1jOt.js";
import { c as glyphsFitFormFactor } from "./glyph-placement-Coi3m9df.js";
import { r as glyphsForShortcut } from "./input-glyph-model-Bok7nXPn.js";
import { d as formFactorFor } from "./layout-DGbpO-ga.js";
import { t as OverlayScene } from "./overlay-scene-B39esnhS.js";
// src/scenes/overlay/confirm-scene.ts
var ConfirmScene = class extends OverlayScene {
	/** Whether Start answers yes from anywhere (End turn). */
	startConfirms = false;
	/** Whether the confirming button wears a glyph (End turn: A on it, Start otherwise). */
	confirmGlyph = false;
	/** Mounts the box over `fromKey`'s scene and starts routing; call it from `create`. */
	begin(fromKey) {
		this.openOverlay({
			tag: "mc-confirm-prompt",
			silence: fromKey,
			motion: true,
			glyphs: true,
			redraw: () => this.#draw(),
			onPress: (key) => {
				if (key === "ok") this.answer(true);
				else if (key === "cancel") this.answer(false);
			},
			onDismiss: () => this.answer(false),
			route: {
				onFocusChange: () => this.#draw(),
				onCancel: () => this.answer(false),
				...this.startConfirms ? { onPause: () => this.answer(true) } : {}
			}
		});
		this.#draw();
	}
	#glyphsOf(glyphs, confirmLabel) {
		const { width, height } = this.scale.gameSize;
		const fits = glyphsFitFormFactor(formFactorFor(width, height));
		glyphs.reset();
		const out = {};
		const cancelGlyph = fits ? glyphs.glyph("cancel", ["cancel"], confirmLabel ? "paper" : "ink", hit.primary) : void 0;
		if (cancelGlyph) out.cancel = cancelGlyph;
		if (confirmLabel && this.confirmGlyph && fits) {
			const focused = this.route?.focused === "ok";
			const okGlyph = glyphs.glyph("ok", focused ? ["activate"] : [], "ink", hit.primary, "inside", (set, snap) => focused ? glyphsForShortcut("activate", snap.state, snap.settings) : set === "pad" && this.startConfirms ? glyphsForShortcut("confirm", snap.state, snap.settings) : null);
			if (okGlyph) out.ok = okGlyph;
		}
		glyphs.settled();
		return out;
	}
	#draw() {
		const glyphs = this.glyphs;
		if (!this.overlay || !glyphs) return;
		const { heading, body, cancelLabel, confirmLabel } = this.content();
		const buttons = [{
			key: "cancel",
			label: cancelLabel,
			kind: confirmLabel ? "secondary" : "primary"
		}, ...confirmLabel ? [{
			key: "ok",
			label: confirmLabel,
			kind: "primary"
		}] : []];
		this.present((element) => {
			element.heading = heading;
			element.body = body;
			element.buttons = buttons;
			element.glyphs = this.#glyphsOf(glyphs, confirmLabel);
		}, {
			order: confirmLabel ? ["cancel", "ok"] : ["cancel"],
			then: () => this.afterDraw()
		});
	}
	/** The route has its stops (a debug hook reads them). */
	afterDraw() {}
};
export { ConfirmScene as t };
