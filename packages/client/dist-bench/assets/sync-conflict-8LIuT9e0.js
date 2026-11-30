import { i as t } from "./translate-7QrPtBxA.js";
import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { S as typeRole, b as surface, d as hit } from "./tokens-73oS1jOt.js";
import { l as textStyle, t as caseOf } from "./theme-Cwdm7LOU.js";
import { t as GlyphHints } from "./glyph-hints-EN0xHyr5.js";
import { n as McButton } from "./widgets-BW_6LTr4.js";
import { t as destroyChildren } from "./destroy-children-BzZ_i2fM.js";
import { t as OverlayMotion } from "./transitions-BhnwY3dE.js";
import { d as formFactorFor } from "./layout-DGbpO-ga.js";
import { i as peekMoveLabel, n as peekBannerLayout, r as peekEdge, t as flipPeekEdge } from "./peek-banner-B-Knf6sZ.js";
import { c as conflictPromptOf, t as CONFLICT_CLOSED } from "./sync-model-BOIMIeob.js";
import { f as syncSetupButtonSpan } from "./sync-setup-prompt-CALtQZ0m.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { t as PressGuard } from "./press-guard-DRYt_260.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/scenes/sync-conflict.ts
/**
* "Which copy do you want to keep?" (issue #276, step 2): both devices played the same game since they last synced and
* the two games went different ways. Launched by `scenes/sync-prompt.ts` over whatever screen is up, one game at a time.
* It names the game, says each side's round and last play time (and which is newer, in words), and offers Keep this
* device, Keep the other device and Keep both (not for a campaign game, which says why). The choice that loses nothing,
* Keep both (Keep this device for a campaign), is the primary button and first in the keyboard route. Nothing is
* decided by a timer or by closing the prompt: the sync waits for the answer.
*
* When the Board is up, "Peek at table" steps the panel aside for a compact banner (`view/peek-banner.ts`) so the table
* can be looked over before choosing.
*/
var buttonType = {
	...typeRole.label,
	size: 13
};
var PANEL_MAX = 560;
var PAD = 20;
var SyncConflictOverlay = class extends __webpack_exports__default.Scene {
	#pending = null;
	#buttons = [];
	#route = null;
	#motion = new OverlayMotion();
	#peeking = false;
	#hints;
	/** Holds the pad until the panel has opened and the buttons held when it popped up are let go. */
	#guard;
	/** The choice Start presses: the prompt's default (the peek banner has Back). */
	#defaultChoice = null;
	#answered = false;
	constructor() {
		super(SCENES.syncConflict);
	}
	create(data) {
		this.#pending = data.pending;
		this.#motion = new OverlayMotion();
		this.#peeking = false;
		this.#answered = false;
		const onResize = () => this.#draw();
		this.scale.on("resize", onResize, this);
		this.#hints = new GlyphHints(this);
		this.#guard = new PressGuard(this);
		this.#route = new FocusRoute(this, {
			blocked: () => !this.#guard.armed,
			onCancel: () => this.#peeking ? this.#setPeek(false) : void 0,
			primary: () => this.#peeking ? "back" : this.#defaultChoice
		});
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.scale.off("resize", onResize, this);
			this.#hints.dispose();
			for (const button of this.#buttons) button.destroy();
			this.#buttons = [];
			this.game.events.emit(CONFLICT_CLOSED);
		});
		this.#draw();
	}
	#answer(choice) {
		if (this.#answered || !this.#pending) return;
		this.#answered = true;
		this.#pending.answer(choice);
		this.#motion.exit(this, () => this.scene.stop());
	}
	#setPeek(on) {
		this.#peeking = on;
		this.#draw();
	}
	/** The Board (or its deal) is what a peek shows; elsewhere the dimmed screen already shows enough. */
	get #tableUp() {
		return this.scene.isActive(SCENES.board) || this.scene.isPaused(SCENES.board) || this.scene.isActive(SCENES.setupDeal) || this.scene.isPaused(SCENES.setupDeal);
	}
	#draw() {
		if (this.#motion.leaving || !this.#pending) return;
		for (const button of this.#buttons) button.destroy();
		this.#buttons = [];
		this.#hints.reset();
		destroyChildren(this);
		const prompt = conflictPromptOf(this.#pending.conflict, Date.now());
		this.#defaultChoice = this.#pending.conflict.campaign ? null : prompt.defaultChoice;
		const { width, height } = this.scale.gameSize;
		const stops = /* @__PURE__ */ new Map();
		const order = [];
		if (this.#peeking) {
			const phone = formFactorFor(width, height) === "phone" || formFactorFor(width, height) === "phoneLandscape";
			const area = {
				x: 8,
				y: 8,
				width: width - 16,
				height: height - 16
			};
			const layout = peekBannerLayout(area, peekEdge(), phone);
			const ground = this.add.graphics();
			ground.fillStyle(surface.ink.hex, 1).fillRect(layout.banner.x, layout.banner.y, layout.banner.width, layout.banner.height);
			ground.lineStyle(2, surface.paper.hex, 1).strokeRect(layout.banner.x, layout.banner.y, layout.banner.width, layout.banner.height);
			this.add.text(layout.text.x, layout.text.y + layout.text.height / 2, t("sync.conflict.titleShort"), textStyle(typeRole.label, surface.paper.hex)).setOrigin(0, .5);
			const move = () => {
				flipPeekEdge();
				this.#draw();
			};
			const back = () => this.#setPeek(false);
			this.#buttons.push(new McButton(this, {
				kind: "secondary",
				label: peekMoveLabel(layout.edge),
				type: buttonType,
				rect: layout.move,
				onClick: move
			}));
			const backButton = new McButton(this, {
				kind: "secondary",
				label: t("saveData.back"),
				type: buttonType,
				rect: layout.back,
				onClick: back
			});
			this.#buttons.push(backButton);
			this.#hints.button(backButton, ["cancel"], "paper");
			stops.set("back", {
				rect: layout.back,
				activate: back
			});
			stops.set("move", {
				rect: layout.move,
				activate: move
			});
			order.push("back", "move");
			this.#route?.set(order, stops);
			return;
		}
		const zone = this.add.zone(0, 0, width, height).setOrigin(0, 0).setInteractive();
		const scrim = this.add.graphics();
		scrim.fillStyle(surface.void.hex, .7).fillRect(0, 0, width, height);
		const ground = this.add.graphics();
		const panelWidth = Math.min(PANEL_MAX, width - 24);
		const x = Math.round((width - panelWidth) / 2);
		const inner = panelWidth - 40;
		const buttonWidth = Math.min(inner, 400);
		const rows = [];
		const textRow = (value, style, size, gap) => {
			const object = this.add.text(x + PAD, 0, value, style).setFontSize(size).setWordWrapWidth(inner).setLineSpacing(3);
			rows.push({
				height: object.height + gap,
				place: (y) => object.setY(y)
			});
		};
		const buttonRow = (spec, detail) => {
			const span = syncSetupButtonSpan(x + PAD, inner, spec.width ?? buttonWidth);
			const detailObject = detail ? this.add.text(span.x + span.width / 2, 0, detail, {
				...textStyle(typeRole.body, surface.paper.hex, .75),
				align: "center"
			}).setOrigin(.5, 0).setFontSize(11).setWordWrapWidth(span.width) : null;
			rows.push({
				height: hit.primary + 2 + (detailObject ? detailObject.height : 0) + 8,
				place: (y) => {
					const rect = {
						x: span.x,
						y,
						width: span.width,
						height: hit.primary
					};
					this.#buttons.push(new McButton(this, {
						kind: spec.primary ? "primary" : "secondary",
						label: spec.label,
						type: buttonType,
						rect,
						onClick: spec.onClick
					}));
					stops.set(spec.id, {
						rect,
						activate: spec.onClick
					});
					detailObject?.setY(y + hit.primary + 2);
				}
			});
		};
		textRow(caseOf(typeRole.sectionHeader, prompt.title), textStyle(typeRole.sectionHeader, surface.paper.hex), 20, 8);
		textRow(prompt.body, textStyle(typeRole.body, surface.paper.hex, .9), 14, 12);
		for (const side of [prompt.local, prompt.remote]) {
			textRow(`${side.heading}${side.newer ? " " + t("sync.conflict.newer") : ""}`, textStyle(typeRole.label, surface.paper.hex), 13, 0);
			textRow(side.line, textStyle(typeRole.body, surface.paper.hex, .85), 13, 8);
		}
		for (const button of prompt.buttons) buttonRow({
			id: button.choice,
			label: button.label,
			primary: button.choice === prompt.defaultChoice,
			onClick: () => this.#answer(button.choice)
		}, button.detail);
		if (prompt.campaignNote) textRow(prompt.campaignNote, textStyle(typeRole.body, surface.paper.hex, .85), 12, 8);
		if (this.#tableUp) buttonRow({
			id: "peek",
			label: t("sync.conflict.peek"),
			primary: false,
			width: Math.min(inner, 220),
			onClick: () => this.#setPeek(true)
		}, null);
		const panelHeight = rows.reduce((sum, row) => sum + row.height, 0) + 40;
		const panelTop = Math.max(8, Math.round((height - panelHeight) / 2));
		let y = panelTop + PAD;
		for (const row of rows) {
			row.place(y);
			y += row.height;
		}
		ground.fillStyle(surface.ink.hex, 1).fillRect(x, panelTop, panelWidth, panelHeight);
		ground.lineStyle(4, surface.paper.hex, 1).strokeRect(x, panelTop, panelWidth, panelHeight);
		this.children.sendToBack(ground);
		this.children.sendToBack(scrim);
		this.children.sendToBack(zone);
		order.push(prompt.defaultChoice, ...prompt.buttons.map((b) => b.choice).filter((c) => c !== prompt.defaultChoice));
		if (stops.has("peek")) order.push("peek");
		this.#route?.set(order, stops);
		this.#motion.enter(this, {
			scrim: [scrim],
			panels: this.children.list.filter((o) => o !== zone && o !== scrim)
		});
	}
};
export { SyncConflictOverlay };
