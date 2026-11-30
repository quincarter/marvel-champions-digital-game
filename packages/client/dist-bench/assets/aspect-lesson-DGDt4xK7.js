import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { S as typeRole, b as surface, f as ink, s as dotGrid } from "./tokens-73oS1jOt.js";
import { l as textStyle, n as cssOf } from "./theme-Cwdm7LOU.js";
import { t as HoverPreview, u as screenHoverArea } from "./card-hover-preview-CFsrLbyE.js";
import { t as GlyphHints } from "./glyph-hints-EN0xHyr5.js";
import { t as hintCancelInHeader } from "./header-cancel-hint-DWtaaNRJ.js";
import { I as clipHoverRect, U as hoverSlotOf, _ as label, n as McButton, v as paintDotGrid } from "./widgets-BW_6LTr4.js";
import { n as VariableListScroll, t as McScrollRegion } from "./scroll-region-CnEyiPF4.js";
import { n as onTap } from "./tap-Dadqy6dX.js";
import { n as McTermText, t as McTooltip } from "./tooltip-Ds9698kY.js";
import { r as tooltipContentOf } from "./term-text-model-DQS9Vdfn.js";
import { n as aspectGuideOf } from "./aspects-r_ZbQDO6.js";
import { c as POOL_STARTER_DECKS, t as CARDS_BY_ID } from "./pool-H7vPnMc2.js";
import { c as cardRow, d as formFactorFor, t as CARD_ASPECT } from "./layout-DGbpO-ga.js";
import { n as aspectStampOf } from "./aspect-stamp-CfxuPBrd.js";
import { i as revealDelta, t as clipToView } from "./focus-list-B8ctrRKt.js";
import { o as artFor } from "./art-source-BkYxbMUr.js";
import { n as drawArt, t as cardArt } from "./card-art-Bs8oR0pl.js";
import { i as setGuidePrefs, t as guidePrefs } from "./guide-store-BNm0s3vv.js";
import { a as markAspectLessonDone } from "./guide-prefs-CzNMKVzA.js";
import { n as ASPECT_TRYIT_CONFIGS, t as startAspectTryItGame } from "./start-aspect-tryit-CFivmmMC.js";
import { t as destroyChildren } from "./destroy-children-BzZ_i2fM.js";
import { n as fadeScreenIn, r as goToScreen } from "./transitions-BhnwY3dE.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/view/aspect-lesson-model.ts
/**
* This aspect's lesson content, or `null` when it has no `AspectGuide` yet (currently only `"pool"`, §3.7) —
* `scenes/aspect-lesson.ts` should never be reached for that aspect; a caller that does should fall back rather
* than draw an empty page.
*/
function aspectLessonContent(aspect) {
	const guide = aspectGuideOf(aspect);
	if (!guide) return null;
	const signatureCards = guide.signatureCardCodes.map((code) => {
		const card = CARDS_BY_ID.get(code);
		if (!card) throw new Error(`aspect lesson: signature card ${code} not in the pool`);
		const cost = "cost" in card && typeof card.cost === "number" ? card.cost : null;
		return {
			cardId: card.id,
			name: card.name,
			cost
		};
	});
	let heroCardId = null;
	let heroName = null;
	if (guide.preconId) {
		const deck = POOL_STARTER_DECKS.find((d) => d.id === guide.preconId);
		if (!deck) throw new Error(`aspect lesson: precon "${guide.preconId}" not in the pool`);
		const hero = CARDS_BY_ID.get(deck.identityCardId);
		if (!hero) throw new Error(`aspect lesson: hero identity ${deck.identityCardId} not in the pool`);
		heroCardId = hero.id;
		heroName = hero.name;
	}
	return {
		aspect,
		name: guide.name,
		tagline: guide.tagline,
		whatItsFor: guide.whatItsFor,
		pickItWhen: guide.pickItWhen,
		signatureCards,
		heroCardId,
		heroName,
		preconId: guide.preconId ?? null
	};
}
var HEADER_HEIGHT = 56;
var CLOSE_WIDTH = 44;
var PAD = 24;
var NARROW_PAD = 16;
var FOOTER_HEIGHT = 60;
var GAP = 16;
var CONTENT_MAX_WIDTH = 1200;
function narrowLayout(width, height, formFactor) {
	const pad = NARROW_PAD;
	const header = {
		x: 0,
		y: 0,
		width,
		height: HEADER_HEIGHT
	};
	const close = {
		x: pad,
		y: 6,
		width: CLOSE_WIDTH,
		height: CLOSE_WIDTH
	};
	const gotIt = {
		x: pad,
		y: height - PAD - FOOTER_HEIGHT,
		width: width - 32,
		height: FOOTER_HEIGHT
	};
	const body = {
		x: pad,
		y: 72,
		width: width - 32,
		height: gotIt.y - GAP - 72
	};
	return {
		formFactor,
		wide: false,
		header,
		close,
		text: body,
		cards: body,
		gotIt
	};
}
function wideLayout(width, height, formFactor) {
	const pad = PAD;
	const contentWidth = Math.min(CONTENT_MAX_WIDTH, width - 48);
	const contentX = (width - contentWidth) / 2;
	const header = {
		x: 0,
		y: 0,
		width,
		height: HEADER_HEIGHT
	};
	const close = {
		x: pad,
		y: 6,
		width: CLOSE_WIDTH,
		height: CLOSE_WIDTH
	};
	const gotIt = {
		x: contentX + contentWidth - 220,
		y: height - PAD - FOOTER_HEIGHT,
		width: 220,
		height: FOOTER_HEIGHT
	};
	const bodyTop = 72;
	const bodyHeight = gotIt.y - GAP - bodyTop;
	const textWidth = Math.round(contentWidth * .5);
	const cardsWidth = contentWidth - textWidth - GAP;
	return {
		formFactor,
		wide: true,
		header,
		close,
		text: {
			x: contentX,
			y: bodyTop,
			width: textWidth,
			height: bodyHeight
		},
		cards: {
			x: contentX + textWidth + GAP,
			y: bodyTop,
			width: cardsWidth,
			height: bodyHeight
		},
		gotIt
	};
}
function aspectLessonLayout(width, height) {
	const formFactor = formFactorFor(width, height);
	return formFactor === "desktop" || formFactor === "tabletLandscape" ? wideLayout(width, height, formFactor) : narrowLayout(width, height, formFactor);
}
// src/scenes/aspect-lesson.ts
/**
* The per-aspect lesson page (guided mode G10c, `docs/guided-mode.md` §3.7, §3.10, §5.4): "what Justice is for,
* when to pick it, and its signature Core Set cards", then a "Try it" hand-off. `view/aspect-lesson-model.ts`'s
* own header has the content/layout split this scene draws; visual voice follows `scenes/guide-chooser.ts` and
* `scenes/how-to-win.ts` (paper ground, Bangers, ink/paper buttons, one red primary) with the aspect's own color
* (`view/aspect-stamp.ts`) as the page's accent — there is no design tile for this screen (§1: "the designs are
* intent, not pixels").
*
* **Standalone for this box.** Wiring it into the "How to play" hub (`scenes/how-to-play.ts`'s own `#openAspectLesson`
* wiring point, G6c) and the aspect chips' "Aspects ▸" link (`view/aspect-tip-model.ts`'s `linkAvailable`/
* `linkReason`, G10b) is a follow-up once G6c lands. Reachable today only via `?screen=aspect&aspect=<id>`
* (`scenes/boot.ts`).
*
* **Signature cards** are real scans (`art/card-art.ts`), each tappable to `SCENES.inspect`'s static-card mode
* (`{ card: { cardId, face: { kind: "front" } } }`, the same call `scenes/decks.ts#inspectCard` and
* `scenes/deck-check.ts` already make for a card with no live instance behind it).
*
* **"Try it with <Hero>"** is drawn dashed and unavailable ("Coming soon") — the guided Rhino run with that
* aspect's Core precon is G10d, which doesn't exist yet (§4). `#onTryIt` below is the one wiring point: G10d only
* has to flip the button's `enabled` and fill in that method's body, the same shape `how-to-play.ts`'s own
* `#openAspectLesson` note leaves for this box. Never fake a game here (brief).
*
* **Mark as done** (§3.7: "ends with Try it") happens on "Got it", or the moment the page's own content is fully
* visible with nothing left to scroll to — either the text column already fit without scrolling, or scrolling
* reached its bottom. `guide/guide-prefs.ts#markAspectLessonDone` via `guide/guide-store.ts`, the same read/write
* shape `scenes/how-to-win.ts#startTheFight` uses for `markLessonDone`.
*
* Back/×/Escape (§3.10 "every tutorial screen has Back") return to `AspectLessonSceneData.backTo`, Title by
* default.
*/
var TITLE_TYPE = typeRole.pageTitle;
var HEADING_TYPE = typeRole.label;
var CARD_TITLE_TYPE = {
	...typeRole.barTitle,
	size: 16
};
var COLUMN_PAD = 4;
var SECTION_GAP = 18;
/** Signature card row (`#buildSignatureCardsRow`): the height a card scan grows to before `width` forces `cardRow`
* to shrink it — generous enough to read as a real card on desktop, and irrelevant on phone where three cards
* across a ~360px column already shrink well under this. */
var CARD_ROW_MAX_HEIGHT = 260;
var CARD_ROW_GAP = 14;
var AspectLessonScene = class extends __webpack_exports__default.Scene {
	#aspect = "justice";
	#backTo = "title";
	#content = null;
	#route = null;
	#tooltip = null;
	#termBlocks = [];
	#buttons = [];
	#textRegion = null;
	#cardsRegion = null;
	#textScroll = new VariableListScroll();
	#cardsScroll = new VariableListScroll();
	#done = false;
	#hints;
	#hover = null;
	/** The signature cards as focus stops and hover targets: content-space rect, scrolled by the cards column offset. */
	#cardStops = [];
	/** The scroll column each kind of body stop lives in, set by `#drawBody` (wide: two columns; narrow: one). */
	#hosts = null;
	/** Guards "Try it ▸" against a double tap while `startAspectTryItGame` is in flight (mirrors
	* `scenes/how-to-win.ts#startTheFight`'s own `#starting`). */
	#startingTryIt = false;
	/** This frame's "Try it ▸" button rect, for `__mcAspectLessonDebug` — a headless click-through hook only, the
	* same "debug rects, never product state" role `layout.gotIt` already plays for the footer button. */
	#tryItRect = null;
	constructor() {
		super(SCENES.aspectLesson);
	}
	create(data) {
		this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
		this.#aspect = data.aspect;
		this.#hints = new GlyphHints(this);
		this.#hover = new HoverPreview(this, {
			cardIds: () => this.#hoverCards(),
			area: (pointer) => screenHoverArea(this, pointer, { blocked: () => this.scene.isActive(SCENES.inspect) })
		});
		this.#backTo = data.backTo === "howToPlay" || data.backTo === "previous" ? data.backTo : "title";
		this.#content = aspectLessonContent(this.#aspect);
		this.#textScroll.reset();
		this.#cardsScroll.reset();
		this.#done = false;
		this.#startingTryIt = false;
		this.scale.on("resize", this.#rebuild, this);
		const artOff = cardArt(this).onArrived(() => this.#rebuild());
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.scale.off("resize", this.#rebuild, this);
			artOff();
			this.#hints.dispose();
			this.#hover?.destroy();
			this.#hover = null;
			this.#tooltip?.destroy();
			this.#tooltip = null;
			this.#textRegion?.destroy();
			this.#cardsRegion?.destroy();
			delete window.__mcAspectLessonDebug;
		});
		this.#route = new FocusRoute(this, {
			blocked: () => this.scene.isActive(SCENES.inspect),
			onCancel: () => {
				if (this.#tooltip?.handleEscape()) return;
				this.#leave();
			},
			primary: () => isAspectTryItId(this.#aspect) ? "try-it" : "got-it",
			onScroll: (_dx, dy) => this.#hosts?.text.region()?.scrollByPx(dy),
			onPage: (direction) => {
				const host = this.#hosts?.text;
				host?.region()?.scrollByPx(direction * host.viewport.height * .8);
			}
		});
		this.#rebuild();
		fadeScreenIn(this);
	}
	#rebuild() {
		this.#tooltip?.destroy();
		this.#textRegion?.destroy();
		this.#textRegion = null;
		this.#cardsRegion?.destroy();
		this.#cardsRegion = null;
		destroyChildren(this);
		this.#hints.reset();
		this.#cardStops = [];
		this.#hosts = null;
		this.#tooltip = new McTooltip(this);
		for (const button of this.#buttons) button.destroy();
		this.#buttons = [];
		for (const block of this.#termBlocks) block.destroy();
		this.#termBlocks = [];
		const { width, height } = this.scale.gameSize;
		this.add.rectangle(0, 0, width, height, surface.paper.hex).setOrigin(0, 0);
		paintDotGrid(this, {
			x: 0,
			y: 0,
			width,
			height
		}, "paper", dotGrid.onPaper);
		const content = this.#content;
		if (!content) {
			this.#tryItRect = null;
			this.#drawMissingContent(width, height);
			return;
		}
		const layout = aspectLessonLayout(width, height);
		const stamp = aspectStampOf(content.aspect);
		this.#drawHeader(layout, content, stamp);
		this.#drawBody(layout, content, stamp);
		this.#drawFooter(layout, content);
		window.__mcAspectLessonDebug = {
			termRects: () => this.#termBlocks.flatMap((block) => block.debugTermRects()),
			tryItRect: () => {
				const rect = this.#tryItRect;
				if (!rect) return null;
				const offset = (layout.wide ? this.#cardsScroll : this.#textScroll).offsetPx;
				return {
					...rect,
					y: rect.y - offset
				};
			},
			gotItRect: () => layout.gotIt
		};
	}
	#drawMissingContent(width, height) {
		this.add.text(width / 2, height / 2, "No lesson for this aspect yet.", textStyle(TITLE_TYPE, surface.ink.hex)).setOrigin(.5);
		const back = {
			x: 16,
			y: 16,
			width: 100,
			height: 40
		};
		const backButton = new McButton(this, {
			kind: "secondary",
			label: "Back",
			type: typeRole.menuButton,
			rect: back,
			onClick: () => this.#leave()
		});
		this.#buttons.push(backButton);
		this.#hints.button(backButton, ["cancel"], "paper");
		this.#route?.set(["back"], /* @__PURE__ */ new Map([["back", {
			rect: back,
			activate: () => this.#leave()
		}]]));
	}
	#drawHeader(layout, content, stamp) {
		const g = this.add.graphics();
		g.fillStyle(surface.ink.hex, 1).fillRect(0, 0, this.scale.gameSize.width, layout.header.height);
		g.fillStyle(stamp.fill, 1).fillRect(0, layout.header.height - 4, this.scale.gameSize.width, 4);
		const { close } = layout;
		this.add.text(close.x + close.width / 2, close.y + close.height / 2, "×", {
			...textStyle(typeRole.barTitle, surface.paper.hex),
			fontSize: "26px"
		}).setOrigin(.5);
		const title = this.add.text(close.x + close.width + 12, layout.header.height / 2, `ASPECT · ${content.name.toUpperCase()}`, {
			...textStyle(typeRole.barTitle, surface.paper.hex),
			fontSize: "16px"
		}).setOrigin(0, .5);
		const zone = this.add.zone(close.x, close.y, close.width, close.height).setOrigin(0, 0).setInteractive({ useHandCursor: true });
		onTap(zone, () => this.#leave(), "close");
		hintCancelInHeader(this.#hints, layout.header, title);
	}
	/**
	* Wide: the text block (tagline/"What it's for"/"Pick it when") and the cards block (signature cards/Try it)
	* sit side by side, each starting at its own column's own top and independently scrollable. Narrow: `layout.text`
	* and `layout.cards` are the same rect (`aspect-lesson-model.ts`'s own doc comment), so the cards block starts
	* below wherever the text block's own content actually ends, and both share one scroll region — two regions
	* layered over the same rect would draw on top of each other rather than stack.
	*/
	#drawBody(layout, content, stamp) {
		const text = this.#buildTextBlock(layout.text.x + COLUMN_PAD, layout.text.y, layout.text.width - 8, content, stamp);
		if (layout.wide) {
			const cardsRect = layout.cards;
			const cardsX = cardsRect.x + COLUMN_PAD;
			const cardsWidth = cardsRect.width - 8;
			const cards = this.#buildCardsBlock(cardsX, cardsRect.y, cardsWidth, content, cardsRect.height);
			const textRegion = new McScrollRegion(this, {
				rect: layout.text,
				heights: [text.height],
				scroll: this.#textScroll,
				onScroll: (offset) => this.#onColumnScroll(offset, text.height, layout.text.height),
				clipInteractive: true
			});
			textRegion.content.add(text.objects);
			textRegion.syncInteractivity();
			this.#textRegion = textRegion;
			this.#onColumnScroll(0, text.height, layout.text.height);
			const cardsRegion = new McScrollRegion(this, {
				rect: cardsRect,
				heights: [cards.height],
				scroll: this.#cardsScroll
			});
			cardsRegion.content.add(cards.objects);
			this.#addZones(cardsRegion, cards.zones);
			this.#cardsRegion = cardsRegion;
			this.#hosts = {
				text: {
					viewport: layout.text,
					offset: () => this.#textScroll.offsetPx,
					region: () => this.#textRegion
				},
				cards: {
					viewport: layout.cards,
					offset: () => this.#cardsScroll.offsetPx,
					region: () => this.#cardsRegion
				}
			};
			return;
		}
		const rect = layout.text;
		const x = rect.x + COLUMN_PAD;
		const width = rect.width - 8;
		const cardsStartY = text.y + 8;
		const cards = this.#buildCardsBlock(x, cardsStartY, width, content);
		const contentHeight = cardsStartY + cards.height - rect.y;
		const region = new McScrollRegion(this, {
			rect,
			heights: [contentHeight],
			scroll: this.#textScroll,
			onScroll: (offset) => this.#onColumnScroll(offset, contentHeight, rect.height),
			clipInteractive: true
		});
		region.content.add([...text.objects, ...cards.objects]);
		this.#addZones(region, cards.zones);
		region.syncInteractivity();
		this.#textRegion = region;
		this.#onColumnScroll(0, contentHeight, rect.height);
		const host = {
			viewport: rect,
			offset: () => this.#textScroll.offsetPx,
			region: () => this.#textRegion
		};
		this.#hosts = {
			text: host,
			cards: host
		};
	}
	#addZones(region, zones) {
		for (const zone of zones) {
			if (zone.cardId) this.#cardStops.push({
				cardId: zone.cardId,
				rect: zone.rect,
				activate: zone.activate
			});
			const z = this.add.zone(zone.rect.x, zone.rect.y, zone.rect.width, zone.rect.height).setOrigin(0, 0).setInteractive({ useHandCursor: true });
			onTap(z, () => zone.activate());
			region.content.add(z);
		}
	}
	#onColumnScroll(offsetPx, contentHeight, viewportHeight) {
		this.#tooltip?.hide();
		if (offsetPx >= Math.max(0, contentHeight - viewportHeight) - .5) this.#markDone();
	}
	/** The tagline/"What it's for"/"Pick it when" block, measured cumulatively from `(x, startY)` (`ui/guide-panel.ts`'s
	* own "measure at the origin, place once" pattern) — never creates its own scroll region, so the caller can put
	* it in a wide column of its own or stack it ahead of the cards block on a narrow one. */
	#buildTextBlock(x, startY, width, content, stamp) {
		const objects = [];
		let y = startY;
		const title = this.add.text(x, y, content.name.toUpperCase(), textStyle(TITLE_TYPE, surface.ink.hex)).setFontSize(32);
		objects.push(title);
		y += title.height + 6;
		const tagline = this.add.text(x, y, content.tagline, {
			...textStyle(typeRole.body, surface.ink.hex, ink.secondary),
			fontSize: "14px"
		}).setWordWrapWidth(width);
		objects.push(tagline);
		y += tagline.height + SECTION_GAP;
		const whatHeading = label(this, x, y, "What it's for", HEADING_TYPE, surface.ink.hex, ink.secondary);
		objects.push(whatHeading);
		y += whatHeading.height + 6;
		const whatBody = new McTermText(this, {
			x,
			y,
			width,
			text: content.whatItsFor,
			onTermOpen: (term, anchor) => this.#openTooltip(term, anchor),
			onTermClose: () => this.#tooltip?.hide()
		});
		this.#termBlocks.push(whatBody);
		objects.push(whatBody.container);
		y += whatBody.height + SECTION_GAP;
		const pickHeading = label(this, x, y, "Pick it when", HEADING_TYPE, surface.ink.hex, ink.secondary);
		objects.push(pickHeading);
		y += pickHeading.height + 6;
		for (const bullet of content.pickItWhen) {
			const bulletMark = this.add.text(x, y, "•", {
				...textStyle(typeRole.body, stamp.fill),
				fontSize: "13px"
			});
			objects.push(bulletMark);
			const bulletBody = new McTermText(this, {
				x: x + 16,
				y,
				width: width - 16,
				text: bullet,
				onTermOpen: (term, anchor) => this.#openTooltip(term, anchor),
				onTermClose: () => this.#tooltip?.hide()
			});
			this.#termBlocks.push(bulletBody);
			objects.push(bulletBody.container);
			y += Math.max(bulletMark.height, bulletBody.height) + 10;
		}
		return {
			objects,
			y,
			height: y - startY
		};
	}
	/** The signature cards + "Try it" block, measured cumulatively from `(x, startY)` — same shape as
	* `#buildTextBlock`, and likewise never creates its own scroll region. `columnHeight`, when given (the wide
	* layout's own right column height), lets the "Try it" portrait grow to fill whatever's left under the
	* signature-card row instead of sitting at a small fixed height with dead space below it; narrow omits it and
	* gets a normal, screen-appropriate size since that block scrolls with the rest of the page anyway. */
	#buildCardsBlock(x, startY, width, content, columnHeight) {
		const objects = [];
		const zones = [];
		let y = startY;
		if (content.signatureCards.length > 0) {
			const heading = label(this, x, y, "Signature cards", HEADING_TYPE, surface.ink.hex, ink.secondary);
			objects.push(heading);
			y += heading.height + 8;
			const row = this.#buildSignatureCardsRow(x, y, width, content.signatureCards);
			objects.push(...row.objects);
			zones.push(...row.zones);
			y += row.height + SECTION_GAP;
		}
		const heading = label(this, x, y, content.heroName ? `Try it with ${content.heroName}` : "Try it", HEADING_TYPE, surface.ink.hex, ink.secondary);
		objects.push(heading);
		y += heading.height + 8;
		const tryItHeight = columnHeight ? Math.max(160, columnHeight - (y - startY)) : 180;
		objects.push(...this.#drawTryItCard({
			x,
			y,
			width,
			height: tryItHeight
		}, content));
		y += tryItHeight;
		return {
			objects,
			zones,
			height: y - startY
		};
	}
	/** Signature cards as real, large card scans side by side, kept at `CARD_ASPECT` and shrunk only as far as
	* `width` forces (`cardRow`, shared with the board's own card rows) — a horizontal row of 2–3, name and cost
	* below each, rather than the small thumbnail-in-a-list-row this replaced. Each card's own art + label is one
	* tap target. */
	#buildSignatureCardsRow(x, y, width, cards) {
		const objects = [];
		const zones = [];
		const needed = CARD_ROW_MAX_HEIGHT * CARD_ASPECT * cards.length + CARD_ROW_GAP * (cards.length - 1);
		const rowHeight = cards.length > 0 && needed > width ? Math.max(1, (width - CARD_ROW_GAP * (cards.length - 1)) / (CARD_ASPECT * cards.length)) : CARD_ROW_MAX_HEIGHT;
		const slots = cardRow({
			x,
			y,
			width,
			height: rowHeight
		}, cards.length, {
			gap: CARD_ROW_GAP,
			maxHeight: rowHeight,
			align: "start"
		});
		let maxBottom = y;
		for (const [index, card] of cards.entries()) {
			const slot = slots[index];
			if (!slot) continue;
			const g = this.add.graphics();
			g.fillStyle(surface.parchment.hex, 1).fillRect(slot.x, slot.y, slot.width, slot.height);
			g.lineStyle(2, surface.ink.hex, 1).strokeRect(slot.x + 1, slot.y + 1, slot.width - 2, slot.height - 2);
			objects.push(g);
			const cardData = CARDS_BY_ID.get(card.cardId);
			const key = cardArt(this).request(this, artFor(cardData, { kind: "front" }));
			const artImage = drawArt(this, key, slot, { fit: "cover" });
			if (artImage) objects.push(artImage);
			const nameText = this.add.text(slot.x, slot.y + slot.height + 6, card.name, textStyle(CARD_TITLE_TYPE, surface.ink.hex)).setWordWrapWidth(slot.width);
			objects.push(nameText);
			let labelBottom = nameText.y + nameText.height;
			if (card.cost !== null) {
				const costText = this.add.text(slot.x, labelBottom + 2, `Cost ${card.cost}`, textStyle(typeRole.body, surface.ink.hex, ink.secondary));
				objects.push(costText);
				labelBottom = costText.y + costText.height;
			}
			maxBottom = Math.max(maxBottom, labelBottom);
			zones.push({
				cardId: card.cardId,
				rect: {
					x: slot.x,
					y: slot.y,
					width: slot.width,
					height: labelBottom - slot.y
				},
				activate: () => this.#inspectCard(card.cardId)
			});
		}
		return {
			objects,
			zones,
			height: maxBottom - y
		};
	}
	#drawTryItCard(rect, content) {
		const objects = [];
		const g = this.add.graphics();
		g.fillStyle(surface.card.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
		objects.push(g);
		const artHeight = rect.height - 16;
		const artWidth = Math.min(rect.width * .55, artHeight * CARD_ASPECT);
		const artRect = {
			x: rect.x + 8,
			y: rect.y + 8,
			width: artWidth,
			height: artHeight
		};
		if (content.heroCardId) {
			const bg = this.add.rectangle(artRect.x, artRect.y, artRect.width, artRect.height, surface.parchment.hex).setOrigin(0, 0);
			objects.push(bg);
			const hero = CARDS_BY_ID.get(content.heroCardId);
			const key = cardArt(this).request(this, artFor(hero, { kind: "hero" }));
			const artImage = drawArt(this, key, artRect, { fit: "cover" });
			if (artImage) objects.push(artImage);
		} else {
			g.lineStyle(2, surface.ink.hex, 1);
			dashedBox(g, artRect);
		}
		const buttonWidth = Math.min(180, rect.width - artRect.width - 24);
		const buttonRect = {
			x: artRect.x + artRect.width + 12,
			y: rect.y + rect.height / 2 - 22,
			width: buttonWidth,
			height: 44
		};
		this.#tryItRect = buttonRect;
		const aspect = content.aspect;
		const tryIt = isAspectTryItId(aspect) ? aspect : null;
		const tryItButton = new McButton(this, {
			kind: "primary",
			label: "Try it ▸",
			type: typeRole.menuButton,
			rect: buttonRect,
			enabled: tryIt !== null,
			...tryIt === null ? { reason: "Coming soon" } : {},
			onClick: () => {
				if (tryIt) this.#onTryIt(tryIt);
			}
		});
		this.#buttons.push(tryItButton);
		objects.push(tryItButton.container);
		return objects;
	}
	#drawFooter(layout, content) {
		const gotIt = new McButton(this, {
			kind: "secondary",
			label: "Got it",
			type: typeRole.barTitle,
			rect: layout.gotIt,
			onClick: () => {
				this.#markDone();
				this.#leave();
			}
		});
		this.#buttons.push(gotIt);
		const stops = /* @__PURE__ */ new Map();
		const order = ["close"];
		stops.set("close", {
			rect: layout.close,
			activate: () => this.#leave()
		});
		const hosts = this.#hosts;
		if (hosts) {
			this.#termBlocks.forEach((block, b) => {
				for (const term of block.termStops()) {
					const key = `term:${b}:${term.id}`;
					order.push(key);
					stops.set(key, bodyStop(hosts.text, term.rect, term.activate));
				}
			});
			this.#cardStops.forEach((card, index) => {
				const key = `card:${index}`;
				order.push(key);
				const shifted = () => ({
					...card.rect,
					y: card.rect.y - hosts.cards.offset()
				});
				stops.set(key, bodyStop(hosts.cards, shifted, card.activate));
			});
			const tryIt = this.#tryItRect;
			if (tryIt && isAspectTryItId(content.aspect)) {
				const aspect = content.aspect;
				order.push("try-it");
				stops.set("try-it", bodyStop(hosts.cards, () => ({
					...tryIt,
					y: tryIt.y - hosts.cards.offset()
				}), () => this.#onTryIt(aspect)));
			}
		}
		order.push("got-it");
		stops.set("got-it", {
			rect: layout.gotIt,
			activate: () => {
				this.#markDone();
				this.#leave();
			}
		});
		this.#route?.set(order, stops);
		this.#hover?.onDraw();
	}
	/** The signature cards on screen now, for the desktop hover popover (the columns scroll without a redraw). */
	#hoverCards() {
		const found = /* @__PURE__ */ new Map();
		const host = this.#hosts?.cards;
		if (!host) return found;
		this.#cardStops.forEach((card, index) => {
			const rect = clipHoverRect({
				...card.rect,
				y: card.rect.y - host.offset()
			}, host.viewport);
			if (rect) found.set(hoverSlotOf(card.cardId, `sig${index}`), {
				...rect,
				cardId: card.cardId,
				through: true
			});
		});
		return found;
	}
	#inspectCard(cardId) {
		this.scene.launch(SCENES.inspect, { card: {
			cardId,
			face: { kind: "front" }
		} });
	}
	/** "Try it ▸" (guided mode G10d, `docs/guided-mode.md` §4 G10d): starts a guided Rhino game with this aspect's
	* Core precon (`guide/aspect-tryit-config.ts`), then hands off to Board — the same `goToScreen` shape
	* `scenes/how-to-win.ts#startTheFight` uses for the tutorial. Only ever called with an `AspectTryItId` (the
	* button itself is disabled for Basic/'Pool, which have none — `#drawTryItCard`'s own `isAspectTryItId` guard). */
	#onTryIt(aspect) {
		if (this.#startingTryIt) return;
		this.#startingTryIt = true;
		this.#startTryIt(aspect);
	}
	async #startTryIt(aspect) {
		try {
			await startAspectTryItGame(aspect);
		} catch (error) {
			this.#startingTryIt = false;
			throw error;
		}
		if (!this.sys.isActive()) return;
		this.scale.off("resize", this.#rebuild, this);
		goToScreen(this, SCENES.board);
	}
	#markDone() {
		if (this.#done) return;
		this.#done = true;
		setGuidePrefs(markAspectLessonDone(guidePrefs(), this.#aspect));
	}
	#openTooltip(term, anchor) {
		const content = tooltipContentOf(term);
		if (!content || !this.#tooltip) return;
		for (const block of this.#termBlocks) block.setTermsEnabled((id) => id === term.id);
		const viewport = {
			x: 0,
			y: 0,
			width: this.scale.width,
			height: this.scale.height
		};
		this.#tooltip.show(anchor, content, viewport, () => {
			this.scene.launch(SCENES.rules, {
				initialTab: "glossary",
				initialQuery: content.title
			});
		}, () => {
			for (const block of this.#termBlocks) block.setTermsEnabled(() => true);
			this.#textRegion?.syncInteractivity();
		});
	}
	#leave() {
		this.scale.off("resize", this.#rebuild, this);
		if (this.#backTo === "previous") {
			this.scene.stop();
			return;
		}
		goToScreen(this, this.#backTo === "howToPlay" ? SCENES.howToPlay : SCENES.title);
	}
};
/**
* A focus stop inside a scrolling column. `raw` is the stop rect on screen with the column scroll applied but not
* clipped; the ring is clipped to the column, and taking focus scrolls the column the least distance that brings the
* stop fully into view (a stop taller than the column aligns its top). The right stick scrolls the column too.
*/
function bodyStop(host, raw, activate) {
	return {
		rect: () => clipToView(raw(), host.viewport),
		activate,
		ensureVisible: () => {
			const delta = revealDelta(raw(), host.viewport);
			if (delta !== 0) host.region()?.scrollByPx(delta);
		},
		scroll: (_dx, dy) => {
			host.region()?.scrollByPx(dy);
			return true;
		}
	};
}
/** True for the aspects with a "Try it" game (guided mode G10d) — Basic has none, so its button
* stays disabled ("Coming soon"). */
function isAspectTryItId(aspect) {
	return aspect in ASPECT_TRYIT_CONFIGS;
}
function dashedBox(g, rect) {
	const dash = 6;
	for (let x = rect.x; x < rect.x + rect.width; x += 10) {
		g.lineBetween(x, rect.y, Math.min(x + dash, rect.x + rect.width), rect.y);
		g.lineBetween(x, rect.y + rect.height, Math.min(x + dash, rect.x + rect.width), rect.y + rect.height);
	}
	for (let y = rect.y; y < rect.y + rect.height; y += 10) {
		g.lineBetween(rect.x, y, rect.x, Math.min(y + dash, rect.y + rect.height));
		g.lineBetween(rect.x + rect.width, y, rect.x + rect.width, Math.min(y + dash, rect.y + rect.height));
	}
}
export { AspectLessonScene };
