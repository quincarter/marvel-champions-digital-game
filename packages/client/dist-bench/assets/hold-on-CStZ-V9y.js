import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { S as typeRole, _ as signal, a as accent, b as surface, d as hit, o as border, x as threatMeter } from "./tokens-73oS1jOt.js";
import { l as textStyle } from "./theme-Cwdm7LOU.js";
import { g as hatchRect, n as McButton } from "./widgets-BW_6LTr4.js";
import { n as McTermText, t as McTooltip } from "./tooltip-Ds9698kY.js";
import { r as tooltipContentOf } from "./term-text-model-DQS9Vdfn.js";
import { d as formFactorFor, f as isTabbed } from "./layout-DGbpO-ga.js";
import { n as onTap } from "./tap-Dadqy6dX.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { t as destroyChildren } from "./destroy-children-BzZ_i2fM.js";
// src/view/hold-on-model.ts
/** A label's own trailing "−N" or "-N" amount, split from the rest — the tiles' "THWART FIRST [−2]" chip. */
var TRAILING_AMOUNT = /\s+([−-]\d+)$/;
function splitSafeLabel(label) {
	const match = TRAILING_AMOUNT.exec(label);
	if (!match) return {
		text: label,
		chip: null
	};
	return {
		text: label.slice(0, match.index),
		chip: match[1] ?? null
	};
}
/**
* The facts panel's content: one hard-coded shape per hint key, since each heuristic's `facts` record carries
* different fields (`guide-hints.ts`'s own doc comment on each) — there's no generic way to turn an arbitrary
* `Record<string, number>` into rows that read like the design tiles.
*/
function factsFor(hint, schemeName) {
	const { facts } = hint;
	switch (hint.key) {
		case "schemeFinish": {
			const loses = hint.body.includes("lose the game");
			const target = facts.target ?? 0;
			return {
				kind: "bar",
				schemeName: schemeName ?? "Main scheme",
				threat: facts.threat ?? 0,
				target,
				afterThreat: target,
				stamp: loses ? "loses" : "advances"
			};
		}
		case "schemeClose": return {
			kind: "bar",
			schemeName: schemeName ?? "Main scheme",
			threat: facts.threat ?? 0,
			target: facts.target ?? 0,
			afterThreat: facts.afterThreat ?? 0,
			stamp: "close"
		};
		case "flipDanger": {
			const loses = hint.body.includes("lose the game");
			return {
				kind: "rows",
				rows: [{
					label: "Threat",
					value: `${facts.threat} → ${facts.target}`
				}, {
					label: "Result",
					value: loses ? "YOU LOSE" : "STAGE ADVANCES"
				}]
			};
		}
		case "lethal": return {
			kind: "rows",
			rows: [{
				label: "HP",
				value: `${facts.currentHp} → 0`
			}, {
				label: "Incoming",
				value: `${facts.bestCaseDamage} dmg`
			}]
		};
		case "wastedPay": return {
			kind: "rows",
			rows: [{
				label: "Paid",
				value: `${facts.paid}`
			}, {
				label: "Needed",
				value: `${facts.required}`
			}]
		};
	}
}
/**
* Turns a hint into the overlay's content. Pure — no Phaser measurement, no store reads. `schemeName` is the live
* main scheme's own card name, when the caller has one to hand (`scenes/hold-on.ts`'s `HoldOnData.schemeName`) —
* null falls back to the generic "Main scheme" the bar still needs a label to say.
*/
function holdOnContentOf(hint, schemeName = null) {
	const safe = hint.safeAction ? splitSafeLabel(hint.safeAction.label) : null;
	return {
		subtitle: hint.title,
		body: hint.body,
		facts: factsFor(hint, schemeName),
		safeLabel: safe?.text ?? null,
		safeChip: safe?.chip ?? null,
		anywayLabel: hint.anywayAction.label,
		checkboxLabel: "Don't warn me about this again"
	};
}
var TABLET_GAP = 24;
var EDGE_MARGIN = 16;
function clamp(value, min, max) {
	return Math.min(Math.max(value, min), Math.max(min, max));
}
/**
* P06's centered card on phone/tablet-portrait (`view/layout.ts#isTabbed`'s own tall-form-factor set), or — when
* the live scheme rect is known and the viewport is wide enough for the long-table layout — T03's card anchored
* beside the scheme with a leader line.
*/
function holdOnLayoutOf(input) {
	const { viewport, boxWidth, boxHeight, schemeRect } = input;
	const formFactor = formFactorFor(viewport.width, viewport.height);
	if (schemeRect && !isTabbed(formFactor)) {
		const preferRight = schemeRect.x + schemeRect.width + TABLET_GAP + boxWidth <= viewport.x + viewport.width;
		const box = {
			x: preferRight ? schemeRect.x + schemeRect.width + TABLET_GAP : Math.max(viewport.x + EDGE_MARGIN, schemeRect.x - TABLET_GAP - boxWidth),
			y: clamp(schemeRect.y + schemeRect.height / 2 - boxHeight / 2, viewport.y + EDGE_MARGIN, viewport.y + viewport.height - boxHeight - EDGE_MARGIN),
			width: boxWidth,
			height: boxHeight
		};
		return {
			box,
			leader: {
				from: {
					x: preferRight ? box.x : box.x + box.width,
					y: box.y + box.height / 2,
					width: 0,
					height: 0
				},
				to: {
					x: schemeRect.x + schemeRect.width / 2,
					y: schemeRect.y + schemeRect.height / 2,
					width: 0,
					height: 0
				}
			}
		};
	}
	return {
		box: {
			x: viewport.x + (viewport.width - boxWidth) / 2,
			y: Math.max(viewport.y + EDGE_MARGIN, viewport.y + (viewport.height - boxHeight) / 2),
			width: boxWidth,
			height: boxHeight
		},
		leader: null
	};
}
// src/scenes/hold-on.ts
/**
* The "Hold on!" overlay (guided mode G9b, `docs/guided-mode.md` §4, tiles P06/T03): launched over the Board
* whenever `BoardController` finds `guide-hints.ts#hintsFor` has something to say before End turn, Flip or a
* payment confirm actually goes out. Modeled on `scenes/end-turn-confirm.ts`'s scrim-and-box shape, with a
* caution-yellow GUIDE header (`ui/guide-callout.ts`'s own hue), a facts panel, and a "Don't warn me" checkbox.
*
* **Never a trap** (§3.10): Escape or a click on the scrim closes this with no command sent at all — the player
* simply returns to their turn. The safe action and "do it anyway" are the only two ways anything gets dispatched,
* and both close the overlay first.
*/
var STAMP_TYPE = {
	...typeRole.label,
	size: 10
};
var STAMP_PAD = 8;
var BUTTON_TYPE = {
	...typeRole.label,
	size: 13
};
var BOX_PAD = 20;
var CHECKBOX_SIZE = 18;
var BAR_FACTS_PAD = 10;
var BAR_HEIGHT = 20;
var BAR_FACTS_HEIGHT = 98;
var HoldOnOverlay = class extends __webpack_exports__default.Scene {
	#data;
	#buttons = [];
	#body = null;
	#tooltip = null;
	#route = null;
	#checked = false;
	#checkboxZone = null;
	constructor() {
		super(SCENES.holdOn);
	}
	create(data) {
		this.#data = data;
		this.#checked = false;
		const from = this.scene.get(data.from);
		if (from) from.input.enabled = false;
		this.#tooltip = new McTooltip(this);
		const onResize = () => this.#draw();
		this.scale.on("resize", onResize, this);
		this.#route = new FocusRoute(this, { onCancel: () => this.#close(null) });
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.scale.off("resize", onResize, this);
			for (const button of this.#buttons) button.destroy();
			this.#buttons = [];
			if (from) from.input.enabled = true;
			delete window.__mcHoldOnDebug;
		});
		this.#draw();
	}
	/** Closes the overlay and runs `action`, if any — never both a safe/anyway action *and* a silent dismissal. */
	#close(action) {
		const { onSilence } = this.#data;
		const checked = this.#checked;
		this.scene.stop();
		if (checked && action) onSilence();
		action?.();
	}
	#toggleCheckbox() {
		this.#checked = !this.#checked;
		this.#draw();
	}
	#draw() {
		for (const button of this.#buttons) button.destroy();
		this.#buttons = [];
		this.#tooltip?.hide();
		destroyChildren(this);
		const { width, height } = this.scale.gameSize;
		const viewport = {
			x: 0,
			y: 0,
			width,
			height
		};
		this.add.zone(0, 0, width, height).setOrigin(0, 0).setInteractive();
		this.add.graphics().fillStyle(surface.void.hex, .7).fillRect(0, 0, width, height);
		this.input.once("pointerup", (pointer) => {
			if (!this.#pointInBox(pointer.x, pointer.y)) this.#close(null);
		});
		const content = holdOnContentOf(this.#data.hint, this.#data.schemeName);
		const boxWidth = Math.min(400, width - 32);
		const innerWidth = boxWidth - 40;
		this.#boxRect = this.#measureAndDraw(content, boxWidth, innerWidth, viewport);
	}
	#boxRect = null;
	#pointInBox(x, y) {
		const box = this.#boxRect;
		if (!box) return false;
		return x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height;
	}
	#measureAndDraw(content, boxWidth, innerWidth, viewport) {
		const ground = this.add.graphics();
		const stampGraphic = this.add.graphics();
		const stampLabel = this.add.text(0, 0, "GUIDE", textStyle(STAMP_TYPE, surface.paper.hex)).setOrigin(0, .5);
		const stampWidth = stampLabel.width + 16;
		const stampHeight = 20;
		const title = this.add.text(0, 0, "HOLD ON!", textStyle(typeRole.barTitle, surface.inkOnHue.hex)).setWordWrapWidth(innerWidth, true);
		const headerHeight = Math.max(stampHeight, title.height);
		const subtitle = this.add.text(0, 0, content.subtitle, { ...textStyle(typeRole.emphasis, surface.inkOnHue.hex) }).setWordWrapWidth(innerWidth, true);
		const body = new McTermText(this, {
			x: 0,
			y: 0,
			width: innerWidth,
			text: content.body,
			color: surface.inkOnHue.hex,
			onTermOpen: (term, rect) => this.#openTooltip(term, rect, viewport),
			onTermClose: () => this.#tooltip?.hide()
		});
		this.#body = body;
		const factRowHeight = 22;
		const factsHeight = content.facts.kind === "bar" ? BAR_FACTS_HEIGHT : content.facts.rows.length * factRowHeight + 16;
		const buttonHeight = hit.primary;
		const hasSafe = content.safeLabel !== null;
		const checkboxHeight = hit.target;
		const buttonRows = hasSafe ? 2 : 1;
		let y = BOX_PAD;
		y += headerHeight + 10;
		y += subtitle.height + 6;
		y += body.height + 14;
		y += factsHeight + 14;
		y += buttonRows * buttonHeight + (buttonRows - 1) * 10 + 14;
		y += checkboxHeight;
		y += BOX_PAD;
		const layout = holdOnLayoutOf({
			viewport,
			boxWidth,
			boxHeight: y,
			schemeRect: this.#data.schemeRect
		});
		const box = layout.box;
		ground.fillStyle(signal.caution.hex, 1).fillRect(box.x, box.y, box.width, box.height);
		ground.lineStyle(border.object, surface.inkOnHue.hex, 1).strokeRect(box.x, box.y, box.width, box.height);
		if (layout.leader) {
			const { from, to } = layout.leader;
			ground.lineStyle(3, signal.caution.hex, 1).lineBetween(from.x, from.y, to.x, to.y);
			ground.lineStyle(1.5, surface.inkOnHue.hex, .5).lineBetween(from.x, from.y, to.x, to.y);
		}
		let cy = box.y + BOX_PAD;
		stampGraphic.fillStyle(surface.ink.hex, 1).fillRect(box.x + BOX_PAD, cy + (headerHeight - stampHeight) / 2, stampWidth, stampHeight);
		stampLabel.setPosition(box.x + BOX_PAD + STAMP_PAD, cy + headerHeight / 2);
		title.setPosition(box.x + BOX_PAD + stampWidth + 10, cy + (headerHeight - title.height) / 2 - 2);
		cy += headerHeight + 10;
		subtitle.setPosition(box.x + BOX_PAD, cy);
		cy += subtitle.height + 6;
		body.container.setPosition(box.x + BOX_PAD, cy);
		cy += body.height + 14;
		if (content.facts.kind === "bar") this.#drawBarFacts(content.facts, box.x + BOX_PAD, cy, innerWidth);
		else this.#drawRowFacts(content.facts.rows, box.x + BOX_PAD, cy, innerWidth, factRowHeight, factsHeight);
		cy += factsHeight + 14;
		const focusOrder = [];
		const stops = /* @__PURE__ */ new Map();
		if (hasSafe && content.safeLabel) {
			const safeRect = {
				x: box.x + BOX_PAD,
				y: cy,
				width: innerWidth,
				height: buttonHeight
			};
			const anywayRect = {
				x: box.x + BOX_PAD,
				y: cy + buttonHeight + 10,
				width: innerWidth,
				height: buttonHeight
			};
			this.#buttons.push(new McButton(this, {
				kind: "primary",
				label: content.safeLabel,
				type: BUTTON_TYPE,
				rect: safeRect,
				...content.safeChip ? { value: content.safeChip } : {},
				tint: {
					fill: surface.ink.hex,
					ink: surface.paper.hex
				},
				onClick: () => this.#close(this.#data.onSafe)
			}), new McButton(this, {
				kind: "secondary",
				label: content.anywayLabel,
				type: BUTTON_TYPE,
				rect: anywayRect,
				onClick: () => this.#close(this.#data.onAnyway)
			}));
			if (content.safeChip) this.#drawSafeChip(content.safeChip, safeRect);
			stops.set("safe", {
				rect: safeRect,
				activate: () => this.#close(this.#data.onSafe)
			});
			stops.set("anyway", {
				rect: anywayRect,
				activate: () => this.#close(this.#data.onAnyway)
			});
			focusOrder.push("safe", "anyway");
		} else {
			const anywayRect = {
				x: box.x + BOX_PAD,
				y: cy,
				width: innerWidth,
				height: buttonHeight
			};
			this.#buttons.push(new McButton(this, {
				kind: "secondary",
				label: content.anywayLabel,
				type: BUTTON_TYPE,
				rect: anywayRect,
				onClick: () => this.#close(this.#data.onAnyway)
			}));
			stops.set("anyway", {
				rect: anywayRect,
				activate: () => this.#close(this.#data.onAnyway)
			});
			focusOrder.push("anyway");
		}
		cy += buttonRows * buttonHeight + (buttonRows - 1) * 10 + 14;
		const checkboxGraphics = this.add.graphics();
		const checkboxRect = {
			x: box.x + BOX_PAD,
			y: cy,
			width: CHECKBOX_SIZE,
			height: CHECKBOX_SIZE
		};
		checkboxGraphics.lineStyle(2, surface.inkOnHue.hex, 1).strokeRect(checkboxRect.x, checkboxRect.y, CHECKBOX_SIZE, CHECKBOX_SIZE);
		if (this.#checked) checkboxGraphics.fillStyle(surface.ink.hex, 1).fillRect(checkboxRect.x + 3, checkboxRect.y + 3, 12, 12);
		const checkboxLabel = this.add.text(checkboxRect.x + CHECKBOX_SIZE + 10, checkboxRect.y + CHECKBOX_SIZE / 2, content.checkboxLabel, { ...textStyle(typeRole.body, surface.inkOnHue.hex) }).setOrigin(0, .5);
		const checkboxHit = {
			x: checkboxRect.x,
			y: checkboxRect.y - (hit.target - CHECKBOX_SIZE) / 2,
			width: 28 + checkboxLabel.width,
			height: hit.target
		};
		this.#checkboxZone?.destroy();
		this.#checkboxZone = this.add.zone(checkboxHit.x, checkboxHit.y, checkboxHit.width, checkboxHit.height).setOrigin(0, 0).setInteractive({ useHandCursor: true });
		onTap(this.#checkboxZone, () => this.#toggleCheckbox(), "hold-on:checkbox");
		stops.set("checkbox", {
			rect: checkboxHit,
			activate: () => this.#toggleCheckbox()
		});
		focusOrder.push("checkbox");
		this.#route?.set(focusOrder, stops);
		window.__mcHoldOnDebug = {
			box: () => box,
			safeRect: () => stops.get("safe")?.rect ?? null,
			anywayRect: () => stops.get("anyway")?.rect ?? null,
			checkboxRect: () => checkboxHit,
			checked: () => this.#checked
		};
		return box;
	}
	/** The plain two-row facts list — lethal, wastedPay, flipDanger. */
	#drawRowFacts(rows, x, y, width, rowHeight, panelHeight) {
		this.add.graphics().fillStyle(surface.paper.hex, 1).fillRect(x, y, width, panelHeight).lineStyle(1.5, surface.ink.hex, .6).strokeRect(x, y, width, panelHeight);
		let fy = y + 8;
		for (const fact of rows) {
			this.add.text(x + 10, fy, fact.label.toUpperCase(), textStyle(STAMP_TYPE, surface.ink.hex, .7));
			this.add.text(x + width - 10, fy, fact.value, {
				...textStyle(typeRole.stat, surface.ink.hex),
				fontSize: "14px"
			}).setOrigin(1, 0);
			fy += rowHeight;
		}
	}
	/**
	* `schemeFinish`/`schemeClose`'s own threat bar (tiles P06/T03, §3.13): the main scheme's name and "NEXT VILLAIN
	* PHASE" on one row, the meter itself — filled red to the current threat, hatched red-on-black from there to
	* `afterThreat` (for `schemeFinish` that's always the target's own right edge, since the projected add completes
	* it; for `schemeClose` it lands short, leaving a plain unfilled remainder — the outcome past that point is
	* still unknown) — then "threat → afterThreat" in Bangers beside a stamp: a red "YOU LOSE" (`loses`), a plain
	* "STAGE ADVANCES" (`advances`), or `schemeClose`'s own caution-toned "COULD LOSE" (`close`) — never the red
	* one, since nothing has actually happened yet.
	*/
	#drawBarFacts(facts, x, y, width) {
		const pad = BAR_FACTS_PAD;
		const innerX = x + pad;
		const innerWidth = width - 20;
		this.add.graphics().fillStyle(surface.paper.hex, 1).fillRect(x, y, width, BAR_FACTS_HEIGHT).lineStyle(1.5, surface.ink.hex, .6).strokeRect(x, y, width, BAR_FACTS_HEIGHT);
		let ny = y + pad;
		this.add.text(innerX, ny, facts.schemeName.toUpperCase(), textStyle(STAMP_TYPE, surface.ink.hex, .85));
		this.add.text(x + width - pad, ny, "NEXT VILLAIN PHASE", textStyle(STAMP_TYPE, accent.heroRed.hex)).setOrigin(1, 0);
		ny += 22;
		const target = Math.max(1, facts.target);
		const ratio = Math.min(1, Math.max(0, facts.threat) / target);
		const afterRatio = Math.min(1, Math.max(ratio, facts.afterThreat / target));
		const barRect = {
			x: innerX,
			y: ny,
			width: innerWidth,
			height: BAR_HEIGHT
		};
		const bar = this.add.graphics();
		bar.fillStyle(surface.parchment.hex, 1).fillRect(barRect.x, barRect.y, barRect.width, barRect.height);
		bar.fillStyle(threatMeter.fill.hex, 1).fillRect(barRect.x, barRect.y, barRect.width * ratio, barRect.height);
		hatchRect(bar, {
			x: barRect.x + barRect.width * ratio,
			y: barRect.y,
			width: barRect.width * (afterRatio - ratio),
			height: barRect.height
		}, accent.heroRed.hex, .7, 8, 3);
		bar.lineStyle(2, surface.ink.hex, 1).strokeRect(barRect.x, barRect.y, barRect.width, barRect.height);
		ny += 30;
		this.add.text(innerX, ny, `${facts.threat} → ${facts.afterThreat}`, textStyle({
			...typeRole.barTitle,
			size: 20
		}, surface.ink.hex)).setOrigin(0, .5).setY(ny + 13);
		if (facts.stamp === "advances") {
			this.add.text(x + width - pad, ny + 13, "STAGE ADVANCES", textStyle(typeRole.label, surface.ink.hex, .85)).setOrigin(1, .5);
			return;
		}
		const stampFill = facts.stamp === "loses" ? accent.heroRed.hex : signal.caution.hex;
		const stampTextColor = facts.stamp === "loses" ? surface.paper.hex : surface.inkOnHue.hex;
		const stampLabel = this.add.text(0, 0, facts.stamp === "loses" ? "YOU LOSE" : "COULD LOSE", {
			...textStyle(STAMP_TYPE, stampTextColor),
			fontStyle: "italic"
		}).setOrigin(.5, .5);
		const stampW = stampLabel.width + 16;
		const stampH = 20;
		const stampCx = x + width - pad - stampW / 2;
		const stampCy = ny + 13;
		this.add.graphics().fillStyle(stampFill, 1).fillRect(stampCx - stampW / 2, stampCy - stampH / 2, stampW, stampH);
		stampLabel.setPosition(stampCx, stampCy);
		this.children.bringToTop(stampLabel);
	}
	/** The safe button's own "[−N]" paper chip (tiles' "THWART FIRST [−2]") — a small paper rect and ink text laid
	* over the button's ink fill, at the same right-edge position `McButton`'s own `value` prop centers on. */
	#drawSafeChip(chip, safeRect) {
		const chipLabel = this.add.text(0, 0, chip, textStyle(BUTTON_TYPE, surface.ink.hex)).setOrigin(.5, .5);
		const chipWidth = chipLabel.width + 16;
		const chipHeight = 22;
		const chipX = safeRect.x + safeRect.width - 16;
		const chipY = safeRect.y + safeRect.height / 2;
		this.add.graphics().fillStyle(surface.paper.hex, 1).fillRect(chipX - chipWidth / 2, chipY - chipHeight / 2, chipWidth, chipHeight);
		chipLabel.setPosition(chipX, chipY);
		this.children.bringToTop(chipLabel);
	}
	#openTooltip(term, anchorRect, viewport) {
		const content = tooltipContentOf(term);
		if (!content || !this.#tooltip) return;
		this.#body?.setTermsEnabled((id) => id === term.id);
		this.#tooltip.show(anchorRect, content, viewport, () => this.scene.launch(SCENES.rules, {
			initialTab: "glossary",
			initialQuery: content.title
		}), () => this.#body?.setTermsEnabled(() => true));
	}
};
/** Shows the "Hold on!" overlay over `scene` for `hint`. Calls exactly one of `onSafe`/`onAnyway` if the player
* picks that action; calls neither on Escape or an outside click. `onSilence` runs once whichever button closes
* it, if "Don't warn me about this again" was checked. */
function showHoldOn(scene, data) {
	if (scene.scene.isActive(SCENES.holdOn)) return;
	scene.scene.launch(SCENES.holdOn, {
		...data,
		from: scene.scene.key
	});
}
export { showHoldOn as n, HoldOnOverlay as t };
