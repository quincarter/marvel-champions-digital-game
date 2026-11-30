import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { Nn as AOS_EVIDENCE_COMBINATIONS } from "./src-CjKF1qqL.js";
import { t as CARDS_BY_ID } from "./pool-H7vPnMc2.js";
import { o as artFor } from "./art-source-BkYxbMUr.js";
import { n as drawArt, t as cardArt } from "./card-art-Bs8oR0pl.js";
import { oa as evidenceRowId } from "./setup-DwgtlrGq.js";
import { S as typeRole, _ as signal, a as accent, b as surface, d as hit, f as ink } from "./tokens-73oS1jOt.js";
import { l as textStyle } from "./theme-Cwdm7LOU.js";
import { n as McButton, p as fitText, y as paintPanel } from "./widgets-BW_6LTr4.js";
import { n as drawEvidenceGrid, r as evidenceGridWantedHeight, t as drawBoardMemberKey } from "./evidence-grid-D9j9vnbH.js";
import { t as destroyChildren } from "./destroy-children-BzZ_i2fM.js";
import { i as evidenceInputOf, n as evidenceBoardOf } from "./evidence-model-Dg6Yxa6G.js";
import "./src-Bd5ah3Vu.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { n as onTap } from "./tap-Dadqy6dX.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/scenes/evidence.ts
/**
* The Evidence view for Baron Zemo (MC50 pp. 18 and 19): the two envelopes by size while they are hidden, the evidence
* the players hold faceup, the grid of 27 combinations with the crossed-out rows dimmed, and, once the accusation has
* been made, the answer. Opened from the Board's EVIDENCE button (or the E key), launched over the Board with no payload.
* Read only: it sends no command.
*
* It draws `view/evidence-model.ts#evidenceBoardOf`, which is built from the sealed state (`evidenceInputOf`), so a
* hidden pile's cards are never in reach of this file: only their count is. Every card on it opens Inspect.
*/
var PAD = 14;
var BAR = 40;
var KEY = 28;
var lookup = (id) => CARDS_BY_ID.get(id);
var EvidenceOverlay = class extends __webpack_exports__default.Scene {
	#from = "";
	#buttons = [];
	#route = null;
	#artOff = null;
	constructor() {
		super(SCENES.evidence);
	}
	create(data = {}) {
		this.#from = data.from ?? SCENES.board;
		const from = this.scene.get(this.#from);
		if (from) {
			from.input.enabled = false;
			if (from.input.keyboard) from.input.keyboard.enabled = false;
		}
		const onResize = () => this.#draw();
		this.scale.on("resize", onResize, this);
		this.#route = new FocusRoute(this, {
			blocked: () => this.scene.isActive(SCENES.inspect),
			onCancel: () => this.scene.stop()
		});
		this.#artOff = cardArt(this).onArrived(() => this.#draw());
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.scale.off("resize", onResize, this);
			this.#artOff?.();
			this.#artOff = null;
			for (const button of this.#buttons) button.destroy();
			this.#buttons = [];
			if (from) {
				from.input.enabled = true;
				if (from.input.keyboard) from.input.keyboard.enabled = true;
			}
		});
		this.#draw();
	}
	#inspect(cardId) {
		this.scene.launch(SCENES.inspect, { card: {
			cardId,
			face: { kind: "front" }
		} });
		this.scene.bringToTop(SCENES.inspect);
	}
	#view() {
		const game = appSession().store.state.game;
		const input = game ? evidenceInputOf(game) : null;
		return input ? evidenceBoardOf(input, AOS_EVIDENCE_COMBINATIONS, lookup) : null;
	}
	#draw() {
		for (const button of this.#buttons) button.destroy();
		this.#buttons = [];
		destroyChildren(this);
		const { width, height } = this.scale.gameSize;
		const view = this.#view();
		this.add.zone(0, 0, width, height).setOrigin(0, 0).setInteractive().on("pointerdown", () => this.scene.stop());
		this.add.graphics().fillStyle(surface.void.hex, .78).fillRect(0, 0, width, height);
		const narrow = width < 600;
		const boxWidth = Math.min(1040, width - (narrow ? 12 : 32));
		const gridHeight = evidenceGridWantedHeight(boxWidth - 28);
		const pileHeight = narrow ? 96 : 118;
		const answerHeight = view?.answer ? narrow ? 84 : 66 : 0;
		const wanted = 54 + pileHeight + 10 + gridHeight + 6 + KEY + (answerHeight ? answerHeight + 10 : 0) + 12 + hit.target + PAD;
		const boxHeight = Math.min(height - 12, wanted);
		const box = {
			x: Math.round((width - boxWidth) / 2),
			y: Math.max(6, Math.round((height - boxHeight) / 2)),
			width: boxWidth,
			height: boxHeight
		};
		const ground = this.add.graphics();
		ground.fillStyle(surface.paper.hex, 1).fillRect(box.x, box.y, box.width, box.height);
		ground.lineStyle(4, surface.ink.hex, 1).strokeRect(box.x, box.y, box.width, box.height);
		this.add.zone(box.x, box.y, box.width, box.height).setOrigin(0, 0).setInteractive();
		ground.fillStyle(surface.ink.hex, 1).fillRect(box.x, box.y, box.width, BAR);
		this.add.text(box.x + PAD, box.y + BAR / 2, "EVIDENCE", textStyle(typeRole.barTitle, surface.paper.hex)).setOrigin(0, .5).setLetterSpacing(2);
		const status = this.add.text(box.x + box.width - PAD, box.y + BAR / 2, view?.status ?? "No evidence in this game", textStyle(typeRole.emphasis, signal.caution.hex)).setOrigin(1, .5);
		fitText(status, box.width - 170, 12);
		const stops = /* @__PURE__ */ new Map();
		const order = [];
		const addCard = (key, rect, cardId) => {
			stops.set(key, {
				rect,
				activate: () => this.#inspect(cardId),
				inspect: () => this.#inspect(cardId)
			});
			order.push(key);
		};
		let y = box.y + BAR + PAD;
		const inner = box.width - 28;
		if (view) {
			const piles = view.piles;
			const gap = 10;
			const tileWidth = piles.length > 0 ? (inner - gap * (piles.length - 1)) / piles.length : inner;
			piles.forEach((pile, index) => {
				const tile = {
					x: box.x + PAD + index * (tileWidth + gap),
					y,
					width: tileWidth,
					height: pileHeight
				};
				this.#drawPile(tile, pile, narrow, (rect, card) => addCard(`pile:${pile.pile}:${card.cardId}`, rect, card.cardId));
			});
			y += pileHeight + 10;
			const marks = /* @__PURE__ */ new Map();
			if (view.answer?.accused) marks.set(evidenceRowId(view.answer.accused), "accused");
			if (view.answer?.mole) marks.set(evidenceRowId(view.answer.mole), "mole");
			const gridRect = {
				x: box.x + PAD,
				y,
				width: inner,
				height: gridHeight
			};
			const drawn = drawEvidenceGrid(this, gridRect, view.grid, {
				marks,
				onInspect: (cardId) => this.#inspect(cardId)
			});
			for (const [cardId, rect] of drawn.cardRects) addCard(`grid:${cardId}`, rect, cardId);
			y += gridHeight + 6;
			const keyRects = drawBoardMemberKey(this, {
				x: box.x + PAD,
				y,
				width: inner,
				height: KEY
			}, view.grid.members, (id) => this.#inspect(id));
			for (const [cardId, rect] of keyRects) addCard(`member:${cardId}`, rect, cardId);
			y += 38;
			if (view.answer) {
				this.#drawAnswer({
					x: box.x + PAD,
					y,
					width: inner,
					height: answerHeight
				}, view);
				y += answerHeight + 10;
			}
		} else this.add.text(box.x + PAD, y, "This game has no evidence to gather.", textStyle(typeRole.body, surface.ink.hex));
		const closeRect = {
			x: box.x + PAD,
			y: box.y + box.height - PAD - hit.target,
			width: inner,
			height: hit.target
		};
		this.#buttons.push(new McButton(this, {
			kind: "secondary",
			label: "Close",
			type: {
				...typeRole.label,
				size: 13
			},
			rect: closeRect,
			onClick: () => this.scene.stop()
		}));
		stops.set("close", {
			rect: closeRect,
			activate: () => this.scene.stop()
		});
		order.push("close");
		this.#route?.set(order, stops);
		window.__mcEvidenceDebug = {
			box: () => box,
			closeRect: () => closeRect,
			view: () => view
		};
	}
	/** One envelope: its title, how many cards are still hidden (a count, never which), and the cards turned faceup. */
	#drawPile(tile, pile, narrow, register) {
		const g = this.add.graphics();
		paintPanel(g, tile, "card", "rest");
		this.add.text(tile.x + 8, tile.y + 6, pile.title.toUpperCase(), textStyle(typeRole.label, surface.ink.hex));
		const hidden = pile.hiddenCount > 0 ? `${pile.hiddenCount} hidden` : pile.faceup.length > 0 ? "all faceup" : "empty";
		const stacked = tile.width < 320;
		this.add.text(stacked ? tile.x + 8 : tile.x + tile.width - 8, stacked ? tile.y + 19 : tile.y + 6, hidden.toUpperCase(), textStyle(typeRole.label, accent.heroRed.hex)).setOrigin(stacked ? 0 : 1, 0);
		const thumbHeight = tile.height - (stacked ? 44 : 30);
		const thumbWidth = Math.round(thumbHeight * (63 / 88));
		let x = tile.x + 8;
		const top = tile.y + (stacked ? 36 : 24);
		const backs = Math.min(pile.hiddenCount, 6);
		for (let index = 0; index < backs; index++) {
			const back = {
				x,
				y: top,
				width: thumbWidth,
				height: thumbHeight
			};
			g.fillStyle(surface.ink.hex, 1).fillRect(back.x, back.y, back.width, back.height);
			g.lineStyle(2, surface.paper.hex, 1).strokeRect(back.x + 3, back.y + 3, back.width - 6, back.height - 6);
			if (index === backs - 1) this.add.text(back.x + back.width / 2, back.y + back.height / 2, "?", textStyle(typeRole.stat, surface.paper.hex)).setOrigin(.5);
			x += Math.round(thumbWidth * .4);
		}
		if (backs > 0) x += thumbWidth - Math.round(thumbWidth * .4) + 10;
		for (const card of pile.faceup) {
			const rect = {
				x,
				y: top,
				width: thumbWidth,
				height: thumbHeight
			};
			const key = cardArt(this).request(this, artFor(lookup(card.cardId), { kind: "front" }));
			g.fillStyle(surface.parchment.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
			if (!drawArt(this, key, rect, { fit: "cover" })) this.add.text(rect.x + rect.width / 2, rect.y + rect.height / 2, card.name, {
				...textStyle(typeRole.label, surface.ink.hex),
				align: "center"
			}).setOrigin(.5).setWordWrapWidth(rect.width - 4, true);
			g.lineStyle(2, surface.ink.hex, 1).strokeRect(rect.x, rect.y, rect.width, rect.height);
			const cardZone = this.add.zone(rect.x, rect.y, rect.width, rect.height).setOrigin(0, 0).setInteractive({ useHandCursor: true });
			onTap(cardZone, () => this.#inspect(card.cardId), `evidence:${card.cardId}`);
			register(rect, card);
			x += thumbWidth + 4;
		}
		if (pile.faceup.length > 0 && !narrow) {
			const names = this.add.text(x + 4, top + 2, pile.faceup.map((card) => card.name).join("\n"), textStyle(typeRole.emphasis, surface.ink.hex)).setLineSpacing(2);
			const room = tile.x + tile.width - 8 - names.x;
			if (room > 40) fitText(names, room, 11);
			else names.destroy();
		}
	}
	/** What was accused, who the mole was, and how the two compare. */
	#drawAnswer(area, view) {
		const answer = view.answer;
		if (!answer) return;
		const g = this.add.graphics();
		paintPanel(g, area, "card", "rest");
		const lines = [
			answer.accusedLine ? `ACCUSED  ${answer.accusedLine}` : null,
			answer.moleLine ? `MOLE  ${answer.moleLine}` : null,
			answer.verdict
		].filter((line) => line !== null);
		this.add.text(area.x + 8, area.y + 5, lines.join("\n"), textStyle(typeRole.emphasis, surface.ink.hex, ink.body)).setLineSpacing(2).setWordWrapWidth(area.width - 16, true);
	}
};
export { EvidenceOverlay };
