import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { t as gameCardsById } from "./game-deps-B_0NJ16s.js";
import { o as artFor } from "./art-source-BkYxbMUr.js";
import { n as drawArt, t as cardArt } from "./card-art-Bs8oR0pl.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { S as typeRole, b as surface, d as hit } from "./tokens-73oS1jOt.js";
import { t as destroyChildren } from "./destroy-children-BzZ_i2fM.js";
import { t as HoverPreview, u as screenHoverArea } from "./card-hover-preview-CFsrLbyE.js";
import { l as textStyle } from "./theme-Cwdm7LOU.js";
import { I as clipHoverRect, U as hoverSlotOf, n as McButton } from "./widgets-BW_6LTr4.js";
import { t as choosingSidesOf } from "./choosing-sides-DaK-ywrz.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/scenes/choosing-sides.ts
/**
* The Choosing Sides "cards earned" sheet (issue #883, plan M9; MC56 p. 16): when a team's Choosing Sides side scheme is
* defeated and Now It's Personal comes into play, this says so and shows the four basic player cards of the team's own
* leader that are still set aside, each with the hover popover. Taking them is Now It's Personal's own Action (two per
* hero), answered through the ordinary choice; this only shows them. The words and cards come from
* `view/choosing-sides.ts`.
*/
var INK = surface.ink.hex;
var PAPER = surface.paper.hex;
var ChoosingSidesOverlay = class extends __webpack_exports__default.Scene {
	#data = {};
	#buttons = [];
	#route = null;
	#hover = null;
	#faces = [];
	constructor() {
		super(SCENES.choosingSides);
	}
	init(data) {
		this.#data = data ?? {};
	}
	create() {
		this.#route = new FocusRoute(this, {
			onCancel: () => this.#close(),
			primary: () => "close"
		});
		this.#hover = new HoverPreview(this, {
			cardIds: () => this.#hoverIds(),
			area: (pointer) => screenHoverArea(this, pointer)
		});
		const redraw = () => this.#draw();
		const offArt = cardArt(this).onArrived(() => {
			if (this.sys.isActive()) this.#draw();
		});
		this.scale.on("resize", redraw, this);
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.scale.off("resize", redraw, this);
			offArt();
			this.#hover?.destroy();
			this.#hover = null;
			for (const b of this.#buttons) b.destroy();
			this.#buttons = [];
		});
		this.#draw();
	}
	#close() {
		this.scene.stop();
	}
	#view() {
		if (this.#data.preview) return this.#data.preview;
		const { game, perspectiveId } = appSession().store.state;
		return game && perspectiveId ? choosingSidesOf(game, perspectiveId) : null;
	}
	#hoverIds() {
		const found = /* @__PURE__ */ new Map();
		const { width, height } = this.scale.gameSize;
		this.#faces.forEach(({ cardId, rect }, index) => {
			const shown = clipHoverRect(rect, {
				x: 0,
				y: 0,
				width,
				height
			});
			if (shown) found.set(hoverSlotOf(cardId, `earned${index}`), {
				...shown,
				cardId,
				through: true
			});
		});
		return found;
	}
	#text(x, y, text, size, width, bold = false) {
		return this.add.text(x, y, text, textStyle(bold ? typeRole.rowTitle : typeRole.body, INK)).setFontSize(size).setWordWrapWidth(width, true);
	}
	#draw() {
		for (const b of this.#buttons) b.destroy();
		this.#buttons = [];
		destroyChildren(this);
		this.#faces = [];
		const view = this.#view();
		if (!view) {
			this.scene.stop();
			return;
		}
		const { width, height } = this.scale.gameSize;
		this.add.zone(0, 0, width, height).setOrigin(0, 0).setInteractive();
		this.add.graphics().fillStyle(surface.void.hex, .7).fillRect(0, 0, width, height);
		const boxW = Math.min(560, width - 16);
		const boxH = Math.min(height - 16, 560);
		const box = {
			x: (width - boxW) / 2,
			y: (height - boxH) / 2,
			width: boxW,
			height: boxH
		};
		const g = this.add.graphics();
		g.fillStyle(PAPER, 1).fillRect(box.x, box.y, box.width, box.height);
		g.lineStyle(4, INK, 1).strokeRect(box.x, box.y, box.width, box.height);
		const x = box.x + 16;
		const w = box.width - 32;
		let y = box.y + 12;
		y += this.add.text(x, y, t("comp.reward.title"), textStyle(typeRole.barTitle, INK)).setWordWrapWidth(w, true).height + 8;
		y += this.#text(x, y, t("comp.reward.body", { leader: view.leaderName }), 14, w).height + 6;
		y += this.#text(x, y, t("comp.reward.each"), 14, w, true).height + 10;
		const closeRect = {
			x,
			y: box.y + box.height - 12 - hit.target,
			width: w,
			height: hit.target
		};
		const cards = view.remaining;
		const perRow = w >= 440 ? Math.max(1, cards.length) : Math.min(2, Math.max(1, cards.length));
		const rows = Math.ceil(cards.length / perRow) || 1;
		const gap = 8;
		const room = closeRect.y - 10 - y;
		const cardW = Math.min((w - gap * (perRow - 1)) / perRow, (room - gap * (rows - 1)) / rows * .715);
		const cardH = cardW / .715;
		cards.forEach((card, index) => {
			const col = index % perRow;
			const row = Math.floor(index / perRow);
			const rowCount = Math.min(perRow, cards.length - row * perRow);
			const rowW = rowCount * cardW + (rowCount - 1) * gap;
			const art = {
				x: x + (w - rowW) / 2 + col * (cardW + gap),
				y: y + row * (cardH + gap),
				width: cardW,
				height: cardH
			};
			this.add.graphics().fillStyle(surface.parchment.hex, 1).fillRect(art.x, art.y, art.width, art.height);
			const face = gameCardsById().get(card.cardId);
			const key = face ? cardArt(this).request(this, artFor(face, { kind: "front" })) : null;
			if (!drawArt(this, key, art, { fit: "contain" })) this.add.text(art.x + art.width / 2, art.y + art.height / 2, card.name, textStyle(typeRole.label, INK)).setOrigin(.5).setWordWrapWidth(art.width - 6, true).setAlign("center");
			this.#faces.push({
				cardId: card.cardId,
				rect: art
			});
		});
		const close = () => {
			this.#close();
		};
		this.#buttons.push(new McButton(this, {
			kind: "primary",
			label: t("comp.over.close"),
			type: {
				...typeRole.label,
				size: 12
			},
			rect: closeRect,
			onClick: close
		}));
		const stops = /* @__PURE__ */ new Map([["close", {
			rect: closeRect,
			activate: close
		}]]);
		this.#route?.set(["close"], stops);
	}
};
export { ChoosingSidesOverlay };
