import "./phaser.esm-BDwlYpnm.js";
import { S as typeRole, _ as signal, b as surface, d as hit, f as ink, o as border } from "./tokens-73oS1jOt.js";
import { r as tooltipContentOf } from "./term-text-model-DQS9Vdfn.js";
import { n as VariableListScroll, t as McScrollRegion } from "./scroll-region-CnEyiPF4.js";
import { d as dashedRect, h as fitWrapped, n as McButton } from "./widgets-BW_6LTr4.js";
import { n as onTap } from "./tap-Dadqy6dX.js";
import { n as McTermText, t as McTooltip } from "./tooltip-Ds9698kY.js";
import { l as textStyle } from "./theme-Cwdm7LOU.js";
/** The header's own total height — one row normally, two when the exits row is shown. */
function guidePanelHeaderHeightOf(hasExitsRow) {
	return 56 + (hasExitsRow ? 32 : 0);
}
/** The rail's width as a share of the reference viewport it was designed at (`REFERENCE_VIEWPORTS` in `view/layout.ts`). */
var RAIL_WIDTH_RATIO = {
	desktop: 340 / 1440,
	tabletLandscape: 300 / 1024
};
/** The fallback ratio for a form factor the rail isn't designed for (phone/tablet portrait use `McGuideCallout` instead, never this rail). */
var DEFAULT_RAIL_WIDTH_RATIO = 300 / 1024;
/**
* The open rail's own width for a viewport of `viewportWidth` at `formFactor` — proportional to the design
* canvases' own reference widths (desktop ~340 of 1440, tablet landscape ~300 of 1024), not a fixed pixel
* count, so the rail keeps its own proportion of the table on a wider or narrower window of the same
* form factor rather than eating a growing (or shrinking) share of it.
*/
function guideRailWidthFor(viewportWidth, formFactor) {
	const ratio = RAIL_WIDTH_RATIO[formFactor] ?? DEFAULT_RAIL_WIDTH_RATIO;
	return Math.round(viewportWidth * ratio);
}
function guidePanelLayoutOf(input) {
	const { rect, hasLessonList, lessonRowCount, bodyContentHeight, footerHeight } = input;
	const headerHeight = input.headerHeight ?? 56;
	const header = {
		x: rect.x,
		y: rect.y,
		width: rect.width,
		height: headerHeight
	};
	const lessonListHeight = hasLessonList && lessonRowCount > 0 ? 20 + lessonRowCount * 34 + 10 : 0;
	const lessonList = lessonListHeight > 0 ? {
		x: rect.x,
		y: rect.y + header.height,
		width: rect.width,
		height: lessonListHeight
	} : null;
	const bodyTop = rect.y + header.height + lessonListHeight + 16;
	const footerTop = Math.max(bodyTop, rect.y + rect.height - footerHeight);
	const footer = {
		x: rect.x,
		y: footerTop,
		width: rect.width,
		height: rect.y + rect.height - footerTop
	};
	const body = {
		x: rect.x,
		y: bodyTop,
		width: rect.width,
		height: Math.max(0, footerTop - bodyTop)
	};
	return {
		header,
		lessonList,
		body,
		bodyContentHeight,
		footer,
		scrollable: bodyContentHeight > body.height
	};
}
/**
* The slim collapsed tab's own rect at the rail's edge — a "slim yellow tab on the rail edge that
* re-expands it" (docs/guided-mode.md §4 G4b), drawn instead of the full panel once collapsed. Sits at the
* same edge the open rail would occupy (`side`), full height, `GUIDE_PANEL_COLLAPSED_WIDTH` wide.
*/
function guidePanelCollapsedRectOf(viewport, side) {
	const width = 44;
	return {
		x: side === "left" ? viewport.x : viewport.x + viewport.width - width,
		y: viewport.y,
		width,
		height: viewport.height
	};
}
/** Gap between the header row's own context label and the collapse control (guided-mode.md §4 G10d fix: the
* label overlapped "‹ COLLAPSE" for a long context string like "PROTECTION · TRY IT" at 1024/1440 widths). */
var CONTEXT_LABEL_GAP = 12;
/**
* The header row's own context label (`McGuidePanelContent.contextLabel`, e.g. "PROTECTION · TRY IT") must never
* reach into the collapse control's own hit area — this is the max width the widget should draw (or truncate) it
* to, computed purely from the row's own geometry (stamp box width, collapse control width), the same
* "measure first, lay out second" split `guidePanelHeaderExitsLayoutOf` already uses. Never negative — a rail
* narrower than the stamp + collapse control together (shouldn't happen at any real viewport) just leaves no
* room at all rather than a negative width the widget would have to clamp itself.
*/
function guidePanelContextLabelMaxWidthOf(input) {
	const { rect, stampWidth, collapseWidth } = input;
	const labelStart = rect.x + 20 + stampWidth + 10;
	const labelEnd = rect.x + rect.width - 20 - collapseWidth - CONTEXT_LABEL_GAP;
	return Math.max(0, labelEnd - labelStart);
}
/** Gap between the exits row's own right-aligned controls (Skip this step, Stop tutorial). */
var HEADER_EXIT_GAP = 16;
/**
* The header's own second row (`GUIDE_PANEL_EXITS_ROW_HEIGHT`, `guidePanelHeaderHeightOf`): Stop sits
* flush against the panel's own right padding, Skip (when shown) sits to its left. Each hit area is at
* least `hit.target` on a side and never overlaps its neighbor, mirroring `guideCalloutExitsLayoutOf`'s
* own right-to-left packing. Collapse stays on the header's first row — it's a structural control, not
* one of the §3.10 exits, so it isn't part of this row at all and can't collide with either.
*/
function guidePanelHeaderExitsLayoutOf(input) {
	const { rect, rowCenterY, skipLabelWidth, stopLabelWidth } = input;
	const rowHeight = hit.target;
	const rowY = rowCenterY - rowHeight / 2;
	const stopWidth = Math.max(stopLabelWidth, hit.target);
	const stopX = rect.x + rect.width - 20 - stopWidth;
	const stop = {
		x: stopX,
		y: rowY,
		width: stopWidth,
		height: rowHeight
	};
	let skip = null;
	if (skipLabelWidth != null) {
		const skipWidth = Math.max(skipLabelWidth, hit.target);
		skip = {
			x: stopX - HEADER_EXIT_GAP - skipWidth,
			y: rowY,
			width: skipWidth,
			height: rowHeight
		};
	}
	return {
		skip,
		stop
	};
}
// src/ui/guide-panel.ts
var STAMP_TYPE = {
	...typeRole.label,
	size: 10
};
var TITLE_TYPE = { ...typeRole.barTitle };
var BUTTON_TYPE = {
	...typeRole.label,
	size: 13
};
var ROW_TYPE = {
	...typeRole.rowTitle,
	size: 12
};
/** The step's own body and tip: larger than the table's 11px body, since the rail is desktop-only and read at arm's length. */
var BODY_TYPE = {
	...typeRole.body,
	size: 13
};
var TIP_TAG_WIDTH = 30;
/** Padding on each side of the `GUIDE` ink stamp's own label, sizing the box to the measured text (G4b desktop overflow fix). */
var STAMP_PAD = 8;
/**
* Inset applied to a swatch-legend extra row (T02's resource-icon legend) so its swatch doesn't touch the
* extra block's own left border. A check/number/current row (D02's villain-phase step list) stays flush with
* the box edge, matching that tile's own full-bleed row highlight — only a `swatch` row gets this inset.
*/
var EXTRA_ROW_SWATCH_INSET = 12;
var FOOTER_PAD_TOP = 16;
/** `#drawExpanded`'s own floor for its inner content width (guided mode G11 fix wave 2) — comfortably narrower
* than any real rail width (`view/guide-panel-model.ts#guideRailWidthFor`'s own minimum), but never negative,
* so a too-narrow rect degrades to a tight-but-legible panel instead of throwing inside `McLazyText`. */
var MIN_EXPANDED_INNER_WIDTH = 160;
var FOOTER_PAD_BOTTOM = 20;
var TICK_HEIGHT = 6;
var TICK_GAP = 4;
/** The collapsible yellow guide side rail (desktop, tablet landscape). */
var McGuidePanel = class {
	container;
	#scene;
	#options;
	#tooltip;
	#bodyScroll = new VariableListScroll();
	#objects = [];
	#body = null;
	#scrollRegion = null;
	#focusables = [];
	#focusIndex = -1;
	#focusRing;
	#primaryLabel = null;
	#collapsed = false;
	#content = null;
	#rect = null;
	#lastTitle = null;
	constructor(scene, options = {}) {
		this.#scene = scene;
		this.#options = options;
		this.container = scene.add.container(0, 0);
		this.#tooltip = new McTooltip(scene);
		this.#focusRing = scene.add.graphics();
	}
	/** Redraws the panel for `content` at `rect` — the rail's own on-screen rect, already sized by `guideRailWidthFor`. */
	update(content, rect) {
		this.#content = content;
		this.#rect = rect;
		if (content.title !== this.#lastTitle) {
			this.#bodyScroll.reset();
			this.#lastTitle = content.title;
		}
		this.#redraw();
	}
	/** Collapses to the slim rail-edge tab. Idempotent. */
	collapse() {
		if (this.#collapsed) return;
		this.#collapsed = true;
		this.#redraw();
	}
	/** Expands back to the full panel. Idempotent. */
	expand() {
		if (!this.#collapsed) return;
		this.#collapsed = false;
		this.#redraw();
	}
	get collapsed() {
		return this.#collapsed;
	}
	#redraw() {
		this.#tooltip.hide();
		this.#teardown();
		if (!this.#content || !this.#rect) return;
		if (this.#collapsed) this.#drawCollapsed(this.#rect);
		else this.#drawExpanded(this.#content, this.#rect);
		this.#scene.children.bringToTop(this.container);
	}
	#drawCollapsed(rect) {
		const scene = this.#scene;
		const tabRect = guidePanelCollapsedRectOf(rect, this.#options.side ?? "left");
		const objects = [];
		const panel = scene.add.graphics();
		panel.fillStyle(signal.caution.hex, 1).fillRect(tabRect.x, tabRect.y, tabRect.width, tabRect.height).lineStyle(border.object, surface.inkOnHue.hex, 1).strokeRect(tabRect.x, tabRect.y, tabRect.width, tabRect.height);
		objects.push(panel);
		const label = scene.add.text(tabRect.x + tabRect.width / 2, tabRect.y + tabRect.height / 2, "GUIDE ▸", { ...textStyle(STAMP_TYPE, surface.inkOnHue.hex) }).setOrigin(.5, .5).setAngle(-90);
		objects.push(label);
		const zone = scene.add.zone(tabRect.x, tabRect.y, tabRect.width, tabRect.height).setOrigin(0, 0).setInteractive({ useHandCursor: true });
		const expand = () => this.#options.onExpand?.();
		onTap(zone, expand, "guide:expand");
		objects.push(zone);
		this.#focusables = [{
			rect: tabRect,
			activate: expand
		}];
		this.#focusIndex = -1;
		this.#primaryLabel = null;
		this.#objects = objects;
		this.container.add(objects);
		this.container.add(this.#focusRing);
	}
	#drawExpanded(content, rect) {
		const scene = this.#scene;
		const objects = [];
		const focusables = [];
		const innerWidth = Math.max(rect.width - 40, MIN_EXPANDED_INNER_WIDTH);
		const panel = scene.add.graphics();
		panel.fillStyle(signal.caution.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
		objects.push(panel);
		const stampHeight = 20;
		const headerCy = rect.y + 28;
		const stampLabel = scene.add.text(0, headerCy, "GUIDE", textStyle(STAMP_TYPE, surface.paper.hex)).setOrigin(0, .5);
		const stampWidth = stampLabel.width + 16;
		stampLabel.setPosition(rect.x + 20 + STAMP_PAD, headerCy);
		panel.fillStyle(surface.ink.hex, 1).fillRect(rect.x + 20, headerCy - stampHeight / 2, stampWidth, stampHeight);
		objects.push(stampLabel);
		const side = this.#options.side ?? "left";
		const collapseLabel = (content.collapseLabel ?? (side === "right" ? "Hide" : "Collapse")).toUpperCase();
		const collapseGlyphText = side === "right" ? `${collapseLabel} ▸` : `‹ ${collapseLabel}`;
		const collapseText = scene.add.text(0, headerCy, collapseGlyphText, textStyle(STAMP_TYPE, surface.inkOnHue.hex)).setOrigin(1, .5);
		collapseText.setPosition(rect.x + rect.width - 20, headerCy);
		objects.push(collapseText);
		const collapseZoneWidth = Math.max(collapseText.width, hit.target);
		const collapseZoneHeight = Math.max(collapseText.height, hit.target);
		const contextMaxWidth = guidePanelContextLabelMaxWidthOf({
			rect,
			stampWidth,
			collapseWidth: collapseZoneWidth
		});
		const contextLabel = scene.add.text(rect.x + 20 + stampWidth + 10, headerCy, content.contextLabel.toUpperCase(), textStyle(STAMP_TYPE, surface.inkOnHue.hex)).setOrigin(0, .5);
		fitWrapped(contextLabel, Math.max(40, contextMaxWidth), 2, STAMP_TYPE.size);
		const kindAt = content.contextLabel.lastIndexOf(" · ");
		if (contextLabel.text.endsWith("…") && kindAt > 0) {
			contextLabel.setText(content.contextLabel.slice(0, kindAt).toUpperCase());
			fitWrapped(contextLabel, Math.max(40, contextMaxWidth), 2, STAMP_TYPE.size);
		}
		objects.push(contextLabel);
		const collapseZone = scene.add.zone(collapseText.x - collapseText.width / 2 - collapseZoneWidth / 2, headerCy - collapseZoneHeight / 2, collapseZoneWidth, collapseZoneHeight).setOrigin(0, 0).setInteractive({ useHandCursor: true });
		const collapse = () => {
			this.collapse();
			this.#options.onCollapse?.();
		};
		onTap(collapseZone, collapse, "guide:collapse");
		objects.push(collapseZone);
		focusables.push({
			rect: {
				x: collapseText.x - collapseText.width,
				y: headerCy - 12,
				width: collapseText.width,
				height: 24
			},
			activate: collapse
		});
		const hasExitsRow = Boolean(this.#options.onSkip || this.#options.onStop);
		const headerHeight = guidePanelHeaderHeightOf(hasExitsRow);
		if (hasExitsRow) {
			const exitsRowCy = rect.y + 56 + 16;
			const skipMeasure = this.#options.onSkip ? scene.add.text(0, 0, (content.skipLabel ?? "Skip this step").toUpperCase(), textStyle(STAMP_TYPE, surface.inkOnHue.hex)).setOrigin(.5, .5) : null;
			const stopMeasure = this.#options.onStop ? scene.add.text(0, 0, "STOP TUTORIAL", textStyle(STAMP_TYPE, surface.inkOnHue.hex)).setOrigin(.5, .5) : null;
			const headerExits = guidePanelHeaderExitsLayoutOf({
				rect,
				rowCenterY: exitsRowCy,
				skipLabelWidth: skipMeasure?.width ?? null,
				stopLabelWidth: stopMeasure?.width ?? hit.target
			});
			if (skipMeasure && headerExits.skip) {
				skipMeasure.setPosition(headerExits.skip.x + headerExits.skip.width / 2, headerExits.skip.y + headerExits.skip.height / 2);
				objects.push(skipMeasure);
				const skipZone = scene.add.zone(headerExits.skip.x, headerExits.skip.y, headerExits.skip.width, headerExits.skip.height).setOrigin(0, 0).setInteractive({ useHandCursor: true });
				const skip = () => this.#options.onSkip?.();
				onTap(skipZone, skip, "guide:skip");
				objects.push(skipZone);
				focusables.push({
					rect: headerExits.skip,
					activate: skip
				});
			} else skipMeasure?.destroy();
			if (stopMeasure) {
				stopMeasure.setPosition(headerExits.stop.x + headerExits.stop.width / 2, headerExits.stop.y + headerExits.stop.height / 2);
				objects.push(stopMeasure);
				const stopZone = scene.add.zone(headerExits.stop.x, headerExits.stop.y, headerExits.stop.width, headerExits.stop.height).setOrigin(0, 0).setInteractive({ useHandCursor: true });
				const stop = () => this.#options.onStop?.();
				onTap(stopZone, stop, "guide:stop");
				objects.push(stopZone);
				focusables.push({
					rect: headerExits.stop,
					activate: stop
				});
			}
		}
		panel.lineStyle(border.detail, surface.inkOnHue.hex, 1).lineBetween(rect.x, rect.y + headerHeight, rect.x + rect.width, rect.y + headerHeight);
		const lessonRows = content.lessons ?? [];
		const hasLessonList = lessonRows.length > 0;
		const bodyObjects = [];
		let by = 0;
		let stepLabelText = null;
		if (content.stepLabel) {
			stepLabelText = scene.add.text(0, 0, content.stepLabel.toUpperCase(), textStyle(STAMP_TYPE, surface.inkOnHue.hex));
			by += stepLabelText.height + 8;
		}
		const title = scene.add.text(0, 0, content.title.toUpperCase(), textStyle(TITLE_TYPE, surface.inkOnHue.hex)).setWordWrapWidth(innerWidth, true);
		by += title.height + 10;
		const body = new McTermText(scene, {
			x: 0,
			y: 0,
			width: innerWidth,
			text: content.body,
			typeSpec: BODY_TYPE,
			color: surface.inkOnHue.hex,
			onTermOpen: (term, termRect, block) => this.#openTooltip(term, termRect, block),
			onTermClose: () => this.#tooltip.hide()
		});
		this.#body = body;
		by += body.height;
		let tipBox = null;
		let tipTag = null;
		let tipText = null;
		if (content.tip) {
			by += 16;
			tipText = scene.add.text(0, 0, content.tip, { ...textStyle(BODY_TYPE, surface.inkOnHue.hex) }).setWordWrapWidth(innerWidth - TIP_TAG_WIDTH - 24, true);
			const tipHeight = Math.max(TIP_TAG_WIDTH, tipText.height + 16);
			by += tipHeight;
		}
		const extraRows = content.extra ?? [];
		let extraHeadingText = null;
		if (extraRows.length > 0) {
			by += 16;
			if (content.extraHeading) {
				extraHeadingText = scene.add.text(0, 0, content.extraHeading.toUpperCase(), textStyle(STAMP_TYPE, surface.inkOnHue.hex, ink.label));
				by += extraHeadingText.height + 8;
			}
			by += extraRows.length * 34 + 20;
		}
		const bodyContentHeight = by;
		let nudgeText = null;
		if (content.nudge) nudgeText = scene.add.text(0, 0, content.nudge, { ...textStyle({
			...typeRole.body,
			size: 11
		}, surface.inkOnHue.hex, ink.secondary) }).setWordWrapWidth(innerWidth, true);
		const nudgeHeight = nudgeText ? nudgeText.height + 8 : 0;
		const footerHeight = this.#footerHeightOf(content, nudgeHeight);
		const layout = guidePanelLayoutOf({
			rect,
			hasLessonList,
			lessonRowCount: lessonRows.length,
			bodyContentHeight,
			footerHeight,
			headerHeight
		});
		if (layout.lessonList) {
			let ly = layout.lessonList.y + 10;
			for (const [index, row] of lessonRows.entries()) {
				const rowResult = this.#drawStatusRow(rect.x + 20, ly, innerWidth, {
					label: row.label,
					trailing: row.status === "current" ? row.progress ?? null : null,
					state: row.status,
					index,
					onClick: this.#options.onLessonSelect ? () => this.#options.onLessonSelect?.(row.id) : null
				});
				objects.push(...rowResult.objects);
				if (rowResult.focusable) focusables.push(rowResult.focusable);
				ly += 34;
			}
			panel.lineStyle(border.detail, surface.inkOnHue.hex, 1).lineBetween(rect.x, layout.lessonList.y + layout.lessonList.height, rect.x + rect.width, layout.lessonList.y + layout.lessonList.height);
		}
		const ox = rect.x + 20;
		const oy = layout.body.y;
		let cy = 0;
		if (stepLabelText) {
			stepLabelText.setPosition(ox, oy + cy);
			bodyObjects.push(stepLabelText);
			cy += stepLabelText.height + 8;
		}
		title.setPosition(ox, oy + cy);
		bodyObjects.push(title);
		cy += title.height + 10;
		body.container.setPosition(ox, oy + cy);
		bodyObjects.push(body.container);
		cy += body.height;
		if (content.tip && tipText) {
			cy += 16;
			const tipHeight = Math.max(TIP_TAG_WIDTH, tipText.height + 16);
			tipBox = scene.add.graphics();
			tipBox.lineStyle(border.control, surface.inkOnHue.hex, 1).strokeRect(ox, oy + cy, innerWidth, tipHeight);
			tipBox.fillStyle(surface.ink.hex, 1).fillRect(ox, oy + cy, TIP_TAG_WIDTH, tipHeight);
			bodyObjects.push(tipBox);
			tipTag = scene.add.text(ox + TIP_TAG_WIDTH / 2, oy + cy + tipHeight / 2, "TIP", { ...textStyle(STAMP_TYPE, surface.paper.hex) }).setOrigin(.5, .5).setAngle(-90);
			bodyObjects.push(tipTag);
			tipText.setPosition(ox + TIP_TAG_WIDTH + 12, oy + cy + 8);
			bodyObjects.push(tipText);
			cy += tipHeight;
		}
		if (extraRows.length > 0) {
			cy += 16;
			if (extraHeadingText) {
				extraHeadingText.setPosition(ox, oy + cy);
				bodyObjects.push(extraHeadingText);
				cy += extraHeadingText.height + 8;
			}
			const extraBoxTop = cy;
			let ey = oy + cy + 10;
			for (const [index, row] of extraRows.entries()) {
				const rowInset = row.swatch != null ? EXTRA_ROW_SWATCH_INSET : 0;
				const rowResult = this.#drawStatusRow(ox + rowInset, ey, innerWidth - rowInset * 2, {
					label: row.label,
					detail: row.detail ?? null,
					trailing: null,
					state: row.done ? "done" : row.current ? "current" : "upcoming",
					swatch: row.swatch ?? null,
					index,
					onClick: null
				});
				bodyObjects.push(...rowResult.objects);
				ey += 34;
			}
			const extraBoxHeight = extraRows.length * 34 + 20;
			const extraBox = scene.add.graphics();
			extraBox.lineStyle(border.detail, surface.inkOnHue.hex, 1).strokeRect(ox, oy + extraBoxTop, innerWidth, extraBoxHeight);
			bodyObjects.unshift(extraBox);
			cy = extraBoxTop + extraBoxHeight;
		}
		if (layout.scrollable) {
			const region = new McScrollRegion(scene, {
				rect: layout.body,
				heights: [bodyContentHeight],
				scroll: this.#bodyScroll,
				clipInteractive: true,
				onScroll: () => this.#tooltip.hide()
			});
			region.content.add(bodyObjects);
			region.syncInteractivity();
			this.#scrollRegion = region;
		} else {
			this.#bodyScroll.reset();
			objects.push(...bodyObjects);
		}
		let fy = layout.footer.y + FOOTER_PAD_TOP;
		const ticks = content.progressTicks ?? 0;
		if (ticks > 0) {
			const tickWidth = (innerWidth - TICK_GAP * (ticks - 1)) / ticks;
			for (let i = 0; i < ticks; i++) {
				const tx = rect.x + 20 + i * (tickWidth + TICK_GAP);
				const filled = content.progressCurrent != null && i <= content.progressCurrent;
				panel.fillStyle(surface.ink.hex, filled ? 1 : ink.disabled).fillRect(tx, fy, tickWidth, TICK_HEIGHT);
			}
			fy += 14;
		}
		if (nudgeText) {
			nudgeText.setPosition(rect.x + 20, fy);
			objects.push(nudgeText);
			fy += nudgeText.height + 8;
		}
		const hasBack = Boolean(content.backLabel);
		const hasAlt = !hasBack && Boolean(content.secondaryLabel);
		const hasLeft = hasBack || hasAlt;
		const hasSlot = Boolean(content.primaryLabel || content.continueHint);
		const gap = 12;
		const backWidth = hasLeft && hasSlot ? (innerWidth - gap) / 2 : innerWidth;
		const slotWidth = hasLeft && hasSlot ? (innerWidth - gap) / 2 : innerWidth;
		let bx = rect.x + 20;
		this.#primaryLabel = content.primaryLabel ?? null;
		if (hasLeft) {
			const leftLabel = hasBack ? content.backLabel : content.secondaryLabel;
			const onLeftClick = hasBack ? () => this.#options.onBack?.() : () => this.#options.onSecondary?.();
			const backRect = {
				x: bx,
				y: fy,
				width: backWidth,
				height: hit.target
			};
			const back = new McButton(scene, {
				kind: "secondary",
				label: leftLabel,
				type: BUTTON_TYPE,
				rect: backRect,
				tint: {
					fill: surface.paper.hex,
					ink: surface.ink.hex
				},
				onClick: onLeftClick
			});
			objects.push(back.container);
			focusables.push({
				rect: backRect,
				activate: onLeftClick
			});
			bx += backWidth + gap;
		}
		if (hasSlot) {
			const slotRect = {
				x: bx,
				y: fy,
				width: slotWidth,
				height: hit.target
			};
			if (content.primaryLabel) {
				const primary = new McButton(scene, {
					kind: "primary",
					label: content.primaryLabel,
					type: BUTTON_TYPE,
					rect: slotRect,
					tint: {
						fill: surface.ink.hex,
						ink: surface.paper.hex
					},
					onClick: () => this.#options.onPrimary?.()
				});
				objects.push(primary.container);
				focusables.push({
					rect: slotRect,
					activate: () => this.#options.onPrimary?.()
				});
			} else if (content.continueHint) {
				const hintBox = scene.add.graphics();
				dashedRect(hintBox, slotRect, border.control, surface.inkOnHue.hex);
				objects.push(hintBox);
				const hintText = scene.add.text(slotRect.x + slotRect.width / 2, slotRect.y + slotRect.height / 2, content.continueHint, {
					...textStyle({
						...typeRole.emphasis,
						size: 10
					}, surface.inkOnHue.hex),
					align: "center"
				}).setOrigin(.5, .5).setWordWrapWidth(slotRect.width - 16, true);
				objects.push(hintText);
			}
		}
		this.#focusables = focusables;
		this.#focusIndex = -1;
		this.#focusRing.clear();
		this.#objects = objects;
		this.container.add(objects);
		if (this.#scrollRegion) this.container.add(this.#scrollRegion.root);
		this.container.add(this.#focusRing);
	}
	/** The footer's own fixed height for `content` — ticks (if any) + an optional nudge line + the button row, with its own top/bottom padding. */
	#footerHeightOf(content, nudgeHeight) {
		return FOOTER_PAD_TOP + ((content.progressTicks ?? 0) > 0 ? 14 : 0) + nudgeHeight + hit.target + FOOTER_PAD_BOTTOM;
	}
	/**
	* One row shared by the lesson list and the extra block: a check (done), a full-row ink highlight with
	* a numbered chip (current), or a plain numbered/swatched row (upcoming) — the design language D01's
	* lesson list and D02's villain-phase step list both use.
	*/
	#drawStatusRow(x, y, width, opts) {
		const scene = this.#scene;
		const objects = [];
		const height = 34;
		const boxSize = 18;
		const boxY = y + 8;
		const current = opts.state === "current";
		if (current) {
			const g = scene.add.graphics();
			g.fillStyle(surface.ink.hex, 1).fillRect(x, y, width, height);
			objects.push(g);
		}
		const textColor = current ? surface.paper.hex : surface.inkOnHue.hex;
		if (opts.swatch != null) {
			const swatchBox = scene.add.graphics();
			swatchBox.fillStyle(opts.swatch, 1).fillRect(x, boxY, boxSize, boxSize).lineStyle(border.detail, surface.inkOnHue.hex, 1).strokeRect(x, boxY, boxSize, boxSize);
			objects.push(swatchBox);
		} else if (opts.state === "done") {
			const box = scene.add.graphics();
			box.fillStyle(surface.ink.hex, 1).fillRect(x, boxY, boxSize, boxSize).lineStyle(border.detail, surface.inkOnHue.hex, 1).strokeRect(x, boxY, boxSize, boxSize);
			objects.push(box);
			const check = scene.add.text(x + boxSize / 2, boxY + boxSize / 2, "✓", { ...textStyle(ROW_TYPE, surface.paper.hex) }).setOrigin(.5, .5);
			objects.push(check);
		} else {
			const box = scene.add.graphics();
			box.lineStyle(border.detail, current ? surface.paper.hex : surface.inkOnHue.hex, 1).strokeRect(x, boxY, boxSize, boxSize);
			objects.push(box);
			const number = scene.add.text(x + boxSize / 2, boxY + boxSize / 2, String((opts.index ?? 0) + 1), { ...textStyle({
				...ROW_TYPE,
				size: 10
			}, textColor) }).setOrigin(.5, .5);
			objects.push(number);
		}
		const labelText = scene.add.text(x + boxSize + 10, y + height / 2, opts.label, { ...textStyle(ROW_TYPE, textColor) }).setOrigin(0, .5).setWordWrapWidth(width - boxSize - 10 - (opts.trailing ? 50 : 0), true);
		objects.push(labelText);
		if (opts.trailing) {
			const trailing = scene.add.text(x + width, y + height / 2, opts.trailing, { ...textStyle(ROW_TYPE, textColor) }).setOrigin(1, .5);
			objects.push(trailing);
		}
		if (opts.detail) {
			const detail = scene.add.text(x + boxSize + 10, y + height - 4, opts.detail, { ...textStyle({
				...typeRole.mono,
				size: 9
			}, textColor, ink.secondary) }).setOrigin(0, 1);
			objects.push(detail);
		}
		let focusable = null;
		if (opts.onClick) {
			const zoneHeight = Math.max(height, hit.target);
			const zone = scene.add.zone(x, y + height / 2 - zoneHeight / 2, width, zoneHeight).setOrigin(0, 0).setInteractive({ useHandCursor: true });
			onTap(zone, () => opts.onClick?.(), `guide:row:${opts.index ?? 0}:${opts.label}`);
			objects.push(zone);
			focusable = {
				rect: {
					x,
					y,
					width,
					height
				},
				activate: () => opts.onClick?.()
			};
		}
		return {
			objects,
			focusable
		};
	}
	#openTooltip(term, anchorRect, block) {
		const content = tooltipContentOf(term);
		if (!content || !this.#rect) return;
		this.#body?.setTermsEnabled((id) => id === term.id);
		this.#tooltip.show(anchorRect, content, this.#rect, () => this.#options.onOpenGlossary?.(content.title), () => {
			this.#body?.setTermsEnabled(() => true);
			this.#scrollRegion?.syncInteractivity();
		}, block);
	}
	/** Every focusable control's own on-screen rect, for a headless click-through to find canvas-drawn controls. */
	debugRects() {
		return {
			focusables: this.#focusables.map((f) => f.rect),
			tooltipLink: this.#tooltip.linkRect
		};
	}
	/**
	* Every term the body resolved, in reading order, at their real *on-screen* position (mirrors
	* `McGuideCallout#debugTermRects`) — when the body is scrolling, its objects sit in `McScrollRegion`'s own
	* content-space (`ui/scroll-region.ts`'s header: real `x`, content-relative `y`), so the current scroll
	* offset is subtracted back out here, the same amount `McScrollRegion` itself applies via `content.setPosition`.
	*/
	debugTermRects() {
		const body = this.#body;
		if (!body) return [];
		const dx = body.container.x;
		const dy = body.container.y - (this.#scrollRegion ? this.#bodyScroll.offsetPx : 0);
		return body.debugTermRects().map(({ id, rect }) => ({
			id,
			rect: {
				...rect,
				x: rect.x + dx,
				y: rect.y + dy
			}
		}));
	}
	/** Tab-cycles the panel's own buttons/rows — not the body's terms. */
	focusNext(direction = 1) {
		if (this.#focusables.length === 0) return false;
		this.#focusIndex = (this.#focusIndex + direction + this.#focusables.length) % this.#focusables.length;
		this.#drawFocusRing();
		return true;
	}
	activateFocused() {
		this.#focusables[this.#focusIndex]?.activate();
	}
	/**
	* Sets keyboard focus directly to `index` (clamped into range; no focusables clears it) rather than stepping
	* relative to the current one. `BoardGuideMount` (`docs/guided-mode.md` §3.10 fix) owns the *persistent* index
	* across board redraws — this module's own header explains why a fresh `McGuidePanel` instance is built every
	* redraw and always starts unfocused (`update()` resets `#focusIndex` to -1) — so the host restores it here right
	* after each rebuild instead of replaying `focusNext` calls.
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
	/** Mirrors `McGuideCallout#handleEscape` (`docs/guided-mode.md` §7): closes an open tooltip first, then skips. */
	handleEscape() {
		if (this.#tooltip.handleEscape()) return true;
		if (this.#options.onSkip) {
			this.#options.onSkip();
			return true;
		}
		return false;
	}
	#teardown() {
		for (const object of this.#objects) object.destroy();
		this.#objects = [];
		this.#body?.destroy();
		this.#body = null;
		this.#scrollRegion?.destroy();
		this.#scrollRegion = null;
	}
	destroy() {
		this.#teardown();
		this.#tooltip.destroy();
		this.#focusRing.destroy();
		this.container.destroy(true);
	}
};
export { guideRailWidthFor as n, McGuidePanel as t };
