import "./phaser.esm-BDwlYpnm.js";
import { S as typeRole, _ as signal, b as surface, d as hit, o as border, v as statHue } from "./tokens-73oS1jOt.js";
import { r as tooltipContentOf } from "./term-text-model-DQS9Vdfn.js";
import { n as McButton } from "./widgets-BW_6LTr4.js";
import { n as McTermText, t as McTooltip } from "./tooltip-Ds9698kY.js";
import { l as textStyle } from "./theme-Cwdm7LOU.js";
// src/view/guide-callout-model.ts
/**
* `McGuideCallout`'s view model (guided mode G4a, `docs/guided-mode.md` §4): where the anchored yellow
* guide callout sits, given the viewport, its anchor (the board thing it's teaching, if any) and the
* callout's own measured content size.
*
* **Anchored.** Mirrors `McTooltip`'s own flip/clamp shape (`ui/tooltip.ts`): the callout prefers one
* side of the anchor (`preferredSide`), flips to the other when the preferred side doesn't fit inside
* `viewport` shrunk by `gutter`, and centers on the anchor horizontally, clamped so the whole box stays
* inside the gutter. The arrow tip tracks the anchor's own center, clamped so it never draws past the
* callout's rounded corners (`arrowMargin` in from each edge).
*
* **No anchor** (an opportunistic tip with nothing specific on the board to point at, or the very first
* lesson step before anything is drawn): the callout centers horizontally and sits near the bottom of the
* viewport, `side: "center"`, no arrow.
*/
var DEFAULT_GUTTER = 16;
var DEFAULT_GAP = 12;
var DEFAULT_ARROW_SIZE = 10;
/** How far the arrow tip is kept from the callout's own corners, so its triangle never draws outside the box. */
var ARROW_MARGIN = 20;
var clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max));
function guideCalloutLayoutOf(input) {
	const { viewport, width, height } = input;
	const gutter = input.gutter ?? DEFAULT_GUTTER;
	const gap = input.gap ?? DEFAULT_GAP;
	const arrowSize = input.arrowSize ?? DEFAULT_ARROW_SIZE;
	const minX = viewport.x + gutter;
	const maxX = viewport.x + viewport.width - gutter - width;
	if (!input.anchor) return {
		rect: {
			x: clamp(viewport.x + (viewport.width - width) / 2, minX, maxX),
			y: clamp(viewport.y + viewport.height - height - gutter, viewport.y + gutter, viewport.y + viewport.height - height - gutter),
			width,
			height
		},
		side: "center",
		arrowX: null
	};
	const anchor = input.anchor;
	const clearance = gap + arrowSize;
	const fitsBelow = anchor.y + anchor.height + clearance + height <= viewport.y + viewport.height - gutter;
	const fitsAbove = anchor.y - clearance - height >= viewport.y + gutter;
	let side = input.preferredSide;
	if (side === "below" && !fitsBelow && fitsAbove) side = "above";
	else if (side === "above" && !fitsAbove && fitsBelow) side = "below";
	const y = side === "below" ? clamp(anchor.y + anchor.height + clearance, viewport.y + gutter, viewport.y + viewport.height - gutter - height) : clamp(anchor.y - clearance - height, viewport.y + gutter, viewport.y + viewport.height - gutter - height);
	const anchorCenterX = anchor.x + anchor.width / 2;
	const x = clamp(anchorCenterX - width / 2, minX, maxX);
	const arrowX = clamp(anchorCenterX, x + ARROW_MARGIN, x + width - ARROW_MARGIN);
	return {
		rect: {
			x,
			y,
			width,
			height
		},
		side,
		arrowX
	};
}
/** Gap between the two exit controls, right-aligned in the callout's own top row. */
var EXIT_GAP = 6;
/**
* Both top-row exits (§3.10 "never locked in"), right-aligned inside the callout, each a hit area at
* least `hit.target` on a side and never overlapping the other — Stop sits flush against the callout's
* own right padding, Skip sits immediately to its left. The widget draws Stop as a small × glyph (its
* `stopLabelWidth` is a few px), not the full "Stop tutorial" wording, precisely so this still fits on a
* 390px phone even with the `GUIDE` stamp/step label sharing the row and "Skip this step" spelled out.
*/
function guideCalloutExitsLayoutOf(input) {
	const { rect, pad, rowCenterY, skipLabelWidth, stopLabelWidth } = input;
	const stopWidth = Math.max(stopLabelWidth, hit.target);
	const stopX = rect.x + rect.width - pad - stopWidth;
	const stop = {
		x: stopX,
		y: rowCenterY - hit.target / 2,
		width: stopWidth,
		height: hit.target
	};
	const skipWidth = Math.max(skipLabelWidth, hit.target);
	return {
		stop,
		skip: {
			x: stopX - EXIT_GAP - skipWidth,
			y: rowCenterY - hit.target / 2,
			width: skipWidth,
			height: hit.target
		}
	};
}
/**
* The inline "Stop the tutorial?" confirm row that replaces the callout's own top row once its × is tapped once
* (guided mode G11 fix wave 2, `docs/guided-mode.md` §4 G11: "the phone and portrait × stops the tutorial in one
* tap, with no label"). Mirrors `guideCalloutExitsLayoutOf`'s own right-alignment shape — same row, same `pad`,
* same `hit.target` floor — so the confirm row never overflows a 390px phone either.
*/
function guideCalloutStopConfirmLayoutOf(input) {
	const { rect, pad, rowCenterY, stopLabelWidth, keepGoingLabelWidth } = input;
	const stopWidth = Math.max(stopLabelWidth, hit.target);
	const stopX = rect.x + rect.width - pad - stopWidth;
	const stop = {
		x: stopX,
		y: rowCenterY - hit.target / 2,
		width: stopWidth,
		height: hit.target
	};
	const keepGoingWidth = Math.max(keepGoingLabelWidth, hit.target);
	const keepGoingX = stopX - EXIT_GAP - keepGoingWidth;
	return {
		stop,
		keepGoing: {
			x: keepGoingX,
			y: rowCenterY - hit.target / 2,
			width: keepGoingWidth,
			height: hit.target
		},
		questionWidth: Math.max(0, keepGoingX - EXIT_GAP - (rect.x + pad))
	};
}
// src/ui/guide-callout.ts
var PAD = 20;
var MAX_WIDTH = 400;
var BUTTON_TYPE = {
	...typeRole.label,
	size: 13
};
var STAMP_TYPE = {
	...typeRole.label,
	size: 10
};
var TITLE_TYPE = { ...typeRole.barTitle };
/** Padding on each side of the `GUIDE` ink stamp's own label, sizing the box to the measured text (mirrors `ui/guide-panel.ts`'s own `STAMP_PAD`). */
var STAMP_PAD = 8;
/** The anchored yellow guide callout. */
var McGuideCallout = class {
	container;
	#scene;
	#options;
	#tooltip;
	#objects = [];
	#body = null;
	#focusables = [];
	#focusIndex = -1;
	#focusRing;
	#primaryLabel = null;
	constructor(scene, options = {}) {
		this.#scene = scene;
		this.#options = options;
		this.container = scene.add.container(0, 0);
		this.#tooltip = new McTooltip(scene);
		this.#focusRing = scene.add.graphics();
	}
	/** Redraws the callout for `content`, anchored at `anchorRect` (or centered near the bottom when `null`) within `viewport`. */
	update(content, anchorRect, viewport) {
		this.#tooltip.hide();
		this.#teardown();
		const scene = this.#scene;
		const width = Math.min(MAX_WIDTH, viewport.width - 32);
		const innerWidth = width - 40;
		const objects = [];
		const confirmingStop = Boolean(content.confirmingStop && this.#options.onStop);
		const stampHeight = 20;
		const stamp = confirmingStop ? null : scene.add.graphics();
		const stampLabel = confirmingStop ? null : scene.add.text(0, 0, "GUIDE", textStyle(STAMP_TYPE, surface.paper.hex)).setOrigin(0, .5);
		const stampWidth = stampLabel?.width ? stampLabel.width + 16 : 0;
		const stepLabel = !confirmingStop && content.stepLabel ? scene.add.text(0, 0, content.stepLabel.toUpperCase(), textStyle(STAMP_TYPE, surface.inkOnHue.hex)) : null;
		let skipLabel = null;
		let skipUnderline = null;
		let skipZone = null;
		if (!confirmingStop && this.#options.onSkip) {
			const label = content.skipLabel ?? "Skip this step";
			skipLabel = scene.add.text(0, 0, label.toUpperCase(), textStyle(STAMP_TYPE, surface.inkOnHue.hex));
			skipUnderline = scene.add.graphics();
		}
		let stopLabel = null;
		let stopZone = null;
		if (!confirmingStop && this.#options.onStop) stopLabel = scene.add.text(0, 0, "×", {
			...textStyle(STAMP_TYPE, surface.inkOnHue.hex),
			fontSize: "20px"
		}).setOrigin(.5, .5);
		let closeLabel = null;
		let closeZone = null;
		if (!confirmingStop && content.showClose) closeLabel = scene.add.text(0, 0, "×", {
			...textStyle(TITLE_TYPE, surface.inkOnHue.hex),
			fontSize: "24px"
		}).setOrigin(.5, .5);
		let confirmQuestion = null;
		let confirmStopLabel = null;
		let confirmKeepGoingLabel = null;
		let confirmKeepGoingUnderline = null;
		if (confirmingStop) {
			confirmQuestion = scene.add.text(0, 0, "Stop the tutorial?", textStyle({
				...typeRole.label,
				size: 12
			}, surface.inkOnHue.hex));
			confirmStopLabel = scene.add.text(0, 0, "STOP", textStyle(STAMP_TYPE, statHue.atk.hex));
			confirmKeepGoingLabel = scene.add.text(0, 0, "KEEP GOING", textStyle(STAMP_TYPE, surface.inkOnHue.hex));
			confirmKeepGoingUnderline = scene.add.graphics();
		}
		const title = scene.add.text(0, 0, content.title.toUpperCase(), textStyle(TITLE_TYPE, surface.inkOnHue.hex)).setWordWrapWidth(innerWidth, true);
		const body = new McTermText(scene, {
			x: 0,
			y: 0,
			width: innerWidth,
			text: content.body,
			color: surface.inkOnHue.hex,
			onTermOpen: (term, rect, block) => this.#openTooltip(term, rect, viewport, block),
			onTermClose: () => this.#tooltip.hide()
		});
		this.#body = body;
		const hasButtons = Boolean(content.secondaryLabel || content.primaryLabel);
		const buttonRowHeight = hasButtons ? hit.target : 0;
		let continueHint = null;
		if (!hasButtons && content.continueHint) continueHint = scene.add.text(0, 0, content.continueHint, {
			...textStyle(typeRole.emphasis, surface.inkOnHue.hex),
			fontStyle: "italic"
		}).setWordWrapWidth(innerWidth, true);
		const hintRowHeight = continueHint ? continueHint.height : 0;
		let nudge = null;
		if (content.nudge) nudge = scene.add.text(0, 0, content.nudge, { ...textStyle({
			...typeRole.body,
			size: 11
		}, surface.inkOnHue.hex, .7) }).setWordWrapWidth(innerWidth, true);
		const nudgeRowHeight = nudge ? nudge.height + 8 : 0;
		let y = PAD;
		y += 30;
		y += title.height + 10;
		y += body.height + (hasButtons || continueHint ? 16 : 0);
		y += nudgeRowHeight;
		y += buttonRowHeight + hintRowHeight;
		y += PAD;
		const layout = guideCalloutLayoutOf({
			viewport,
			anchor: anchorRect,
			width,
			height: y,
			preferredSide: content.preferredSide ?? "below"
		});
		const { rect } = layout;
		const panel = scene.add.graphics();
		paintCalloutPanel(panel, rect, layout.side, layout.arrowX);
		objects.push(panel);
		let cy = rect.y + PAD;
		const focusables = [];
		if (confirmingStop && confirmQuestion && confirmStopLabel && confirmKeepGoingLabel && confirmKeepGoingUnderline) {
			const confirm = guideCalloutStopConfirmLayoutOf({
				rect,
				pad: PAD,
				rowCenterY: cy,
				stopLabelWidth: confirmStopLabel.width,
				keepGoingLabelWidth: confirmKeepGoingLabel.width
			});
			confirmQuestion.setWordWrapWidth(confirm.questionWidth, true);
			confirmQuestion.setPosition(rect.x + PAD, cy - confirmQuestion.height / 2);
			objects.push(confirmQuestion);
			confirmKeepGoingLabel.setPosition(confirm.keepGoing.x + (confirm.keepGoing.width - confirmKeepGoingLabel.width) / 2, cy - confirmKeepGoingLabel.height / 2);
			confirmKeepGoingUnderline.lineStyle(1.5, surface.inkOnHue.hex, 1).lineBetween(confirmKeepGoingLabel.x, confirmKeepGoingLabel.y + confirmKeepGoingLabel.height, confirmKeepGoingLabel.x + confirmKeepGoingLabel.width, confirmKeepGoingLabel.y + confirmKeepGoingLabel.height);
			const keepGoingZone = makeZoneAt(scene, confirm.keepGoing, () => this.#options.onStopCancel?.());
			objects.push(confirmKeepGoingLabel, confirmKeepGoingUnderline, keepGoingZone);
			focusables.push({
				rect: confirm.keepGoing,
				activate: () => this.#options.onStopCancel?.()
			});
			confirmStopLabel.setPosition(confirm.stop.x + confirm.stop.width / 2, confirm.stop.y + confirm.stop.height / 2);
			confirmStopLabel.setOrigin(.5, .5);
			const stopConfirmZone = makeZoneAt(scene, confirm.stop, () => this.#options.onStop?.());
			objects.push(confirmStopLabel, stopConfirmZone);
			focusables.push({
				rect: confirm.stop,
				activate: () => this.#options.onStop?.()
			});
		} else if (stamp && stampLabel) {
			stamp.fillStyle(surface.ink.hex, 1).fillRect(rect.x + PAD, cy - stampHeight / 2, stampWidth, stampHeight);
			stampLabel.setPosition(rect.x + PAD + STAMP_PAD, cy);
			objects.push(stamp, stampLabel);
			if (stepLabel) {
				stepLabel.setPosition(rect.x + PAD + stampWidth + 10, cy - stepLabel.height / 2);
				objects.push(stepLabel);
			}
			const exits = guideCalloutExitsLayoutOf({
				rect,
				pad: PAD,
				rowCenterY: cy,
				skipLabelWidth: skipLabel?.width ?? 0,
				stopLabelWidth: stopLabel?.width ?? 0
			});
			if (skipLabel && skipUnderline) {
				skipLabel.setPosition(exits.skip.x + (exits.skip.width - skipLabel.width) / 2, cy - skipLabel.height / 2);
				skipUnderline.lineStyle(1.5, surface.inkOnHue.hex, 1).lineBetween(skipLabel.x, skipLabel.y + skipLabel.height, skipLabel.x + skipLabel.width, skipLabel.y + skipLabel.height);
				skipZone = makeZoneAt(scene, exits.skip, () => this.#options.onSkip?.());
				objects.push(skipLabel, skipUnderline, skipZone);
				focusables.push({
					rect: exits.skip,
					activate: () => this.#options.onSkip?.()
				});
			}
			if (stopLabel) {
				const stopRect = exits.stop;
				stopLabel.setPosition(stopRect.x + stopRect.width / 2, stopRect.y + stopRect.height / 2);
				stopZone = makeZoneAt(scene, stopRect, () => (this.#options.onStopRequest ?? this.#options.onStop)?.());
				objects.push(stopLabel, stopZone);
				focusables.push({
					rect: stopRect,
					activate: () => (this.#options.onStopRequest ?? this.#options.onStop)?.()
				});
			}
			if (closeLabel) {
				const closeInset = (skipLabel ? exits.skip.width + 6 : 0) + (stopLabel ? exits.stop.width + 6 : 0);
				closeLabel.setPosition(rect.x + rect.width - PAD - 8 - closeInset, cy);
				closeZone = makeLinkZone(scene, closeLabel, () => this.#options.onClose?.());
				objects.push(closeLabel, closeZone);
				focusables.push({
					rect: {
						x: closeLabel.x - 12,
						y: closeLabel.y - 12,
						width: 24,
						height: 24
					},
					activate: () => this.#options.onClose?.()
				});
			}
		}
		cy += 30;
		title.setPosition(rect.x + PAD, cy);
		objects.push(title);
		cy += title.height + 10;
		body.container.setPosition(rect.x + PAD, cy);
		objects.push(body.container);
		cy += body.height + (hasButtons || continueHint || nudge ? 16 : 0);
		if (nudge) {
			nudge.setPosition(rect.x + PAD, cy);
			objects.push(nudge);
			cy += nudge.height + 8;
		}
		this.#primaryLabel = content.primaryLabel ?? null;
		if (hasButtons) {
			const gap = 12;
			const hasBoth = Boolean(content.secondaryLabel) && Boolean(content.primaryLabel);
			const secondaryWidth = hasBoth ? (innerWidth - gap) / 2 : innerWidth;
			const primaryWidth = hasBoth ? (innerWidth - gap) / 2 : innerWidth;
			let bx = rect.x + PAD;
			if (content.secondaryLabel) {
				const secondaryRect = {
					x: bx,
					y: cy,
					width: secondaryWidth,
					height: hit.target
				};
				const secondary = new McButton(scene, {
					kind: "secondary",
					label: content.secondaryLabel,
					type: BUTTON_TYPE,
					rect: secondaryRect,
					tint: {
						fill: surface.paper.hex,
						ink: surface.ink.hex
					},
					onClick: () => this.#options.onSecondary?.()
				});
				objects.push(secondary.container);
				focusables.push({
					rect: secondaryRect,
					activate: () => this.#options.onSecondary?.()
				});
				bx += secondaryWidth + gap;
			}
			if (content.primaryLabel) {
				const primaryRect = {
					x: bx,
					y: cy,
					width: primaryWidth,
					height: hit.target
				};
				const primary = new McButton(scene, {
					kind: "primary",
					label: content.primaryLabel,
					type: BUTTON_TYPE,
					rect: primaryRect,
					tint: {
						fill: surface.ink.hex,
						ink: surface.paper.hex
					},
					onClick: () => this.#options.onPrimary?.()
				});
				objects.push(primary.container);
				focusables.push({
					rect: primaryRect,
					activate: () => this.#options.onPrimary?.()
				});
			}
		} else if (continueHint) {
			continueHint.setPosition(rect.x + PAD, cy);
			objects.push(continueHint);
		}
		this.#focusables = focusables;
		this.#focusIndex = -1;
		this.#focusRing.clear();
		this.#objects = objects;
		this.container.add(objects);
		this.container.add(this.#focusRing);
		this.#scene.children.bringToTop(this.container);
	}
	#openTooltip(term, anchorRect, viewport, block) {
		const content = tooltipContentOf(term);
		if (!content) return;
		this.#body?.setTermsEnabled((id) => id === term.id);
		this.#tooltip.show(anchorRect, content, viewport, () => this.#options.onOpenGlossary?.(content.title), () => this.#body?.setTermsEnabled(() => true), block);
	}
	/** Every focusable control's own on-screen rect plus the open tooltip's link rect, if any — a headless click-through's only way to find canvas-drawn controls (`scenes/guide-callout-demo.ts`'s dev-only hook). */
	debugRects() {
		return {
			focusables: this.#focusables.map((f) => f.rect),
			tooltipLink: this.#tooltip.linkRect
		};
	}
	/**
	* Every term the body resolved, in reading order, for a headless test to hover/tap by rect (mirrors
	* `McTermText.debugTermRects`) — offset by the body's own container position, since `McTermText` is
	* always constructed at the origin here and repositioned as a whole once the callout's own box is laid
	* out, so its term rects are local to that container rather than the screen.
	*/
	debugTermRects() {
		const body = this.#body;
		if (!body) return [];
		const dx = body.container.x;
		const dy = body.container.y;
		return body.debugTermRects().map(({ id, rect }) => ({
			id,
			rect: {
				...rect,
				x: rect.x + dx,
				y: rect.y + dy
			}
		}));
	}
	/** Tab-cycles the callout's own buttons (skip, close, secondary, primary) — not the body's terms. */
	focusNext(direction = 1) {
		if (this.#focusables.length === 0) return false;
		this.#focusIndex = (this.#focusIndex + direction + this.#focusables.length) % this.#focusables.length;
		this.#drawFocusRing();
		return true;
	}
	/** Activates whichever button keyboard focus (`focusNext`) is currently on, if any. */
	activateFocused() {
		this.#focusables[this.#focusIndex]?.activate();
	}
	/**
	* Sets keyboard focus directly to `index` (clamped into range; no focusables clears it) — mirrors
	* `McGuidePanel#focusAt`'s own doc comment: `BoardGuideMount` owns the persistent focus index across board
	* redraws, since this widget is rebuilt fresh every redraw and `update()` always resets `#focusIndex` to -1.
	*/
	focusAt(index) {
		if (this.#focusables.length === 0) this.#focusIndex = -1;
		else this.#focusIndex = Math.min(Math.max(index, 0), this.#focusables.length - 1);
		this.#drawFocusRing();
	}
	/** The Enter shortcut: fires the primary action directly, regardless of Tab focus. No-op with no primary. */
	activatePrimary() {
		if (this.#primaryLabel) this.#options.onPrimary?.();
	}
	/** Clears keyboard focus and its ring. */
	blur() {
		this.#focusIndex = -1;
		this.#focusRing.clear();
	}
	#drawFocusRing() {
		this.#focusRing.clear();
		const target = this.#focusables[this.#focusIndex];
		if (!target) return;
		this.#focusRing.lineStyle(border.control, surface.inkOnHue.hex, 1).strokeRect(target.rect.x - 3, target.rect.y - 3, target.rect.width + 6, target.rect.height + 6);
	}
	/**
	* The host scene's own Escape handling (see the module header's "Keyboard" and "The Escape contract"
	* sections, `docs/guided-mode.md` §3.10): closes an open tooltip first; once there's none left open,
	* Escape always counts the step as skipped, via `onSkip` — never `onClose` (Escape isn't "stop", it's
	* the fast way to move past one step). This never returns without acting when either callback exists.
	*/
	handleEscape() {
		if (this.#tooltip.handleEscape()) return true;
		if (this.#options.onSkip) {
			this.#options.onSkip();
			return true;
		}
		if (this.#options.onClose) {
			this.#options.onClose();
			return true;
		}
		return false;
	}
	#teardown() {
		for (const object of this.#objects) object.destroy();
		this.#objects = [];
		this.#body?.destroy();
		this.#body = null;
	}
	destroy() {
		this.#teardown();
		this.#tooltip.destroy();
		this.#focusRing.destroy();
		this.container.destroy(true);
	}
};
/** A zone at least `hit.target` on a side, centered on `label`, for a link-styled control with no button chrome. */
function makeLinkZone(scene, label, onClick) {
	const w = Math.max(label.width, hit.target);
	const h = Math.max(label.height, hit.target);
	const zone = scene.add.zone(label.x + label.width / 2 - w / 2, label.y + label.height / 2 - h / 2, w, h).setOrigin(0, 0).setInteractive({ useHandCursor: true });
	zone.on("pointerup", onClick);
	return zone;
}
/** A zone at an already-computed rect (`guideCalloutExitsLayoutOf`'s own output) — unlike `makeLinkZone`, this doesn't recenter on a label, since the exits' rects are already the final, non-overlapping layout. */
function makeZoneAt(scene, rect, onClick) {
	const zone = scene.add.zone(rect.x, rect.y, rect.width, rect.height).setOrigin(0, 0).setInteractive({ useHandCursor: true });
	zone.on("pointerup", onClick);
	return zone;
}
var ARROW_SIZE = 10;
/** The yellow ink-bordered panel and its arrow toward the anchor, mirroring `McTooltip#draw`'s own shape. */
function paintCalloutPanel(g, rect, side, arrowX) {
	g.fillStyle(signal.caution.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
	g.lineStyle(border.object, surface.inkOnHue.hex, 1).strokeRect(rect.x, rect.y, rect.width, rect.height);
	if (side === "center" || arrowX === null) return;
	g.fillStyle(signal.caution.hex, 1);
	const tipX = arrowX;
	if (side === "below") {
		g.fillTriangle(tipX - ARROW_SIZE, rect.y, tipX + ARROW_SIZE, rect.y, tipX, rect.y - ARROW_SIZE);
		g.lineStyle(border.object, surface.inkOnHue.hex, 1);
		g.lineBetween(tipX - ARROW_SIZE, rect.y, tipX, rect.y - ARROW_SIZE);
		g.lineBetween(tipX, rect.y - ARROW_SIZE, tipX + ARROW_SIZE, rect.y);
	} else {
		const by = rect.y + rect.height;
		g.fillTriangle(tipX - ARROW_SIZE, by, tipX + ARROW_SIZE, by, tipX, by + ARROW_SIZE);
		g.lineStyle(border.object, surface.inkOnHue.hex, 1);
		g.lineBetween(tipX - ARROW_SIZE, by, tipX, by + ARROW_SIZE);
		g.lineBetween(tipX, by + ARROW_SIZE, tipX + ARROW_SIZE, by);
	}
}
export { McGuideCallout as t };
