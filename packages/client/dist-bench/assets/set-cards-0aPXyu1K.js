import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { f as currentCardsById, m as currentEncounterSets } from "./pool-H7vPnMc2.js";
import { S as typeRole, a as accent, b as surface, d as hit } from "./tokens-73oS1jOt.js";
import { o as artFor } from "./art-source-BkYxbMUr.js";
import { o as cardFaces } from "./lazy-text-Co7sUOnp.js";
import { t as artThumbSpec } from "./roster-panel-DVK73Q2v.js";
import { l as textStyle, n as cssOf } from "./theme-Cwdm7LOU.js";
import { I as clipHoverRect, U as hoverSlotOf, n as McButton, p as fitText } from "./widgets-BW_6LTr4.js";
import { n as VariableListScroll, t as McScrollRegion } from "./scroll-region-CnEyiPF4.js";
import { t as addPressShield } from "./press-shield-mFTWGQ8Y.js";
import { n as onTap } from "./tap-Dadqy6dX.js";
import { l as resetHoverCards, t as HoverPreview, u as screenHoverArea } from "./card-hover-preview-CFsrLbyE.js";
import { t as destroyChildren } from "./destroy-children-BzZ_i2fM.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { L as cardSizeFactor } from "./input-shortcuts-BDd0Axu9.js";
import { c as setSheetFor } from "./civil-war-builder-model-Ba_iX_d5.js";
import { i as rectsNearViewport } from "./civil-war-builder-art-D7F8ERpz.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/view/set-sheet-layout.ts
/**
* The "cards in this set" sheet's geometry (Set cards, and the sectioned sheet of `set-cards-layout.ts`): a pure
* function from the viewport and the card count to rectangles. No Phaser, no state.
*/
/** A zero, negative or non-finite factor means Standard. */
function safeScale(cardScale) {
	return Number.isFinite(cardScale) && cardScale > 0 ? cardScale : 1;
}
/** Under each card: its name (up to two lines) and its type line. */
var SHEET_CAPTION = 46;
function setSheetLayout(viewport, count, cardScale = 1) {
	const scale = safeScale(cardScale);
	const margin = viewport.width < 520 ? 8 : 24;
	const width = Math.min(viewport.width - margin * 2, 760);
	const maxHeight = Math.min(viewport.height - margin * 2, 640);
	const headerHeight = 60;
	const footerHeight = 68;
	const bodyWidth = width - 24;
	const gap = 10;
	const columns = Math.max(scale > 1 ? 1 : 2, Math.min(5, Math.floor((bodyWidth + gap) / (104 * scale + gap))));
	const cellW = (bodyWidth - (columns - 1) * gap) / columns;
	const imageHeight = Math.round(cellW * 1.4);
	const cellH = imageHeight + SHEET_CAPTION;
	const rows = Math.ceil(count / columns);
	const contentHeight = rows === 0 ? 0 : rows * cellH + (rows - 1) * gap;
	const height = Math.min(maxHeight, headerHeight + contentHeight + 4 + footerHeight + 8);
	const panel = {
		x: Math.round((viewport.width - width) / 2),
		y: Math.round((viewport.height - height) / 2),
		width,
		height
	};
	const header = {
		x: panel.x,
		y: panel.y,
		width,
		height: headerHeight
	};
	const close = {
		x: panel.x + width - 12 - 96,
		y: panel.y + 8,
		width: 96,
		height: hit.target
	};
	const footer = {
		x: panel.x,
		y: panel.y + height - footerHeight,
		width,
		height: footerHeight
	};
	const action = {
		x: panel.x + 12,
		y: footer.y + 8,
		width: width - 24,
		height: hit.primary
	};
	const body = {
		x: panel.x + 12,
		y: header.y + header.height,
		width: bodyWidth,
		height: footer.y - (header.y + header.height) - 4
	};
	return {
		panel,
		header,
		close,
		body,
		footer,
		action,
		columns,
		cells: Array.from({ length: count }, (_, i) => ({
			x: body.x + i % columns * (cellW + gap),
			y: body.y + Math.floor(i / columns) * (cellH + gap),
			width: cellW,
			height: cellH
		})),
		imageHeight,
		contentHeight
	};
}
var SECTION_GAP = 14;
var GAP = 10;
/** The sheet for sections of `counts[i]` cards each. */
function sectionedSheetLayout(viewport, counts, cardScale = 1, options = {}) {
	const headingHeight = options.headed ?? true ? 40 : 0;
	const total = counts.reduce((sum, n) => sum + n, 0);
	const base = setSheetLayout(viewport, Math.max(1, total), cardScale);
	const columns = base.columns;
	const cellW = base.cells[0]?.width ?? base.body.width;
	const cellH = base.cells[0]?.height ?? base.imageHeight;
	const headerHeight = base.header.height + (options.extraHeader ?? 0);
	const footerHeight = options.footer ?? true ? base.footer.height : 8;
	const offsets = [];
	let y = 0;
	counts.forEach((count, index) => {
		if (index > 0) y += SECTION_GAP;
		const heading = y;
		y += headingHeight;
		const cells = [];
		for (let i = 0; i < count; i++) cells.push(y + Math.floor(i / columns) * (cellH + GAP));
		const rows = Math.ceil(count / columns);
		y += rows === 0 ? 0 : rows * cellH + (rows - 1) * GAP;
		offsets.push({
			heading,
			cells
		});
	});
	const contentHeight = y;
	const margin = viewport.width < 520 ? 8 : 24;
	const maxHeight = Math.min(viewport.height - margin * 2, 640);
	const height = Math.min(maxHeight, headerHeight + contentHeight + 4 + footerHeight + (options.footer ?? true ? 8 : 0));
	const panel = {
		...base.panel,
		y: Math.round((viewport.height - height) / 2),
		height
	};
	const header = {
		...base.header,
		y: panel.y,
		height: headerHeight
	};
	const close = {
		...base.close,
		y: panel.y + 8
	};
	const footer = {
		...base.footer,
		y: panel.y + height - footerHeight
	};
	const action = {
		...base.action,
		y: footer.y + 8
	};
	const bodyTop = header.y + headerHeight;
	const body = {
		...base.body,
		y: bodyTop,
		height: footer.y - bodyTop - 4
	};
	const headings = offsets.map((o) => ({
		x: body.x,
		y: bodyTop + o.heading,
		width: body.width,
		height: headingHeight
	}));
	const sectionCells = offsets.map((o) => o.cells.map((top, i) => ({
		x: body.x + i % columns * (cellW + GAP),
		y: bodyTop + top,
		width: cellW,
		height: cellH
	})));
	return {
		...base,
		panel,
		header,
		close,
		footer,
		action,
		body,
		cells: sectionCells.flat(),
		contentHeight,
		headings,
		sectionCells
	};
}
// src/view/set-cards.ts
/** Wording for the "cards in this modular set" sheet (`scenes/set-cards.ts`). */
/** The line under the set's name: how many cards the set holds and how many are different. */
function setCardsSubtitle(totalCards, different) {
	const noun = totalCards === 1 ? "card" : "cards";
	if (different === totalCards && totalCards === 1) return "1 card. Tap it to read it.";
	return `${totalCards} ${noun}, ${different} different. Tap a card to read it.`;
}
/** Under a card's name: the copy count when there is more than one ("x2 · Minion"), then its type. */
function setCardCaption(copies, typeWord) {
	return `${copies > 1 ? `x${copies} · ` : ""}${typeWord}`;
}
// src/scenes/set-cards.ts
/**
* "Cards in this modular set": a sheet any screen opens over itself (`scene.launch(SCENES.setCards, data)`).
* A dim scrim (a tap closes), a panel with the set's name, a Close button, a scrolling grid of the set's distinct
* cards (tap one to read it in Inspect) and, when the caller gives an `action`, a primary footer button.
*
* The contract with the caller: pressing the footer button emits `mc-set-cards-action` on `game.events` with the
* set id, then stops this overlay. The caller never needs to know the overlay's internals. The drawing reuses the
* Civil War builder's sheet (`view/civil-war-builder-{model,art,layout}.ts`); nothing here computes game state.
*/
/** Event emitted on `game.events` when the footer button is pressed; the payload is the set id. */
var SET_CARDS_ACTION_EVENT = "mc-set-cards-action";
/** Faces this far (px) outside the scrolled view still load, so a flick does not scroll into blank tiles. */
var LOAD_MARGIN = 240;
var SetCardsOverlay = class extends __webpack_exports__default.Scene {
	#data = { setId: "" };
	#route = null;
	#region = null;
	#buttons = [];
	#thumbs = [];
	#stops = /* @__PURE__ */ new Map();
	#scroll = new VariableListScroll();
	/** Header room for a subtitle that wraps past one line (measured each draw). */
	#extraHeader = 0;
	/** The desktop hover popover over the card pictures (`ui/card-hover-preview.ts`), as in the Civil War builder. */
	#hover = null;
	#hoverFaces = [];
	constructor() {
		super(SCENES.setCards);
	}
	init(data) {
		this.#data = data;
		this.#scroll.reset();
	}
	create() {
		const from = this.#data.from ? this.scene.get(this.#data.from) : null;
		if (from) {
			from.input.enabled = false;
			if (from.input.keyboard) from.input.keyboard.enabled = false;
		}
		this.scale.on("resize", this.#draw, this);
		const offBaked = cardFaces(this).onBaked(() => this.#fillThumbs());
		this.#hover = new HoverPreview(this, {
			cardIds: () => this.#hoverCardIds(),
			area: (pointer) => screenHoverArea(this, pointer)
		});
		this.#route = new FocusRoute(this, {
			blocked: () => this.scene.isActive(SCENES.inspect),
			onCancel: () => this.#close()
		});
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			offBaked();
			this.#hover?.destroy();
			this.#hover = null;
			this.scale.off("resize", this.#draw, this);
			this.#clear();
			if (from) {
				from.input.enabled = true;
				if (from.input.keyboard) from.input.keyboard.enabled = true;
			}
		});
		this.#draw();
	}
	#clear() {
		this.#region?.destroy();
		this.#region = null;
		for (const button of this.#buttons) button.destroy();
		this.#buttons = [];
		this.#thumbs = [];
		this.#stops = /* @__PURE__ */ new Map();
	}
	/** The card pictures on screen now, each clipped to the scrolled body. */
	#hoverCardIds() {
		const found = /* @__PURE__ */ new Map();
		const body = this.#layoutNow().body;
		this.#hoverFaces.forEach(({ face, rect }, index) => {
			const shown = clipHoverRect({
				...rect,
				y: rect.y - this.#scroll.offsetPx
			}, body);
			if (shown) found.set(hoverSlotOf(face.cardId, `face${index}`), {
				...shown,
				cardId: face.cardId,
				face: face.face,
				through: true
			});
		});
		return found;
	}
	#close() {
		this.scene.stop();
	}
	#cardScale() {
		return cardSizeFactor(appSession().settings.cardSize);
	}
	#urlOf(face) {
		return artFor(currentCardsById().get(face.cardId), face.face)?.url ?? null;
	}
	#inspect(face) {
		this.scene.launch(SCENES.inspect, { card: {
			cardId: face.cardId,
			face: face.face
		} });
		this.scene.bringToTop(SCENES.inspect);
	}
	#text(x, y, text, type, width, maxLines, alpha = 1) {
		return this.add.text(x, y, text, {
			...textStyle(type, surface.ink.hex, alpha),
			...width ? { wordWrap: { width } } : {},
			...maxLines ? { maxLines } : {}
		});
	}
	/** Draws every waiting picture whose baked face is on hand and whose slot is near the scrolled view. */
	#fillThumbs() {
		const sheet = this.#layoutNow();
		const view = {
			top: sheet.body.y + this.#scroll.offsetPx,
			height: sheet.body.height
		};
		const faces = cardFaces(this);
		for (const slot of this.#thumbs) {
			if (slot.done) continue;
			if (rectsNearViewport([slot.rect], view, LOAD_MARGIN).length === 0) continue;
			const key = faces.request(artThumbSpec(slot.rect, slot.url, .12, "contain"));
			if (!key) continue;
			const image = this.add.image(slot.rect.x, slot.rect.y, key).setOrigin(0, 0);
			image.setDisplaySize(slot.rect.width, slot.rect.height);
			faces.hold(key, image);
			this.#region?.content.add(image);
			slot.done = true;
		}
	}
	/** The sets this sheet shows: its sections, or the one set with no heading. */
	#sections() {
		const ctx = {
			cards: currentCardsById(),
			encounterSets: currentEncounterSets()
		};
		const { sections, setId } = this.#data;
		if (!sections || sections.length === 0) return [{
			section: null,
			sheet: setSheetFor(ctx, setId)
		}];
		return sections.map((section) => ({
			section,
			sheet: setSheetFor(ctx, section.setId)
		}));
	}
	#layoutNow() {
		const groups = this.#sections();
		const { width, height } = this.scale.gameSize;
		return sectionedSheetLayout({
			width,
			height
		}, groups.map((g) => g.sheet.cards.length), this.#cardScale(), {
			headed: groups.some((g) => g.section !== null),
			extraHeader: this.#extraHeader,
			footer: Boolean(this.#data.action)
		});
	}
	#draw() {
		this.#clear();
		resetHoverCards(this);
		this.#hoverFaces = [];
		destroyChildren(this);
		const { setId, action } = this.#data;
		const groups = this.#sections();
		const sheet = groups[0].sheet;
		const { width, height } = this.scale.gameSize;
		const subtitleText = this.#data.subtitle ?? setCardsSubtitle(sheet.totalCards, sheet.cards.length);
		this.#extraHeader = 0;
		const probe = this.#text(0, 0, subtitleText, typeRole.body, this.#layoutNow().close.x - this.#layoutNow().header.x - 32);
		this.#extraHeader = Math.max(0, Math.ceil(probe.height) - 18);
		probe.destroy();
		const L = this.#layoutNow();
		const shield = addPressShield(this, {
			x: 0,
			y: 0,
			width,
			height
		});
		onTap(shield, () => this.#close(), "set-cards:scrim");
		this.add.rectangle(0, 0, width, height, surface.ink.hex, .62).setOrigin(0, 0);
		const ground = this.add.graphics();
		ground.fillStyle(surface.card.hex, 1).fillRect(L.panel.x, L.panel.y, L.panel.width, L.panel.height);
		ground.lineStyle(3, surface.ink.hex, 1).strokeRect(L.panel.x, L.panel.y, L.panel.width, L.panel.height);
		this.add.zone(L.panel.x, L.panel.y, L.panel.width, L.panel.height).setOrigin(0, 0).setInteractive();
		const textWidth = L.close.x - L.header.x - 32;
		const title = this.#text(L.header.x + 16, L.header.y + 8, this.#data.title ?? sheet.name, typeRole.barTitle);
		fitText(title, textWidth, 22);
		this.#text(L.header.x + 16, L.header.y + 36, subtitleText, typeRole.body, textWidth, void 0, .7);
		const close = () => this.#close();
		this.#buttons.push(new McButton(this, {
			kind: "secondary",
			label: "Close",
			type: typeRole.rowTitle,
			rect: L.close,
			onClick: close
		}));
		this.#stops.set("set-cards:close", {
			rect: L.close,
			activate: close
		});
		const region = new McScrollRegion(this, {
			rect: L.body,
			heights: [L.contentHeight],
			scroll: this.#scroll,
			clipInteractive: true,
			onScroll: () => this.#fillThumbs()
		});
		this.#region = region;
		const order = [];
		groups.forEach(({ section }, s) => {
			if (!section) return;
			const at = L.headings[s];
			const heading = this.#text(at.x, at.y + 2, section.heading, typeRole.rowTitle);
			if (section.chosen) heading.setColor(cssOf(accent.heroRed.hex));
			fitText(heading, at.width, typeRole.rowTitle.size);
			const note = this.#text(at.x, at.y + 22, section.note, typeRole.label, at.width, 1, .7);
			region.content.add([heading, note]);
		});
		groups.flatMap((g) => g.sheet.cards).forEach((card, i) => {
			const cell = L.cells[i];
			const image = {
				x: cell.x,
				y: cell.y,
				width: cell.width,
				height: L.imageHeight
			};
			this.#hoverFaces.push({
				face: card.face,
				rect: image
			});
			const frame = this.add.graphics();
			frame.fillStyle(surface.parchment.hex, 1).fillRect(image.x, image.y, image.width, image.height);
			frame.lineStyle(1.5, surface.ink.hex, .5).strokeRect(image.x + .75, image.y + .75, image.width - 1.5, image.height - 1.5);
			region.content.add(frame);
			const url = this.#urlOf(card.face);
			if (url === null) {
				const missing = this.#text(image.x + 4, image.y + image.height / 2, card.face.name, typeRole.label, image.width - 8, 3, .7);
				missing.setOrigin(0, .5);
				region.content.add(missing);
			} else this.#thumbs.push({
				rect: {
					x: image.x,
					y: image.y,
					width: Math.round(image.width),
					height: Math.round(image.height)
				},
				url,
				done: false
			});
			const name = this.#text(cell.x, cell.y + L.imageHeight + 4, card.face.name, typeRole.label, cell.width, 2);
			name.setLineSpacing(0);
			const caption = this.#text(cell.x, cell.y + L.imageHeight + 32, setCardCaption(card.copies, card.typeWord), typeRole.label, cell.width, 1, .7);
			region.content.add([name, caption]);
			const read = () => this.#inspect(card.face);
			const zone = this.add.zone(cell.x, cell.y, cell.width, cell.height).setOrigin(0, 0).setInteractive({ useHandCursor: true });
			onTap(zone, read, `set-cards:read:${i}`);
			region.content.add(zone);
			const key = `set-cards:card:${i}`;
			order.push(key);
			this.#stops.set(key, {
				rect: () => ({
					...cell,
					y: cell.y - this.#scroll.offsetPx
				}),
				activate: read,
				inspect: read,
				ensureVisible: () => {
					const top = cell.y - this.#scroll.offsetPx;
					const bottom = top + cell.height;
					if (top < L.body.y) region.scrollByPx(top - L.body.y);
					else if (bottom > L.body.y + L.body.height) region.scrollByPx(bottom - (L.body.y + L.body.height));
				}
			});
		});
		region.refresh();
		region.syncInteractivity();
		if (action) {
			this.add.graphics().lineStyle(2, surface.ink.hex, 1).lineBetween(L.footer.x, L.footer.y, L.footer.x + L.footer.width, L.footer.y);
			const run = () => {
				if (!action.enabled) return;
				this.game.events.emit(SET_CARDS_ACTION_EVENT, setId);
				this.#close();
			};
			this.#buttons.push(new McButton(this, {
				kind: "primary",
				label: action.label,
				type: typeRole.barTitle,
				rect: L.action,
				onClick: run,
				enabled: action.enabled
			}));
			this.#stops.set("set-cards:action", {
				rect: L.action,
				activate: run
			});
			order.push("set-cards:action");
		}
		order.push("set-cards:close");
		this.#route?.set(order, this.#stops);
		this.#fillThumbs();
		this.#hover?.onDraw();
	}
};
export { SetCardsOverlay as n, SET_CARDS_ACTION_EVENT as t };
