import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { n as drawArt, t as cardArt } from "./card-art-Bs8oR0pl.js";
import { r as POOL_DEPS } from "./pool-H7vPnMc2.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { L as cardSizeFactor } from "./input-shortcuts-BDd0Axu9.js";
import { S as typeRole, b as surface, f as ink } from "./tokens-73oS1jOt.js";
import { l as resetHoverCards, t as HoverPreview, u as screenHoverArea } from "./card-hover-preview-CFsrLbyE.js";
import { t as destroyChildren } from "./destroy-children-BzZ_i2fM.js";
import { t as GlyphHints } from "./glyph-hints-EN0xHyr5.js";
import { I as clipHoverRect, O as bindHoldTarget, U as hoverSlotOf, n as McButton, p as fitText, y as paintPanel } from "./widgets-BW_6LTr4.js";
import { t as addPressShield } from "./press-shield-mFTWGQ8Y.js";
import { n as onTap } from "./tap-Dadqy6dX.js";
import { l as textStyle } from "./theme-Cwdm7LOU.js";
import { t as OverlayMotion } from "./transitions-BhnwY3dE.js";
import { n as ListScroll, t as McVirtualList } from "./virtual-list-dESazUIb.js";
import { t as blindRevealOf } from "./civil-war-blind-Bu3a_911.js";
import { n as pileTitle, r as pileViewLayout, t as pileCell } from "./pile-view-layout-BKAuvKUJ.js";
import { i as deckLeftViewOf, n as deckLeftCellsOf, r as deckLeftTabsOf, t as DECK_LEFT_TAB_LABELS } from "./deck-left-model-qR73jaCh.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
var GAP = 8;
function deckLeftLayout(width, height, rows, tabCount, summaryHeight, cardScale = 1) {
	const base = pileViewLayout(width, height, rows, cardScale);
	const { x, width: fullWidth } = base.list;
	let y = base.list.y;
	const tabs = [];
	if (tabCount > 1) {
		const tabWidth = Math.floor((fullWidth - GAP * (tabCount - 1)) / tabCount);
		for (let i = 0; i < tabCount; i++) tabs.push({
			x: x + i * (tabWidth + GAP),
			y,
			width: tabWidth,
			height: 44
		});
		y += 52;
	}
	const summary = {
		x,
		y,
		width: fullWidth,
		height: summaryHeight
	};
	if (summaryHeight > 0) y += summaryHeight + GAP;
	const bottom = base.panel.y + base.panel.height - 12;
	return {
		...base,
		tabs,
		summary,
		list: {
			x,
			y,
			width: fullWidth,
			height: Math.max(0, bottom - y)
		}
	};
}
// src/scenes/deck-left.ts
/**
* "Cards left": the cards still unseen in your deck or the encounter deck, with a count for each and never in order
* (`view/deck-left-model.ts`). Opened from a tap on either deck on the Board (`scenes/board/piles.ts`, `zones.ts`) or
* R3 / the deck key; a hold on the encounter deck still opens Inspect. Each setting hides what it feeds.
*
* Read only: it sends no command. A deck card is facedown to the table's own hover and Inspect, so both go by printed
* card here, the way a modular set's sheet does. Escape, B and Close all close it.
*/
var DeckLeftOverlay = class extends __webpack_exports__default.Scene {
	#data;
	#tab = "hero";
	#view = null;
	/** The grid's cells for the columns showing (`deckLeftCellsOf`); a blank is null. */
	#cells = [];
	#buttons = [];
	#list = null;
	#route = null;
	#scroll = new ListScroll();
	#motion = new OverlayMotion();
	#hover = null;
	#artOff = null;
	#layout = null;
	#hints;
	#stops = /* @__PURE__ */ new Map();
	#focusKey = null;
	#legendRect = null;
	constructor() {
		super(SCENES.deckLeft);
	}
	/** The legend follows the ring as the list scrolls (right stick, LB / RB, drag). */
	update() {
		if (this.#focusKey === null) return;
		const stop = this.#stops.get(this.#focusKey);
		if (!stop) return;
		const rect = typeof stop.rect === "function" ? stop.rect() : stop.rect;
		const last = this.#legendRect;
		if (!last || last.x !== rect.x || last.y !== rect.y) this.#legend();
	}
	create(data) {
		this.#data = data;
		this.#tab = data.tab;
		this.#view = null;
		this.#scroll = new ListScroll();
		this.#motion = new OverlayMotion();
		const from = this.scene.get(data.from ?? SCENES.board);
		if (from) {
			from.input.enabled = false;
			if (from.input.keyboard) from.input.keyboard.enabled = false;
		}
		const onResize = () => this.#draw();
		this.scale.on("resize", onResize, this);
		this.#focusKey = null;
		this.#hints = new GlyphHints(this, () => [...this.#visibleCards().values()]);
		this.#route = new FocusRoute(this, {
			blocked: () => this.scene.isActive(SCENES.inspect),
			onCancel: () => this.#close(),
			reachAcross: true,
			onPage: (direction) => this.#list?.scrollByPage(direction),
			onHomeEnd: (edge) => edge === "home" ? this.#list?.scrollToStart() : this.#list?.scrollToEnd(),
			onScroll: (_dx, dy) => this.#list?.scrollByPx(dy),
			onExpand: () => this.#stepTab(),
			onFocusChange: (key) => {
				this.#focusKey = key;
				this.#legend();
			}
		});
		this.#artOff = cardArt(this).onArrived(() => this.#draw());
		resetHoverCards(this);
		this.#hover = new HoverPreview(this, {
			cardIds: () => this.#visibleCards(),
			area: (pointer) => screenHoverArea(this, pointer, { beneath: [SCENES.villainPhase, SCENES.choice] })
		});
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.scale.off("resize", onResize, this);
			this.#artOff?.();
			this.#artOff = null;
			this.#hints.dispose();
			this.#hover?.destroy();
			this.#hover = null;
			this.#list?.destroy();
			this.#list = null;
			for (const button of this.#buttons) button.destroy();
			this.#buttons = [];
			if (from) {
				from.input.enabled = true;
				if (from.input.keyboard) from.input.keyboard.enabled = true;
			}
		});
		this.#draw();
	}
	#close() {
		this.#motion.exit(this, () => this.scene.stop());
	}
	#tabs() {
		return deckLeftTabsOf(appSession().settings);
	}
	/** A teammate's deck, while the table is peeking at their seat, is not "Your deck". */
	#tabLabel(tab) {
		return tab === "hero" && appSession().store.state.perspectiveId !== this.#data.perspectiveId ? "Teammate's deck" : DECK_LEFT_TAB_LABELS[tab];
	}
	#show(tab) {
		if (tab === this.#tab) return;
		this.#tab = tab;
		this.#scroll = new ListScroll();
		this.#draw();
	}
	/** R3 / the expand key: the other deck. */
	#stepTab() {
		const tabs = this.#tabs();
		if (tabs.length < 2) return;
		this.#show(tabs[(tabs.indexOf(this.#tab) + 1) % tabs.length]);
	}
	#cell(index, list, layout) {
		const { columns } = layout.geometry;
		return pileCell(layout.geometry, list.rectFor(Math.floor(index / columns)), index % columns).art;
	}
	/** The printed cards on screen now, scroll applied and clipped to the list's window; a hidden card has no hover. */
	#visibleCards() {
		const found = /* @__PURE__ */ new Map();
		const list = this.#list;
		const layout = this.#layout;
		if (!list || !layout) return found;
		this.#cells.forEach((row, index) => {
			if (!row?.face) return;
			const shown = clipHoverRect(this.#cell(index, list, layout), layout.list);
			if (shown) found.set(hoverSlotOf(row.face.cardId, `left${index}`), {
				...shown,
				cardId: row.face.cardId,
				face: row.face.face,
				through: true
			});
		});
		return found;
	}
	/** The Select / Inspect / Back strip over the card in focus (pad and keyboard only); gone with focus off a card. */
	#legend() {
		const stop = this.#focusKey?.startsWith("card:") ? this.#stops.get(this.#focusKey) : void 0;
		const { width, height } = this.scale.gameSize;
		const rect = stop ? typeof stop.rect === "function" ? stop.rect() : stop.rect : null;
		const view = this.#layout?.list;
		const shown = rect && view && rect.y + rect.height > view.y && rect.y < view.y + view.height ? rect : null;
		this.#legendRect = rect;
		this.#hints.legend(shown, {
			x: 0,
			y: 0,
			width,
			height
		}, "back", "Inspect");
	}
	#inspect(row) {
		if (!row.face) return;
		this.scene.launch(SCENES.inspect, { card: {
			cardId: row.face.cardId,
			face: row.face.face
		} });
		this.scene.bringToTop(SCENES.inspect);
	}
	#viewNow() {
		const { store, settings } = appSession();
		const { game, config } = store.state;
		if (!game) return null;
		return deckLeftViewOf(game, POOL_DEPS, this.#tab, this.#data.perspectiveId, {
			list: this.#tab === "hero" ? settings.deckCountsHero : settings.deckCountsEncounter,
			boost: settings.deckBoostAverage
		}, blindRevealOf(config, game));
	}
	#draw() {
		this.#list?.destroy();
		this.#list = null;
		for (const button of this.#buttons) button.destroy();
		this.#buttons = [];
		destroyChildren(this);
		this.#hints.reset();
		const view = this.#view?.tab === this.#tab ? this.#view : this.#viewNow();
		this.#view = view;
		const { width, height } = this.scale.gameSize;
		const tabs = this.#tabs();
		const scale = cardSizeFactor(appSession().settings.cardSize);
		const summaryText = (view?.summary ?? []).join("\n");
		const sizing = deckLeftLayout(width, height, 0, tabs.length, 0, scale);
		const rows = deckLeftCellsOf(view, sizing.geometry.columns);
		this.#cells = rows;
		const summaryWidth = sizing.summary.width;
		const summaryStyle = {
			...textStyle(typeRole.body, surface.ink.hex, ink.body),
			wordWrap: {
				width: summaryWidth,
				useAdvancedWrap: true
			}
		};
		const probe = this.add.text(0, 0, summaryText, summaryStyle);
		const summaryHeight = summaryText === "" ? 0 : Math.ceil(probe.height);
		probe.destroy();
		const layout = deckLeftLayout(width, height, rows.length, tabs.length, summaryHeight, scale);
		this.#layout = layout;
		const { panel, bar, close, title, list: listRect, geometry, summary } = layout;
		const shield = addPressShield(this, {
			x: 0,
			y: 0,
			width,
			height
		});
		onTap(shield, () => this.#close(), "deck-left:scrim");
		const scrim = this.add.graphics();
		scrim.fillStyle(surface.void.hex, .82).fillRect(0, 0, width, height);
		const ground = this.add.graphics();
		ground.fillStyle(surface.paper.hex, 1).fillRect(panel.x, panel.y, panel.width, panel.height);
		ground.fillStyle(surface.ink.hex, 1).fillRect(bar.x, bar.y, bar.width, bar.height);
		ground.lineStyle(4, surface.ink.hex, 1).strokeRect(panel.x, panel.y, panel.width, panel.height);
		this.add.zone(panel.x, panel.y, panel.width, panel.height).setOrigin(0, 0).setInteractive();
		const heading = this.add.text(title.x, title.y + title.height / 2, pileTitle(this.#tabLabel(this.#tab), view?.inDeck ?? 0), textStyle(typeRole.barTitle, surface.paper.hex)).setOrigin(0, .5).setLetterSpacing(2);
		fitText(heading, title.width, 12);
		const stops = /* @__PURE__ */ new Map();
		const order = [];
		this.#buttons.push(new McButton(this, {
			kind: "secondary",
			label: "Close",
			type: {
				...typeRole.label,
				size: 13
			},
			rect: close,
			onClick: () => this.#close()
		}));
		this.#hints.button(this.#buttons.at(-1), ["cancel"], "paper");
		stops.set("close", {
			rect: close,
			activate: () => this.#close()
		});
		order.push("close");
		layout.tabs.forEach((rect, index) => {
			const tab = tabs[index];
			const open = () => this.#show(tab);
			const button = new McButton(this, {
				kind: tab === this.#tab ? "primary" : "secondary",
				label: this.#tabLabel(tab),
				type: {
					...typeRole.label,
					size: 13
				},
				rect,
				onClick: open
			});
			this.#buttons.push(button);
			if (tab !== this.#tab) this.#hints.button(button, ["expand"], "paper");
			stops.set(`tab:${tab}`, {
				rect,
				activate: open
			});
			order.push(`tab:${tab}`);
		});
		if (summaryText !== "") this.add.text(summary.x, summary.y, summaryText, summaryStyle);
		if (view && rows.length === 0 && view.boost === null) {
			const empty = textStyle(typeRole.body, surface.ink.hex, ink.body);
			this.add.text(listRect.x, listRect.y, "No cards left in this deck.", empty);
		}
		const list = new McVirtualList(this, {
			rect: listRect,
			rowHeight: geometry.cellHeight,
			count: geometry.rows,
			renderRow: (rowIndex, rowRect) => this.#renderRow(rowRect, rowIndex, layout),
			scroll: this.#scroll,
			background: false
		});
		this.#list = list;
		rows.forEach((row, index) => {
			if (!row?.face) return;
			const rowIndex = Math.floor(index / geometry.columns);
			const key = `card:${index}`;
			stops.set(key, {
				rect: () => this.#cell(index, list, layout),
				activate: () => this.#inspect(row),
				inspect: () => this.#inspect(row),
				ensureVisible: () => list.scrollIntoView(rowIndex)
			});
			order.push(key);
		});
		this.#stops = stops;
		this.#route?.set(order, stops);
		this.#legend();
		this.#hover?.onDraw();
		this.#motion.enter(this, {
			scrim: [scrim],
			panels: [ground, heading]
		});
		window.__mcDeckLeftDebug = {
			tab: () => this.#tab,
			close: () => close,
			tabRects: () => layout.tabs,
			list: () => listRect,
			summary: () => this.#view?.summary ?? [],
			rows: () => this.#view?.rows.map((row) => ({
				name: row.name,
				count: row.count
			})) ?? [],
			stages: () => this.#view?.stages.map((row) => ({
				name: row.name,
				inPlay: row.inPlay
			})) ?? [],
			cards: () => [...this.#visibleCards().values()],
			hoverShown: () => this.#hover?.shownKey ?? null
		};
	}
	#renderRow(rowRect, rowIndex, layout) {
		const objects = [];
		const rows = this.#cells;
		const { geometry } = layout;
		const first = rowIndex * geometry.columns;
		const inRow = Math.min(geometry.columns, rows.length - first);
		for (let column = 0; column < inRow; column++) {
			const row = rows[first + column];
			if (!row) continue;
			const { art, caption } = pileCell(geometry, rowRect, column);
			const g = this.add.graphics();
			const frame = {
				x: art.x - 2,
				y: art.y - 2,
				width: art.width + 4,
				height: art.height + caption.height
			};
			paintPanel(g, frame, "card", "rest");
			g.fillStyle(surface.parchment.hex, 1).fillRect(art.x, art.y, art.width, art.height);
			objects.push(g);
			const shown = drawArt(this, cardArt(this).request(this, row.art), art);
			if (shown) objects.push(shown);
			const chipText = row.inPlay === void 0 ? `×${row.count}` : row.inPlay ? "In play" : null;
			if (chipText !== null) {
				const count = this.add.text(0, 0, chipText, textStyle(typeRole.stat, surface.paper.hex)).setOrigin(1);
				const chipWidth = Math.ceil(count.width) + 12;
				const chipHeight = Math.ceil(count.height) + 4;
				const chip = this.add.graphics();
				chip.fillStyle(surface.ink.hex, .88).fillRect(art.x + art.width - chipWidth, art.y + art.height - chipHeight, chipWidth, chipHeight);
				count.setPosition(art.x + art.width - 6, art.y + art.height - 2);
				count.setDepth(1);
				objects.push(chip, count);
			}
			const name = this.add.text(caption.x + caption.width / 2, caption.y + 4, row.name, {
				...textStyle(typeRole.label, surface.ink.hex, ink.body),
				align: "center"
			}).setOrigin(.5, 0).setWordWrapWidth(caption.width - 8, true);
			objects.push(name);
			const zone = this.add.zone(art.x, art.y, art.width, art.height).setOrigin(0, 0);
			zone.setInteractive({
				hitArea: new __webpack_exports__default.Geom.Rectangle(0, 0, art.width, art.height),
				hitAreaCallback: (area, x, y) => {
					if (!__webpack_exports__default.Geom.Rectangle.Contains(area, x, y)) return false;
					const worldY = zone.getWorldTransformMatrix().ty + y;
					return worldY >= layout.list.y && worldY <= layout.list.y + layout.list.height;
				},
				useHandCursor: row.face !== null
			});
			bindHoldTarget(this, zone, {
				key: `deck-left:${row.key}`,
				onTap: () => this.#inspect(row),
				onInspect: () => this.#inspect(row)
			});
			objects.push(zone);
		}
		return { objects };
	}
};
export { DeckLeftOverlay };
