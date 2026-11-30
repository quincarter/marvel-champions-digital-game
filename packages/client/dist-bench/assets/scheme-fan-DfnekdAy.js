import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { n as drawArt, t as cardArt } from "./card-art-Bs8oR0pl.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { q as schemeFanBackgroundAlpha } from "./input-shortcuts-BDd0Axu9.js";
import { S as typeRole, b as surface, f as ink } from "./tokens-73oS1jOt.js";
import { t as GlyphHints } from "./glyph-hints-EN0xHyr5.js";
import { l as resetHoverCards, o as isMousePointer, t as HoverPreview } from "./card-hover-preview-CFsrLbyE.js";
import { t as destroyChildren } from "./destroy-children-BzZ_i2fM.js";
import { O as bindHoldTarget, _ as label, b as paintThreatMeter, n as McButton, p as fitText, q as villainHoverArea, y as paintPanel } from "./widgets-BW_6LTr4.js";
import { t as addPressShield } from "./press-shield-mFTWGQ8Y.js";
import { n as VariableListScroll, t as McScrollRegion } from "./scroll-region-CnEyiPF4.js";
import { n as onTap } from "./tap-Dadqy6dX.js";
import { l as textStyle } from "./theme-Cwdm7LOU.js";
import { t as OverlayMotion } from "./transitions-BhnwY3dE.js";
import { d as formFactorFor } from "./layout-DGbpO-ga.js";
import { t as SCHEME_CARD_ASPECT } from "./scheme-list-layout-TN910Wzc.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
var FAN_GAP = 18;
/** No fanned card is wider than this, about the hover popover's size; nor narrower than this before it wraps to rows. */
var FAN_CARD_MAX = 520;
var FAN_CARD_MIN = 280;
var FAN_ARC_LIFT = 16;
function schemeFanLayout(width, height, count) {
	const inset = width < 600 ? 6 : 16;
	const panel = {
		x: inset,
		y: inset,
		width: width - inset * 2,
		height: height - inset * 2
	};
	const bar = {
		x: panel.x,
		y: panel.y,
		width: panel.width,
		height: 48
	};
	const closeWidth = width < 600 ? 88 : 104;
	const close = {
		x: panel.x + panel.width - 16 - closeWidth,
		y: panel.y + 2,
		width: closeWidth,
		height: 44
	};
	const title = {
		x: panel.x + 16,
		y: panel.y,
		width: Math.max(40, close.x - (panel.x + 16) - 8),
		height: 48
	};
	const list = {
		x: panel.x + 16,
		y: panel.y + 48 + 16,
		width: panel.width - 32,
		height: panel.height - 48 - 32
	};
	const n = Math.max(1, count);
	const fits = (columns) => (list.width - FAN_GAP * (columns - 1)) / columns;
	let columns = 1;
	while (columns < n && fits(columns + 1) >= FAN_CARD_MIN) columns++;
	const tallest = (list.height - 44 - FAN_ARC_LIFT) / SCHEME_CARD_ASPECT;
	const cardWidth = Math.floor(Math.max(120, Math.min(FAN_CARD_MAX, fits(columns), tallest)));
	const cardHeight = Math.round(cardWidth * SCHEME_CARD_ASPECT);
	const rows = Math.ceil(n / columns);
	const fanned = rows === 1 && n > 1;
	const rowHeight = cardHeight + 44;
	const block = rowHeight + (fanned ? FAN_ARC_LIFT : 0);
	const top = rows === 1 ? list.y + Math.max(0, (list.height - block) / 2) + (fanned ? FAN_ARC_LIFT : 0) : list.y;
	const slots = [];
	for (let index = 0; index < count; index++) {
		const row = Math.floor(index / columns);
		const inRow = Math.min(columns, count - row * columns);
		const column = index % columns;
		const rowWidth = inRow * cardWidth + (inRow - 1) * FAN_GAP;
		const x = Math.round(list.x + (list.width - rowWidth) / 2 + column * (cardWidth + FAN_GAP));
		const y = Math.round(top + row * (rowHeight + FAN_GAP));
		const t = fanned ? (column - (inRow - 1) / 2) / Math.max(1, (inRow - 1) / 2) : 0;
		slots.push({
			card: {
				x,
				y,
				width: cardWidth,
				height: cardHeight
			},
			caption: {
				x,
				y: y + cardHeight + 4,
				width: cardWidth,
				height: 36
			},
			angle: t * 6,
			lift: fanned ? Math.round(FAN_ARC_LIFT * (1 - t * t)) : 0
		});
	}
	const rowHeights = Array.from({ length: rows }, (_unused, row) => row === 0 ? top - list.y + rowHeight + (rows > 1 ? FAN_GAP : 0) : rowHeight + (row < rows - 1 ? FAN_GAP : 0));
	return {
		panel,
		bar,
		close,
		title,
		list,
		columns,
		rowHeights,
		fanned,
		slots
	};
}
/** The fan's title: how many schemes there are. */
function schemeFanTitle(count) {
	return `SCHEMES · ${count} IN PLAY`;
}
// src/scenes/scheme-fan.ts
/**
* The scheme fan (Stack schemes, Quin 2026-11-18): every scheme in play spread out from the table's scheme stack. On a
* desktop or a tablet held sideways two to four schemes fan out in one tilted row, like a hand of cards; otherwise they
* go in rows that scroll, one full-width card a row on a phone (`view/scheme-fan-layout.ts`). The cards fly out of the
* stack when it opens (reduced motion places them).
*
* Read only: it sends no command. A tap on a card brings that scheme to the front of the stack and closes the fan; a
* hold or right-click opens Inspect on it. Escape, B, Close and a tap off the panel close it. The pad and keyboard
* move over Close and the cards; A picks, Y / I inspects.
*/
/** Milliseconds a card takes to fly out of the stack, and how far apart the cards set off. */
var FLY_MS = 360;
var STAGGER_MS = 70;
var SchemeFanOverlay = class extends __webpack_exports__default.Scene {
	#data = {
		schemes: [],
		origin: null,
		onPick: () => {}
	};
	#buttons = [];
	#region = null;
	#scroll = new VariableListScroll();
	#route = null;
	#motion = new OverlayMotion();
	#hover = null;
	#artOff = null;
	#layout = null;
	#hints;
	/** The cards have flown out once: a redraw (art arriving, a resize) places them. */
	#flown = false;
	/** The fly-out tweens, stopped by a redraw that lands mid-flight (it rebuilds the cards they move). */
	#flights = [];
	constructor() {
		super(SCENES.schemeFan);
	}
	create(data) {
		this.#data = data;
		this.#scroll = new VariableListScroll();
		this.#motion = new OverlayMotion();
		this.#flown = false;
		const from = this.scene.get(data.from ?? SCENES.board);
		if (from) {
			from.input.enabled = false;
			if (from.input.keyboard) from.input.keyboard.enabled = false;
		}
		const onResize = () => this.#draw();
		this.scale.on("resize", onResize, this);
		this.#hints = new GlyphHints(this, () => [...this.#visibleCards().values()]);
		this.#route = new FocusRoute(this, {
			blocked: () => this.scene.isActive(SCENES.inspect),
			onCancel: () => this.#close(),
			reachAcross: true,
			onScroll: (_dx, dy) => this.#region?.scrollByPx(dy)
		});
		this.#artOff = cardArt(this).onArrived(() => this.#draw());
		const leave = () => {
			if (this.scene.isActive()) this.scene.stop();
		};
		const actions = ["mc-use-ability", "mc-play-card"];
		for (const action of actions) this.game.events.on(action, leave);
		const startGame = appSession().store.state.game;
		const unsubscribe = appSession().store.subscribe((state) => {
			if (state.game !== startGame) leave();
		});
		resetHoverCards(this);
		this.#hover = new HoverPreview(this, {
			cards: () => this.#visibleCards(),
			area: (pointer) => {
				const { width, height } = this.scale.gameSize;
				return villainHoverArea({
					formFactor: formFactorFor(width, height),
					mouse: isMousePointer(pointer),
					scale: appSession().settings.cardHoverScale,
					overlays: this.scene.isActive(SCENES.inspect) ? [SCENES.inspect] : [],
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
			for (const action of actions) this.game.events.off(action, leave);
			unsubscribe();
			this.#artOff = null;
			this.#hints.dispose();
			this.#hover?.destroy();
			this.#hover = null;
			this.#region?.destroy();
			this.#region = null;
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
	#pick(id) {
		this.#data.onPick(id);
		this.#close();
	}
	#inspect(id) {
		const siblings = this.#data.schemes.map((scheme) => scheme.instanceId);
		this.scene.launch(SCENES.inspect, {
			instanceId: id,
			siblings
		});
		this.scene.bringToTop(SCENES.inspect);
	}
	/** Each card's rect on screen right now, scroll applied; one scrolled out of the window has no hover. */
	#visibleCards() {
		const shown = /* @__PURE__ */ new Map();
		const layout = this.#layout;
		if (!layout) return shown;
		const offset = this.#scroll.offsetPx;
		const view = layout.list;
		this.#data.schemes.forEach((scheme, index) => {
			const card = layout.slots[index].card;
			const rect = {
				...card,
				y: card.y - offset
			};
			if (rect.y + rect.height > view.y && rect.y < view.y + view.height) shown.set(scheme.instanceId, rect);
		});
		return shown;
	}
	#draw() {
		for (const flight of this.#flights) flight.stop();
		this.#flights = [];
		this.#region?.destroy();
		this.#region = null;
		for (const button of this.#buttons) button.destroy();
		this.#buttons = [];
		destroyChildren(this);
		this.#hints.reset();
		const { width, height } = this.scale.gameSize;
		const { schemes } = this.#data;
		const layout = schemeFanLayout(width, height, schemes.length);
		this.#layout = layout;
		const { panel, bar, close, title, list } = layout;
		const shield = addPressShield(this, {
			x: 0,
			y: 0,
			width,
			height
		});
		onTap(shield, () => this.#close());
		const scrim = this.add.graphics();
		scrim.fillStyle(surface.void.hex, .82).fillRect(0, 0, width, height);
		const paper = schemeFanBackgroundAlpha(appSession().settings.schemeFanBackground);
		const ground = this.add.graphics();
		if (paper > 0) {
			ground.fillStyle(surface.paper.hex, paper).fillRect(panel.x, panel.y, panel.width, panel.height);
			ground.lineStyle(4, surface.ink.hex, paper).strokeRect(panel.x, panel.y, panel.width, panel.height);
		}
		ground.fillStyle(surface.ink.hex, 1).fillRect(bar.x, bar.y, bar.width, bar.height);
		if (paper > 0) this.add.zone(panel.x, panel.y, panel.width, panel.height).setOrigin(0, 0).setInteractive();
		const heading = this.add.text(title.x, title.y + title.height / 2, schemeFanTitle(schemes.length), textStyle(typeRole.barTitle, surface.paper.hex)).setOrigin(0, .5).setLetterSpacing(2);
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
		const region = new McScrollRegion(this, {
			rect: list,
			heights: layout.rowHeights,
			scroll: this.#scroll,
			clipInteractive: true,
			onScroll: () => this.#hover?.onDraw()
		});
		this.#region = region;
		const before = this.children.list.length;
		const cards = [];
		schemes.forEach((scheme, index) => {
			const slot = layout.slots[index];
			cards.push(this.#drawCard(scheme, slot.card, slot.angle, slot.lift));
			const meterRect = {
				x: slot.caption.x,
				y: slot.caption.y + 4,
				width: slot.caption.width,
				height: 20
			};
			const mg = this.add.graphics();
			const meterText = this.add.text(meterRect.x + meterRect.width / 2, meterRect.y + meterRect.height / 2 - 1, "", { ...textStyle(typeRole.statSmall, surface.ink.hex) }).setOrigin(.5).setFontSize(13);
			paintThreatMeter(mg, meterText, meterRect, scheme, scheme.threat, 1, null, void 0, appSession().settings.threatMeterStyle);
			const note = label(this, slot.caption.x, meterRect.y + meterRect.height + 3, scheme.subtitle, typeRole.label, paper >= .5 ? surface.ink.hex : surface.paper.hex, paper >= .5 ? ink.label : .9);
			fitText(note, slot.caption.width, typeRole.label.size);
			const zone = this.add.zone(slot.card.x, slot.card.y, slot.card.width, slot.card.height).setOrigin(0, 0).setInteractive({ useHandCursor: true });
			bindHoldTarget(this, zone, {
				key: `scheme-fan:${scheme.instanceId}`,
				onTap: () => this.#pick(scheme.instanceId),
				onInspect: () => this.#inspect(scheme.instanceId)
			});
			const key = `card:${index}`;
			const row = Math.floor(index / layout.columns);
			stops.set(key, {
				rect: () => ({
					...slot.card,
					y: slot.card.y - this.#scroll.offsetPx
				}),
				view: list,
				activate: () => this.#pick(scheme.instanceId),
				inspect: () => this.#inspect(scheme.instanceId),
				ensureVisible: () => region.scrollIntoView(row)
			});
			order.push(key);
		});
		region.content.add(this.children.list.slice(before));
		region.syncInteractivity();
		this.#route?.set(order, stops);
		this.#hover?.onDraw();
		this.#motion.enter(this, {
			scrim: [scrim],
			panels: [ground, heading]
		});
		this.#flyOut(cards, layout);
		window.__mcSchemeFanDebug = {
			list: () => list,
			cards: () => schemes.map((scheme) => this.#visibleCards().get(scheme.instanceId) ?? null),
			scrollY: () => this.#scroll.offsetPx
		};
	}
	/** A card drawn turned by `angle` degrees and raised by `lift`, as a container centred on its upright rect. */
	#drawCard(scheme, rect, angle, lift) {
		const card = this.add.container(rect.x + rect.width / 2, rect.y + rect.height / 2 - lift);
		const local = {
			x: -rect.width / 2,
			y: -rect.height / 2,
			width: rect.width,
			height: rect.height
		};
		const frame = this.add.graphics();
		paintPanel(frame, {
			x: local.x - 4,
			y: local.y - 4,
			width: local.width + 8,
			height: local.height + 8
		}, "card", "rest");
		frame.fillStyle(surface.parchment.hex, 1).fillRect(local.x, local.y, local.width, local.height);
		card.add(frame);
		const art = drawArt(this, cardArt(this).request(this, scheme.art), local);
		if (art) card.add(art);
		else card.add(label(this, 0, 0, scheme.name, typeRole.rowTitle, surface.ink.hex, ink.body).setOrigin(.5));
		card.setAngle(angle);
		return card;
	}
	/** The cards set off from the stack on the table one after another; once only, and placed under reduced motion. */
	#flyOut(cards, layout) {
		const origin = this.#data.origin;
		if (this.#flown || !origin || appSession().settings.reducedMotion) {
			this.#flown = true;
			return;
		}
		this.#flown = true;
		const ox = origin.x + origin.width / 2;
		const oy = origin.y + origin.height / 2;
		cards.forEach((card, index) => {
			const slot = layout.slots[index];
			const scale = Math.min(1, origin.width / Math.max(1, slot.card.width));
			const to = {
				x: card.x,
				y: card.y,
				angle: card.angle
			};
			card.setPosition(ox, oy).setScale(scale).setAngle(0).setAlpha(0);
			const flight = this.tweens.add({
				targets: card,
				x: to.x,
				y: to.y,
				angle: to.angle,
				scale: 1,
				alpha: 1,
				delay: index * STAGGER_MS,
				duration: FLY_MS,
				ease: "Back.easeOut"
			});
			this.#flights.push(flight);
		});
	}
};
export { SchemeFanOverlay };
