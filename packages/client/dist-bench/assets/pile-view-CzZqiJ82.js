import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import "./src-Bd5ah3Vu.js";
import { o as artFor } from "./art-source-BkYxbMUr.js";
import { U as cardOf } from "./setup-DwgtlrGq.js";
import { n as drawArt, t as cardArt } from "./card-art-Bs8oR0pl.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { L as cardSizeFactor } from "./input-shortcuts-BDd0Axu9.js";
import { S as typeRole, b as surface, f as ink } from "./tokens-73oS1jOt.js";
import { t as GlyphHints } from "./glyph-hints-EN0xHyr5.js";
import { l as resetHoverCards, o as isMousePointer, t as HoverPreview } from "./card-hover-preview-CFsrLbyE.js";
import { t as destroyChildren } from "./destroy-children-BzZ_i2fM.js";
import { O as bindHoldTarget, n as McButton, p as fitText, q as villainHoverArea, y as paintPanel } from "./widgets-BW_6LTr4.js";
import { t as addPressShield } from "./press-shield-mFTWGQ8Y.js";
import { n as onTap } from "./tap-Dadqy6dX.js";
import { l as textStyle } from "./theme-Cwdm7LOU.js";
import { t as OverlayMotion } from "./transitions-BhnwY3dE.js";
import { n as ListScroll, t as McVirtualList } from "./virtual-list-dESazUIb.js";
import { x as faceOf } from "./board-model-BGIy28j4.js";
import { d as formFactorFor } from "./layout-DGbpO-ga.js";
import { n as pileTitle, r as pileViewLayout, t as pileCell } from "./pile-view-layout-BKAuvKUJ.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES, t as CHROME_SCENES } from "./keys-cAzz-xfx.js";
// src/scenes/pile-view.ts
/**
* A pile fanned out: every card in your discard pile (or the encounter discard) at once, most recent first, so a
* player can see what has gone down without stepping through Inspect one card at a time. Opened from a tap on the
* pile on the Board (`scenes/board/piles.ts`, `zones.ts`); a hold or right-click on the pile still opens Inspect.
*
* Read only: it sends no command. The card scans scroll when the pile is taller than the screen
* (`view/pile-view-layout.ts` holds the geometry, which is the card pool's grid, so the Card size setting applies).
* A tap on a card opens Inspect on it with the whole pile as its siblings, so the arrows step through the rest.
* Escape, B and Close all close it.
*/
var PileViewOverlay = class extends __webpack_exports__default.Scene {
	#data = {
		name: "Discard pile",
		ids: []
	};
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
	/** The legend follows the ring as the list scrolls (right stick, LB / RB, drag). */
	update() {
		if (this.#focusKey === null) return;
		const stop = this.#stops.get(this.#focusKey);
		if (!stop) return;
		const rect = typeof stop.rect === "function" ? stop.rect() : stop.rect;
		const last = this.#legendRect;
		if (!last || last.x !== rect.x || last.y !== rect.y) this.#legend();
	}
	constructor() {
		super(SCENES.pileView);
	}
	create(data) {
		this.#data = data;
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
		this.#hints = new GlyphHints(this, () => this.#obstacles());
		this.#route = new FocusRoute(this, {
			blocked: () => this.scene.isActive(SCENES.inspect),
			onCancel: () => this.#close(),
			reachAcross: true,
			onPage: (direction) => this.#list?.scrollByPage(direction),
			onHomeEnd: (edge) => edge === "home" ? this.#list?.scrollToStart() : this.#list?.scrollToEnd(),
			onScroll: (_dx, dy) => this.#list?.scrollByPx(dy),
			onFocusChange: (key) => {
				this.#focusKey = key;
				this.#legend();
			}
		});
		this.#artOff = cardArt(this).onArrived(() => this.#draw());
		resetHoverCards(this);
		this.#hover = new HoverPreview(this, {
			cards: () => this.#visibleCards(),
			area: (pointer) => {
				const { width, height } = this.scale.gameSize;
				const overlays = Object.values(SCENES).filter((key) => key !== SCENES.board && key !== SCENES.replayTransport && key !== SCENES.music && !CHROME_SCENES.has(key) && key !== SCENES.pileView && key !== SCENES.choice && key !== SCENES.villainPhase && this.scene.isActive(key));
				return villainHoverArea({
					formFactor: formFactorFor(width, height),
					mouse: isMousePointer(pointer),
					scale: appSession().settings.cardHoverScale,
					overlays,
					viewport: {
						x: 0,
						y: 0,
						width,
						height
					}
				});
			}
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
	/** What a hanging glyph must not cover: the panel's cards in view. */
	#obstacles() {
		return [...this.#visibleCards().values()];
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
	/** The cards on screen right now, scroll applied; one scrolled out of the list's window has no hover. */
	#visibleCards() {
		const shown = /* @__PURE__ */ new Map();
		const list = this.#list;
		const layout = this.#layout;
		if (!list || !layout) return shown;
		const view = layout.list;
		this.#data.ids.forEach((id, index) => {
			const row = Math.floor(index / layout.geometry.columns);
			const rect = pileCell(layout.geometry, list.rectFor(row), index % layout.geometry.columns).art;
			if (rect.y + rect.height > view.y && rect.y < view.y + view.height) shown.set(id, rect);
		});
		return shown;
	}
	#inspect(id) {
		this.scene.launch(SCENES.inspect, {
			instanceId: id,
			siblings: this.#data.ids
		});
		this.scene.bringToTop(SCENES.inspect);
	}
	#draw() {
		this.#list?.destroy();
		this.#list = null;
		for (const button of this.#buttons) button.destroy();
		this.#buttons = [];
		destroyChildren(this);
		this.#hints.reset();
		const { width, height } = this.scale.gameSize;
		const { ids, name } = this.#data;
		const layout = pileViewLayout(width, height, ids.length, cardSizeFactor(appSession().settings.cardSize));
		this.#layout = layout;
		const { panel, bar, close, title, list: listRect, geometry } = layout;
		const shield = addPressShield(this, {
			x: 0,
			y: 0,
			width,
			height
		});
		onTap(shield, () => this.#close());
		const scrim = this.add.graphics();
		scrim.fillStyle(surface.void.hex, .82).fillRect(0, 0, width, height);
		const ground = this.add.graphics();
		ground.fillStyle(surface.paper.hex, 1).fillRect(panel.x, panel.y, panel.width, panel.height);
		ground.fillStyle(surface.ink.hex, 1).fillRect(bar.x, bar.y, bar.width, bar.height);
		ground.lineStyle(4, surface.ink.hex, 1).strokeRect(panel.x, panel.y, panel.width, panel.height);
		this.add.zone(panel.x, panel.y, panel.width, panel.height).setOrigin(0, 0).setInteractive();
		const heading = this.add.text(title.x, title.y + title.height / 2, pileTitle(name, ids.length), textStyle(typeRole.barTitle, surface.paper.hex)).setOrigin(0, .5).setLetterSpacing(2);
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
		const list = new McVirtualList(this, {
			rect: listRect,
			rowHeight: geometry.cellHeight,
			count: geometry.rows,
			renderRow: (rowIndex, rowRect) => this.#renderRow(rowRect, rowIndex, layout),
			scroll: this.#scroll,
			background: false
		});
		this.#list = list;
		ids.forEach((id, index) => {
			const row = Math.floor(index / geometry.columns);
			const column = index % geometry.columns;
			const key = `card:${index}`;
			stops.set(key, {
				rect: () => pileCell(geometry, list.rectFor(row), column).art,
				activate: () => this.#inspect(id),
				inspect: () => this.#inspect(id),
				ensureVisible: () => list.scrollIntoView(row)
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
		window.__mcPileViewDebug = {
			panel: () => panel,
			close: () => close,
			list: () => listRect,
			count: () => ids.length,
			cards: () => [...this.#visibleCards()].map(([id, rect]) => ({
				id,
				rect
			})),
			scrollY: () => this.#scroll.offsetPx
		};
	}
	#renderRow(rowRect, rowIndex, layout) {
		const objects = [];
		const game = appSession().store.state.game;
		const { geometry } = layout;
		const first = rowIndex * geometry.columns;
		const inRow = Math.min(geometry.columns, this.#data.ids.length - first);
		for (let column = 0; column < inRow; column++) {
			const id = this.#data.ids[first + column];
			const { art, caption } = pileCell(geometry, rowRect, column);
			const record = game ? cardOf(game, id) : null;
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
			const shown = record && game ? drawArt(this, cardArt(this).request(this, artFor(record, faceOf(game, id))), art) : null;
			if (shown) objects.push(shown);
			const name = this.add.text(caption.x + caption.width / 2, caption.y + 4, record?.name ?? "", {
				...textStyle(typeRole.label, surface.ink.hex, ink.body),
				align: "center"
			}).setOrigin(.5, 0).setWordWrapWidth(caption.width - 8, true);
			objects.push(name);
			const zone = this.add.zone(art.x, art.y, art.width, art.height).setOrigin(0, 0).setInteractive({ useHandCursor: true });
			bindHoldTarget(this, zone, {
				key: `pile:${id}`,
				onTap: () => this.#inspect(id),
				onInspect: () => this.#inspect(id)
			});
			objects.push(zone);
		}
		return { objects };
	}
};
export { PileViewOverlay };
