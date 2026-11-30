import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { S as typeRole, a as accent, b as surface, d as hit, f as ink } from "./tokens-73oS1jOt.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { l as textStyle } from "./theme-Cwdm7LOU.js";
import { t as HoverPreview, u as screenHoverArea } from "./card-hover-preview-CFsrLbyE.js";
import { t as destroyChildren } from "./destroy-children-BzZ_i2fM.js";
import { t as GlyphHints } from "./glyph-hints-EN0xHyr5.js";
import { n as ListScroll, t as McVirtualList } from "./virtual-list-dESazUIb.js";
import { I as clipHoverRect, U as hoverSlotOf, l as clampLines, n as McButton, p as fitText } from "./widgets-BW_6LTr4.js";
import { c as adjustTargetOf, l as manualAdjustModel } from "./log-lines-BpMwm75_.js";
import { n as askToAdjustGame } from "./end-turn-confirm-DuJXp_Q-.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/scenes/manual-adjust.ts
/**
* "Manual adjust" (issue #791): launched from Pause, so a player can correct the table by hand after a bug or a misclick.
*
* Two steps in one sheet. First the things on the table, grouped (your hero, the villain, schemes, cards in play, cards
* in hand), one row each; then the corrections for the one picked (damage, threat, status cards, counters, exhaust,
* discard, draw, change form). Each press sends a `Command adjust` through the store and redraws from the new state, so
* several corrections can be made in a row. The engine judges every one: a refusal shows its own text and changes
* nothing. The first correction of a game asks first, because an adjusted game no longer counts toward stats.
*
* All the wording and the choice of corrections is `view/manual-adjust-model.ts`; this scene only draws it.
*/
var BUTTON_TYPE = {
	...typeRole.label,
	size: 12
};
var ROW_HEIGHT = 52;
var HEADING_HEIGHT = 30;
var FIRST_ADJUSTMENT_SENTENCE = "Manual adjust changes the table by hand: damage, threat, counters, status cards, cards in hand or in play. The engine still refuses anything that does not fit.";
var ManualAdjustOverlay = class extends __webpack_exports__default.Scene {
	#buttons = [];
	#list = null;
	#route = null;
	#hover = null;
	#hints;
	#unsubscribe = null;
	#listScroll = new ListScroll();
	#targetScroll = new ListScroll();
	/** The target whose corrections are showing, or null for the list. */
	#targetId = null;
	#error = null;
	/** The last correction that went through, worded, so a press that changes nothing visible still says it did. */
	#done = null;
	#busy = false;
	/** Where the header's card is on screen, for its hover popover (target page only). */
	#headerHover = null;
	constructor() {
		super(SCENES.manualAdjust);
	}
	create(data) {
		this.#targetId = null;
		this.#error = null;
		this.#done = null;
		this.#busy = false;
		this.#listScroll = new ListScroll();
		this.#targetScroll = new ListScroll();
		const from = this.scene.get(data.from);
		if (from) from.input.enabled = false;
		this.input.enabled = true;
		const onResize = () => this.#draw();
		this.scale.on("resize", onResize, this);
		this.#hints = new GlyphHints(this);
		this.#unsubscribe = appSession().store.subscribe((state) => {
			if (state.game?.outcome) {
				if (this.scene.isActive(SCENES.pause)) this.scene.stop(SCENES.pause);
				this.#close();
			} else this.#draw();
		});
		this.#hover = new HoverPreview(this, {
			cardIds: () => this.#hoverCards(),
			area: (pointer) => screenHoverArea(this, pointer, { blocked: () => this.scene.isActive(SCENES.inspect) })
		});
		this.#route = new FocusRoute(this, {
			blocked: () => this.scene.isActive(SCENES.inspect) || this.scene.isActive(SCENES.endTurnConfirm),
			onCancel: () => this.#back(),
			onPage: (direction) => this.#list?.scrollByPage(direction),
			onScroll: (_dx, dy) => this.#list?.scrollByPx(dy)
		});
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.#hints.dispose();
			this.scale.off("resize", onResize, this);
			this.#unsubscribe?.();
			this.#unsubscribe = null;
			this.#hover?.destroy();
			this.#hover = null;
			for (const button of this.#buttons) button.destroy();
			this.#buttons = [];
			this.#list?.destroy();
			this.#list = null;
			if (from) from.input.enabled = true;
		});
		this.#draw();
	}
	/** The model of the game as it stands now, for whoever acts. */
	#model() {
		const { game, perspectiveId } = appSession().store.state;
		return game ? manualAdjustModel(game, perspectiveId) : null;
	}
	/** Back one step: from a target to the list, from the list to Pause. */
	#back() {
		if (this.#targetId !== null) {
			this.#targetId = null;
			this.#error = null;
			this.#done = null;
			this.#draw();
		} else this.#close();
	}
	#close() {
		this.scene.stop();
	}
	#pick(target) {
		this.#targetId = target.id;
		this.#targetScroll = new ListScroll();
		this.#error = null;
		this.#done = null;
		this.#draw();
	}
	/** Sends one correction, after the first-adjustment warning while the game still counts. */
	#apply(picked) {
		if (this.#busy || this.scene.isActive(SCENES.endTurnConfirm)) return;
		const send = () => void this.#send(picked);
		if (appSession().store.state.adjusted) send();
		else askToAdjustGame(this, FIRST_ADJUSTMENT_SENTENCE, "Adjust anyway", send, () => void 0);
	}
	async #send(picked) {
		const { store } = appSession();
		this.#busy = true;
		try {
			const ok = await store.dispatch(picked.command);
			this.#error = ok ? null : store.state.error ?? "The engine refused that adjustment.";
			this.#done = ok ? picked.label : null;
		} finally {
			this.#busy = false;
		}
		if (this.scene.isActive()) this.#draw();
	}
	/** The popover's cards: each target's row on the list, or the header's card on a target's page. */
	#hoverCards() {
		const found = /* @__PURE__ */ new Map();
		if (this.#headerHover) {
			const { rect, cardId } = this.#headerHover;
			found.set(hoverSlotOf(cardId, "header"), {
				...rect,
				cardId,
				through: true
			});
			return found;
		}
		const list = this.#list;
		const model = this.#model();
		if (!list || !model) return found;
		this.#rowsOf(model).forEach((row, index) => {
			if (row.kind !== "target" || row.target.cardId === null) return;
			const rect = clipHoverRect(list.rectFor(index), list.rect);
			if (!rect) return;
			const { cardId } = row.target;
			found.set(hoverSlotOf(cardId, `row${index}`), {
				...rect,
				cardId,
				through: true
			});
		});
		return found;
	}
	#rowsOf(model) {
		return model.groups.flatMap((group) => [{
			kind: "heading",
			title: group.title
		}, ...group.targets.map((target) => ({
			kind: "target",
			target
		}))]);
	}
	#draw() {
		for (const button of this.#buttons) button.destroy();
		this.#buttons = [];
		this.#list?.destroy();
		this.#list = null;
		this.#headerHover = null;
		this.#hints.reset();
		destroyChildren(this);
		const model = this.#model();
		if (this.#targetId !== null && (!model || !adjustTargetOf(model, this.#targetId))) this.#targetId = null;
		const target = model ? adjustTargetOf(model, this.#targetId) : null;
		const { width, height } = this.scale.gameSize;
		this.add.zone(0, 0, width, height).setOrigin(0, 0).setInteractive();
		this.add.graphics().fillStyle(surface.void.hex, .7).fillRect(0, 0, width, height);
		const margin = width < 600 ? 8 : 24;
		const boxWidth = Math.min(680, width - margin * 2);
		const boxHeight = Math.min(height - margin * 2, 760);
		const box = {
			x: (width - boxWidth) / 2,
			y: Math.round((height - boxHeight) / 2),
			width: boxWidth,
			height: boxHeight
		};
		const ground = this.add.graphics();
		ground.fillStyle(surface.paper.hex, 1).fillRect(box.x, box.y, box.width, box.height);
		ground.lineStyle(4, surface.ink.hex, 1).strokeRect(box.x, box.y, box.width, box.height);
		const inner = {
			x: box.x + 16,
			y: box.y + 16,
			width: box.width - 32,
			height: box.height - 32
		};
		const title = this.add.text(inner.x, inner.y, "Manual adjust", textStyle(typeRole.barTitle, surface.ink.hex));
		fitText(title, inner.width, typeRole.barTitle.size);
		let y = title.y + title.height + 4;
		const subtitleText = target ? [target.name, target.detail].filter((part) => part.length > 0).join(" · ") : model?.unavailable ?? "Pick what to correct. Each correction is made by hand and the game log says so.";
		const subtitle = this.add.text(inner.x, y, subtitleText, textStyle(target ? typeRole.rowTitle : typeRole.body, surface.ink.hex, ink.secondary)).setFontSize(target ? 15 : 13).setWordWrapWidth(inner.width);
		clampLines(subtitle, 2);
		if (target?.cardId) this.#headerHover = {
			rect: {
				x: inner.x,
				y,
				width: inner.width,
				height: subtitle.height
			},
			cardId: target.cardId
		};
		y += subtitle.height + 6;
		const note = this.#error ? {
			text: `✕ ${this.#error}`,
			color: accent.heroRed.hex
		} : this.#done ? {
			text: `✓ Done: ${this.#done}`,
			color: surface.ink.hex
		} : null;
		if (note) {
			const line = this.add.text(inner.x, y, note.text, textStyle(typeRole.label, note.color, 1)).setFontSize(12).setWordWrapWidth(inner.width);
			clampLines(line, 2);
			y += line.height + 6;
		} else if (target) y += 22;
		const footerY = inner.y + inner.height - hit.primary;
		const bodyRect = {
			x: inner.x,
			y: y + 4,
			width: inner.width,
			height: Math.max(0, footerY - 12 - (y + 4))
		};
		const stops = /* @__PURE__ */ new Map();
		const order = [];
		const clip = () => this.#list?.rect ?? null;
		const suppressClick = () => this.#list?.isDragSuppressingClick ?? false;
		if (model && !model.unavailable) {
			if (target) this.#drawChoices(target, bodyRect, clip, suppressClick, stops, order);
			else this.#drawTargets(model, bodyRect, clip, suppressClick, stops, order);
		}
		const done = target ? {
			x: inner.x + (inner.width + 12) / 2,
			y: footerY,
			width: (inner.width - 12) / 2,
			height: hit.primary
		} : {
			x: inner.x,
			y: footerY,
			width: inner.width,
			height: hit.primary
		};
		if (target) {
			const backRect = {
				x: inner.x,
				y: footerY,
				width: (inner.width - 12) / 2,
				height: hit.primary
			};
			const back = new McButton(this, {
				kind: "secondary",
				label: "Back to the list",
				type: BUTTON_TYPE,
				rect: backRect,
				onClick: () => this.#back()
			});
			this.#buttons.push(back);
			stops.set("back", {
				rect: backRect,
				activate: () => this.#back()
			});
			order.push("back");
		}
		const doneButton = new McButton(this, {
			kind: "primary",
			label: "Done",
			type: BUTTON_TYPE,
			rect: done,
			onClick: () => this.#close()
		});
		this.#buttons.push(doneButton);
		this.#hints.button(doneButton, [target ? "activate" : "cancel"], "ink");
		stops.set("done", {
			rect: done,
			activate: () => this.#close()
		});
		order.push("done");
		this.#route?.set(order, stops);
		this.#hover?.onDraw();
	}
	#drawTargets(model, rect, clip, suppressClick, stops, order) {
		const rows = this.#rowsOf(model);
		const renderRow = (index, at) => {
			const row = rows[index];
			const objects = [];
			if (row.kind === "heading") {
				const text = this.add.text(at.x + 4, at.y + 8, row.title.toUpperCase(), textStyle(typeRole.label, surface.ink.hex, ink.secondary)).setFontSize(11);
				fitText(text, at.width - 16, 11);
				objects.push(text);
				return { objects };
			}
			const { target } = row;
			const button = new McButton(this, {
				kind: "secondary",
				label: target.detail ? `${target.name} · ${target.detail}` : target.name,
				type: BUTTON_TYPE,
				rect: {
					x: at.x + 4,
					y: at.y + 3,
					width: at.width - 14,
					height: 46
				},
				wrap: true,
				onClick: () => this.#pick(target),
				clip,
				suppressClick
			});
			objects.push(button.container);
			return { objects };
		};
		this.#list = new McVirtualList(this, {
			rect,
			rowHeight: ROW_HEIGHT,
			rowHeightOf: (index) => rows[index].kind === "heading" ? HEADING_HEIGHT : ROW_HEIGHT,
			count: rows.length,
			renderRow,
			scroll: this.#listScroll
		});
		const list = this.#list;
		rows.forEach((row, index) => {
			if (row.kind !== "target") return;
			const key = `target:${row.target.id}`;
			stops.set(key, {
				rect: () => list.rectFor(index),
				activate: () => this.#pick(row.target),
				ensureVisible: () => list.scrollIntoView(index)
			});
			order.push(key);
		});
	}
	#drawChoices(target, rect, clip, suppressClick, stops, order) {
		const columns = 2;
		const rowCount = Math.ceil(target.choices.length / columns);
		const gap = 8;
		const cellWidth = (rect.width - 14 - gap) / columns;
		const buttonRectOf = (at, column) => ({
			x: at.x + 4 + column * (cellWidth + gap),
			y: at.y + 3,
			width: cellWidth,
			height: 46
		});
		const renderRow = (index, at) => {
			const objects = [];
			for (let column = 0; column < columns; column++) {
				const picked = target.choices[index * columns + column];
				if (!picked) continue;
				const button = new McButton(this, {
					kind: "secondary",
					label: picked.label,
					type: BUTTON_TYPE,
					rect: buttonRectOf(at, column),
					wrap: true,
					onClick: () => this.#apply(picked),
					clip,
					suppressClick
				});
				objects.push(button.container);
			}
			return { objects };
		};
		this.#list = new McVirtualList(this, {
			rect,
			rowHeight: ROW_HEIGHT,
			count: rowCount,
			renderRow,
			scroll: this.#targetScroll
		});
		const list = this.#list;
		target.choices.forEach((picked, index) => {
			const row = Math.floor(index / columns);
			const key = `choice:${index}`;
			stops.set(key, {
				rect: () => buttonRectOf(list.rectFor(row), index % columns),
				activate: () => this.#apply(picked),
				ensureVisible: () => list.scrollIntoView(row)
			});
			order.push(key);
		});
	}
};
export { ManualAdjustOverlay };
