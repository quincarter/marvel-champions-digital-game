import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { l as glyphsExpanded } from "./input-shortcuts-BDd0Axu9.js";
import { t as OpennessAnimator } from "./input-glyph-model-Bok7nXPn.js";
import { _ as rectsOverlap } from "./layout-DGbpO-ga.js";
import { i as onInputDeviceChange, t as inputDevice } from "./input-device-Dd1CTaHi.js";
// src/ui/input-hints.ts
/**
* Keeps a scene's glyphs current: subscribes to the input-device store, hands the scene a snapshot on every change,
* and drives the expand/collapse openness while the mouse moves. A scene adopts it in a few lines:
*
*   bindInputHints(this, ({ state, settings, openness }) => {
*     const specs = glyphsForShortcut("activate", state, settings);
*     if (specs) glyph.setSpecs(specs).setOpenness(openness);
*     glyph.setVisible(specs !== null);
*   });
*
* Unsubscribes on the scene's SHUTDOWN. Settings have no change event, so they are read at each notification; call
* `hints.refresh()` after a setting changes in the same scene.
*/
var settingsListeners = /* @__PURE__ */ new Set();
/**
* Tells every bound scene a setting that changes the hints (their size, whether they show) was just set, so each
* redelivers its snapshot: the Controls screen over the board calls it, and the board's glyphs resize behind it.
*/
function notifyHintSettingsChanged() {
	for (const listener of [...settingsListeners]) listener();
}
function bindInputHints(scene, apply) {
	const animator = new OpennessAnimator();
	let disposed = false;
	const deliver = () => {
		if (disposed) return;
		const settings = appSession().settings;
		const now = scene.time.now;
		const state = inputDevice();
		animator.retarget(glyphsExpanded(state), now, settings.reducedMotion);
		apply({
			state,
			settings,
			openness: animator.value(now, settings.reducedMotion)
		});
	};
	const tick = () => {
		if (!disposed && animator.animating(scene.time.now, appSession().settings.reducedMotion)) deliver();
	};
	const offInput = onInputDeviceChange(deliver);
	settingsListeners.add(deliver);
	const off = () => {
		offInput();
		settingsListeners.delete(deliver);
	};
	scene.events.on(__webpack_exports__default.Scenes.Events.UPDATE, tick);
	const dispose = () => {
		if (disposed) return;
		disposed = true;
		off();
		scene.events.off(__webpack_exports__default.Scenes.Events.UPDATE, tick);
		scene.events.off(__webpack_exports__default.Scenes.Events.SHUTDOWN, dispose);
	};
	scene.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, dispose);
	deliver();
	return {
		refresh: deliver,
		dispose
	};
}
/** Glyphs are for a keyboard or a pad, which a phone layout (tabbed) is not: desktop and tablet landscape only. */
var glyphsFitLayout = (tabbed) => !tabbed;
/** A base glyph height scaled by the hint size setting (`Settings.glyphSize`, percent), to a whole pixel. */
var scaledGlyphHeight = (base, percent) => Math.max(1, Math.round(base * percent / 100));
/**
* A glyph's base height for a control `controlHeight` tall: it sits inside the control's own padding. The hint size
* setting then scales it (`percent`, default 100 = the base), so a larger hint may overhang the button's own padding:
* `glyphBesideLabel` then finds no room and the glyph hangs outside instead.
*/
function glyphHeightFor(controlHeight, percent = 100) {
	return scaledGlyphHeight(Math.max(14, Math.min(20, Math.floor(controlHeight - 12))), percent);
}
/**
* The glyph right beside the button's word, the pair centered together, or null when the pair (at the glyph's full
* width) does not fit inside the button's own padding. Decided on the full width, so a glyph that is mid-animation
* never flickers in and out of existence. `glyphWidth` and `openness` are the glyph's current ones: the word slides by
* `openness` of the way, so a closed glyph leaves the word exactly where the button put it.
*/
function glyphBesideLabel(button, label, glyphFullWidth, glyphWidth, openness) {
	const total = glyphFullWidth + 6 + label.width;
	const start = label.cx - total / 2;
	if (start < label.minX + 5 || start + total > label.maxX - 5) return null;
	const labelShift = openness * (glyphWidth + 6) / 2;
	return {
		x: label.cx + labelShift - label.width / 2 - 6 - glyphWidth,
		y: button.y + button.height / 2,
		labelShift
	};
}
/** The rect a glyph at `point` covers. */
var glyphRect = (point, width, height) => ({
	x: point.x,
	y: point.y - height / 2,
	width,
	height
});
/** True when a hanging glyph's spot is free of every `obstacles` rect, so it can be drawn without covering anything. */
var hangIsClear = (spot, obstacles) => !obstacles.some((obstacle) => rectsOverlap(spot, obstacle));
/** A glyph hanging just below `anchor`, its right edge on the anchor's right edge (the chrome's MENU button). */
function glyphHangingBelow(anchor, width, height, gap = 3) {
	return {
		x: anchor.x + anchor.width - width,
		y: anchor.y + anchor.height + gap + height / 2
	};
}
/**
* Where a glyph goes when its button is too narrow to hold it: hung just outside, right edges aligned, below the
* button, or above it when below would leave the viewport. Kept inside the viewport horizontally.
*/
function glyphOutsideButton(button, width, height, viewport, gap = 3) {
	const y = button.y + button.height + gap + height <= viewport.y + viewport.height ? button.y + button.height + gap + height / 2 : button.y - gap - height / 2;
	return {
		x: Math.max(viewport.x, Math.min(button.x + button.width - width, viewport.x + viewport.width - width)),
		y
	};
}
/** A glyph on the right edge of a header row `row` tall that starts at `top`, `padX` in from `panel`'s right edge. */
function glyphRightInRow(panel, top, row, width, padX) {
	return {
		x: panel.x + panel.width - padX - width,
		y: top + row / 2
	};
}
/**
* A stable identity for a spec list, so a scene re-sets its glyph only when what it draws actually changed. A pad
* glyph's picture depends on more than its label (two families share "A" or a shoulder label but draw a different
* shape, color or art), so those are part of the identity.
*/
var specsSignature = (specs) => specs === null ? "" : specs.map((spec) => spec.kind === "key" ? `key:${spec.label}` : `pad:${spec.label}:${spec.shape}:${spec.symbol ?? ""}:${spec.color ?? ""}:${spec.art ?? ""}`).join("|");
/** The strip's height for a hint size: it grows with its glyphs, never below the base. */
var legendHeightFor = (percent) => Math.max(22, scaledGlyphHeight(16, percent) + 6);
var LEGEND_GLYPH_TEXT_GAP = 5;
var LEGEND_ITEM_GAP = 12;
/** Lays a strip's items in a row from x 0: each its glyph, then its words. Returns the slots and the strip's width. */
function legendLayout(items) {
	let x = 8;
	const slots = [];
	items.forEach((item, index) => {
		if (index > 0) x += LEGEND_ITEM_GAP;
		const glyphX = x;
		const textX = glyphX + item.glyphWidth + (item.glyphWidth > 0 ? LEGEND_GLYPH_TEXT_GAP : 0);
		slots.push({
			glyphX,
			textX
		});
		x = textX + item.textWidth;
	});
	return {
		slots,
		width: x + 8
	};
}
/**
* The strip's rect above a focused card, centered on it and kept inside the viewport; below the card when there is no
* room above.
*/
function legendRect(card, size, viewport, gap = 4) {
	const above = card.y - gap - size.height;
	const y = above >= viewport.y ? above : card.y + card.height + gap;
	const centered = card.x + card.width / 2 - size.width / 2;
	return {
		x: Math.max(viewport.x, Math.min(centered, viewport.x + viewport.width - size.width)),
		y,
		width: size.width,
		height: size.height
	};
}
/**
* What the focused-card strip says: "A Select · Y Inspect · B Back" ("Enter Select · I Inspect · Esc Back" on a
* keyboard). The last item says what Esc / B does right now: "Back" when there is something to back out of, "Pause"
* when the board is idle and it opens Pause. Inspect adds "hold to zoom" while the zoom is on (Card hover size is not
* "off": `docs/controller-support.md` decision 8).
*/
function legendSegments(cancelMeans, zoom = true, activateText = "Select") {
	return [
		{
			id: "activate",
			text: activateText
		},
		{
			id: "inspect",
			text: zoom ? "Inspect · hold to zoom" : "Inspect"
		},
		{
			id: "cancel",
			text: cancelMeans === "back" ? "Back" : "Pause"
		}
	];
}
/** Whether the "[ ] Zones" hint at `x` clears the owed-Forced-Action note, whose left edge is `noteLeft` (null: no note). */
var zonesHintFits = (x, noteLeft, percent = 100) => noteLeft === null || x + Math.round(150 * percent / 100) + 8 <= noteLeft;
/** The targeting panel's Cancel label: the Esc hint stays as text until a key or pad is in use, then it is a glyph. */
var cancelLabel = (hinted, glyphSet) => hinted && glyphSet === null ? "Cancel · Esc" : "Cancel";
/** The same rule by form factor, for scenes that do not carry the board's `tabbed` flag (the decision popup, the villain phase). */
var glyphsFitFormFactor = (formFactor) => formFactor === "desktop" || formFactor === "tabletLandscape";
export { zonesHintFits as _, glyphOutsideButton as a, glyphsFitFormFactor as c, legendHeightFor as d, legendLayout as f, specsSignature as g, scaledGlyphHeight as h, glyphHeightFor as i, glyphsFitLayout as l, legendSegments as m, glyphBesideLabel as n, glyphRect as o, legendRect as p, glyphHangingBelow as r, glyphRightInRow as s, cancelLabel as t, hangIsClear as u, bindInputHints as v, notifyHintSettingsChanged as y };
