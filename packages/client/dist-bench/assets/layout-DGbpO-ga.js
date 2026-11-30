import { d as hit } from "./tokens-73oS1jOt.js";
// src/view/layout.ts
/** True when two rects share any pixel — the no-overlap check every layout's own test uses (S8, docs/phase4-screen-gaps.md §2). */
function rectsOverlap(a, b) {
	return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}
/**
* `McScrollRegion`'s own `heights` array from a list of content-space rects already stacked top to bottom with
* their own inter-row gaps baked into `y` — each slot spans from its own row's top to the *next* row's top, so
* the gap after a row is folded into that row's own slot rather than dropped. A plain `rects.map(r => r.height)`
* undercounts the real stacked height by every gap between rows, and `VariableListScroll`'s own scroll math
* (`#maxOffset`, `topOf`) only ever sums this array — so a gapless `heights` array drifts further from each
* row's real screen position the more rows are scrolled past, and eventually can't scroll far enough to bring
* the last rows fully into view. Found in browser verification, 2026-09-26: Pause's merged Table/Guide region
* (docs/guided-mode.md §4 G2b) left an earlier row's own detail text still readable under the "Jump into the
* log" quick-reference card after scrolling well past it, because the region's own offset undershot where that
* row had actually been drawn.
*/
function contentSlotHeights(rects) {
	return rects.map((rect, i) => i + 1 < rects.length ? rects[i + 1].y - rect.y : rect.height);
}
/** The tabs the rail draws: the log opens from the title bar's line (issue #550), so it has no tab of its own. */
var PHONE_RAIL_TABS = [
	"threat",
	"enemies",
	"me",
	"team",
	"log"
].filter((tab) => tab !== "log");
/** The replay bar's own height (two rows of the phone's controls), and the room its one- or two-line banner takes. */
var REPLAY_BAR_HEIGHT = hit.target + hit.primary;
/** What a phone's replay bar takes under the title bar when it is on top: the bar and its banner. */
var REPLAY_BAR_TOP_RESERVE = REPLAY_BAR_HEIGHT + 42;
var promptRowHeight = (actions) => actions > 2 ? 96 : 52;
/** The scale a layout is built at: 1 when omitted, never below 1 and never past 2 (a layout only ever grows). */
var scaleOf = (options) => Math.min(2, Math.max(1, options.cardScale ?? 1));
/** The hand's height at `scale`: grown with it, but never past `capShare` of the viewport (or the unscaled height, if taller). */
var scaledHand = (base, scale, viewportHeight, capShare) => scale <= 1 ? base : Math.min(Math.max(base, Math.round(viewportHeight * capShare)), Math.round(base * scale));
/** The zones that scroll with the table; the rest are pinned. */
var SCROLLING_ZONES = [
	"threat",
	"enemies",
	"me",
	"playArea",
	"team",
	"encounter"
];
/**
* The layout with its scrolling zones moved to `scrollY` (clamped to `0..maxScroll`): every zone then holds the screen
* rectangle it is drawn at, so hit rects, focus rects and every overlay that anchors to a zone stay in screen space.
* The pinned zones (chrome, tabs, hand, action bar) never move. Pure: `layout` is not changed.
*/
function scrollLayout(layout, scrollY) {
	const offset = Math.min(layout.maxScroll, Math.max(0, Math.round(scrollY)));
	if (offset === layout.scrollY) return layout;
	const delta = layout.scrollY - offset;
	const zones = { ...layout.zones };
	for (const name of SCROLLING_ZONES) {
		const rect = zones[name];
		if (rect) zones[name] = {
			...rect,
			y: rect.y + delta
		};
	}
	return {
		...layout,
		zones,
		scrollY: offset
	};
}
/** A physical card is 2.5″ × 3.5″; every card slot keeps that ratio. */
var CARD_ASPECT = 2.5 / 3.5;
/**
* How wide a wide character panel has to be for a card as tall as the panel
* allows to sit beside a `PANEL_TEXT_MIN_WIDTH` text column — a whole card,
* never cropped, with room for the name, the statuses and the attachment
* chips next to it.
*/
function widePanelWidthFor(panelHeight) {
	return Math.round((panelHeight - 6) * CARD_ASPECT) + 104 + 22;
}
/**
* Which shape a character panel gets in `rect`.
*
* `"auto"` reads the rect: a slot already roughly card-shaped (a minion in a
* row, an ally in the play area) is the card, and anything wider gets the
* column beside it. `"wide"` is for the perspective player's identity, which
* is always the wide panel: its attachments only show as chips beside the
* card, and its scan is shown whole so the printed rules text can be read.
* On a tall window — a maximized 16″ MacBook, a 1920×1080 display — the
* identity's slot comes out taller than it is wide, and reading the rect
* sent it through the card shape, which crops the scan to cover the slot and
* draws no attachments at all: the very things the wide panel exists to show.
*/
function panelShape(rect, preferred = "auto") {
	if (preferred !== "auto") return preferred;
	return rect.width < 164 || rect.width < rect.height * .95 ? "card" : "wide";
}
/**
* Breakpoints follow the reference viewports: under 768 CSS px wide is a phone,
* up to 1280 is a tablet (portrait or landscape by orientation), wider is
* desktop. The phone break is also where `resize_window`-style device emulation
* switches to a touch layout.
*/
function formFactorFor(width, height) {
	if (width < 768) return "phone";
	if (height < 500 && width > height) return "phoneLandscape";
	if (width >= 1280) return "desktop";
	return width >= height ? "tabletLandscape" : "tabletPortrait";
}
var GUTTER = {
	phone: 8,
	phoneLandscape: 6,
	tabletPortrait: 12,
	tabletLandscape: 12,
	desktop: 16
};
var CHROME_HEIGHT = {
	phone: 64,
	phoneLandscape: 32,
	tabletPortrait: 44,
	tabletLandscape: 44,
	desktop: 44
};
/**
* The phone action bar is two fixed rows on an ink ground: an abilities row at
* the 44px touch target above a 52px commit row. Wider layouts put both in one
* row, so the bar is the primary-CTA height.
*/
var actionBarHeight = (formFactor) => formFactor === "phone" || formFactor === "tabletPortrait" ? hit.target + hit.primary : hit.primary + 4;
/**
* Which layout a viewport gets.
*
* The design set has two boards, and they are shaped by *orientation* rather
* than by device: `Board - Long Table` spreads a villain band over a player
* band and needs width, `Board - Phone` stacks one zone at a time and needs
* height. A tablet held in portrait is 768×1024 — far closer to the phone's
* tall, narrow shape than to a long table — and forcing it through the landscape
* layout gave it a 84px-wide game log and a main scheme too narrow to show its
* own card. So the tabbed layout covers both tall form factors.
*/
/** Exported for the guide's phone/tablet-portrait callout path (guided mode G5c part 2, `docs/guided-mode.md` §4):
* which form factors show one zone at a time, and therefore get `McGuideCallout` instead of the desktop/tablet-
* landscape `McGuidePanel` rail (`scenes/board/guide-mount.ts`). */
var isTabbed = (formFactor) => formFactor === "phone" || formFactor === "phoneLandscape" || formFactor === "tabletPortrait";
/** `viewport` with the guide rail's own width carved off its `side` edge, for every zone below it to lay out in. */
function insetForGuideRail(viewport, rail) {
	const width = Math.max(0, viewport.width - rail.width);
	return {
		x: rail.side === "left" ? viewport.x + rail.width : viewport.x,
		y: viewport.y,
		width,
		height: viewport.height
	};
}
function boardLayout(viewport, options) {
	const formFactor = formFactorFor(viewport.width, viewport.height);
	const tabbed = isTabbed(formFactor);
	const railed = options.guideRail ? insetForGuideRail(viewport, options.guideRail) : viewport;
	const boardViewport = options.villainDock ? insetForGuideRail(railed, {
		side: "right",
		width: options.villainDock
	}) : railed;
	const placed = formFactor === "phoneLandscape" ? phoneLandscapeZones(boardViewport, options, viewport) : tabbed ? phoneZones(boardViewport, options, viewport) : longTableZones(boardViewport, formFactor, options, viewport);
	return {
		formFactor,
		viewport,
		zones: placed.zones,
		tabbed,
		activeTab: tabbed ? options.activeTab ?? "me" : null,
		tableWindow: placed.tableWindow,
		contentHeight: placed.contentHeight,
		maxScroll: Math.max(0, placed.contentHeight - placed.tableWindow.height),
		scrollY: 0,
		...placed.compactPlayerRow ? { compactPlayerRow: true } : {}
	};
}
/**
* `Board - Phone`: chrome, tab rail, one full-width zone, then the hand and the
* action bar parked at the thumb. Content scrolls under the bar; the bar never
* scrolls away and its contents never reorder between screens.
*
* Only the active tab's zones get a rectangle — every other tabbed zone is
* null, which is the same "this layout doesn't show that zone" the long table
* uses for `team` in a solo game. Handing them all the *same* rectangle, as an
* earlier version did, meant the Board drew five zones on top of one another.
*
* Two tabs hold more than one zone, because on the table those things are one
* thing: "Me" is the identity panel with the play area under it, and "Enemies"
* carries the encounter deck and discard in a strip above the enemies.
*/
function phoneZones(viewport, options, fullViewport = viewport) {
	const formFactor = formFactorFor(viewport.width, viewport.height);
	const gutter = GUTTER[formFactor];
	const chromeHeight = CHROME_HEIGHT[formFactor] + (options.chromeExtra ?? 0);
	const tabsHeight = hit.target;
	const replayTop = options.replayBar ?? 0;
	const barHeight = replayTop > 0 ? 0 : actionBarHeight(formFactor);
	const baseHandHeight = Math.min(230, Math.max(120, Math.round(viewport.height * .2)));
	const scale = scaleOf(options);
	const handHeight = scaledHand(baseHandHeight, scale, viewport.height, .26);
	const activeTab = options.activeTab ?? "me";
	const chrome = {
		x: fullViewport.x,
		y: fullViewport.y,
		width: fullViewport.width,
		height: chromeHeight
	};
	const tabs = {
		x: viewport.x,
		y: chrome.y + chrome.height + replayTop,
		width: viewport.width,
		height: tabsHeight
	};
	const actionBar = {
		x: viewport.x,
		y: viewport.y + viewport.height - barHeight,
		width: viewport.width,
		height: barHeight
	};
	const hand = {
		x: viewport.x,
		y: actionBar.y - handHeight,
		width: viewport.width,
		height: handHeight
	};
	const content = {
		x: viewport.x + gutter,
		y: tabs.y + tabs.height + gutter,
		width: viewport.width - gutter * 2,
		height: activeTab === "log" ? hand.y - (tabs.y + tabs.height) - gutter * 2 : Math.round((actionBar.y - baseHandHeight - (tabs.y + tabs.height) - gutter * 2) * scale)
	};
	const tableWindow = {
		x: fullViewport.x,
		y: tabs.y + tabs.height,
		width: fullViewport.width,
		height: hand.y - (tabs.y + tabs.height)
	};
	/** The active tab's content rect, or null when that tab isn't showing. */
	const on = (tab, rect = content) => activeTab === tab ? rect : null;
	const identityHeight = Math.round(content.height * .44);
	const me = on("me", {
		...content,
		height: identityHeight
	});
	const playArea = on("me", {
		...content,
		y: content.y + identityHeight + gutter,
		width: content.width - (options.reviewHandle ?? 0),
		height: content.height - identityHeight - gutter
	});
	const pileHeight = Math.min(Math.round(76 * scale), Math.round(content.height * .2));
	const encounter = on("enemies", {
		...content,
		height: pileHeight
	});
	const enemies = on("enemies", {
		...content,
		y: content.y + pileHeight + gutter,
		height: content.height - pileHeight - gutter
	});
	return {
		zones: {
			chrome,
			tabs,
			threat: on("threat"),
			enemies,
			me,
			playArea,
			team: options.playerCount > 1 ? on("team") : null,
			encounter,
			log: on("log"),
			hand,
			actionBar
		},
		tableWindow,
		contentHeight: content.y + content.height + gutter - tableWindow.y
	};
}
/**
* A phone on its side. Still the tabbed board — the long table needs twice this height — but laid out for a
* viewport that is wide and about 400 tall, where the portrait stack (chrome, tabs, content, hand, a two-row action
* bar) leaves the content nothing:
*
* - the tab rail is a column down the left edge instead of a row, so it costs width, which there is plenty of;
* - the action bar is the long table's single row;
* - within a tab, what portrait stacks is set side by side: identity beside play area, piles beside enemies.
*
* Reported from play (2026-09-21): the long-table layout at this height drew the play area over the villain and
* was "virtually unusable".
*/
function phoneLandscapeZones(viewport, options, fullViewport = viewport) {
	const gutter = GUTTER.phoneLandscape;
	const chromeHeight = CHROME_HEIGHT.phoneLandscape + (options.chromeExtra ?? 0);
	const barHeight = hit.primary;
	const railWidth = 84;
	const baseHandHeight = Math.min(150, Math.max(96, Math.round(viewport.height * .3)));
	const scale = scaleOf(options);
	const handHeight = scaledHand(baseHandHeight, scale, viewport.height, .34);
	const activeTab = options.activeTab ?? "me";
	const chrome = {
		x: fullViewport.x,
		y: fullViewport.y,
		width: fullViewport.width,
		height: chromeHeight
	};
	const actionBar = {
		x: viewport.x,
		y: viewport.y + viewport.height - barHeight,
		width: viewport.width,
		height: barHeight
	};
	const hand = {
		x: viewport.x + railWidth,
		y: actionBar.y - handHeight,
		width: viewport.width - railWidth,
		height: handHeight
	};
	const tabs = {
		x: viewport.x,
		y: chrome.y + chrome.height,
		width: railWidth,
		height: actionBar.y - (chrome.y + chrome.height)
	};
	const content = {
		x: tabs.x + tabs.width + gutter,
		y: chrome.y + chrome.height + gutter,
		width: viewport.width - railWidth - gutter * 2,
		height: activeTab === "log" ? hand.y - (chrome.y + chrome.height) - gutter * 2 : Math.round((actionBar.y - baseHandHeight - (chrome.y + chrome.height) - gutter * 2) * scale)
	};
	const tableWindow = {
		x: tabs.x + tabs.width,
		y: chrome.y + chrome.height,
		width: viewport.width - railWidth,
		height: hand.y - (chrome.y + chrome.height)
	};
	const on = (tab, rect = content) => activeTab === tab ? rect : null;
	const identityWidth = Math.round(content.width * .42);
	const me = on("me", {
		...content,
		width: identityWidth
	});
	const playArea = on("me", {
		...content,
		x: content.x + identityWidth + gutter,
		width: content.width - identityWidth - gutter - (options.reviewHandle ?? 0)
	});
	const pileWidth = Math.min(150, Math.round(content.width * .2));
	const encounter = on("enemies", {
		...content,
		width: pileWidth
	});
	const enemies = on("enemies", {
		...content,
		x: content.x + pileWidth + gutter,
		width: content.width - pileWidth - gutter
	});
	return {
		zones: {
			chrome,
			tabs,
			threat: on("threat"),
			enemies,
			me,
			playArea,
			team: options.playerCount > 1 ? on("team") : null,
			encounter,
			log: on("log"),
			hand,
			actionBar
		},
		tableWindow,
		contentHeight: content.y + content.height + gutter - tableWindow.y
	};
}
/**
* `Board - Long Table`: a villain band (schemes left, villain and minions
* center, encounter piles right), a player band (identity, play area, other
* heroes), then hand and action bar.
*/
function longTableZones(viewport, formFactor, options, fullViewport = viewport) {
	const gutter = GUTTER[formFactor];
	const chromeHeight = CHROME_HEIGHT[formFactor] + (options.chromeExtra ?? 0);
	const barHeight = actionBarHeight(formFactor);
	const grow = formFactor === "tabletLandscape" && options.villainBand?.tall === true ? Math.min(1, Math.max(0, options.villainBand.grow ?? 1)) : 0;
	const usualHandHeight = Math.min(viewport.height > 1100 ? Math.min(380, Math.round(viewport.height * .24)) : 220, Math.max(150, Math.round(viewport.height * .24)));
	const tallHandHeight = Math.max(120, Math.round(usualHandHeight * .65));
	const baseHandHeight = Math.round(usualHandHeight + (tallHandHeight - usualHandHeight) * grow);
	const scale = scaleOf(options);
	const handHeight = scaledHand(baseHandHeight, scale, viewport.height, .3);
	const chrome = {
		x: fullViewport.x,
		y: fullViewport.y,
		width: fullViewport.width,
		height: chromeHeight
	};
	const actionBar = {
		x: viewport.x,
		y: viewport.y + viewport.height - barHeight,
		width: viewport.width,
		height: barHeight
	};
	const hand = {
		x: viewport.x,
		y: actionBar.y - handHeight,
		width: viewport.width,
		height: handHeight
	};
	const tableTop = chrome.y + chrome.height + gutter;
	const tableHeight = Math.round((actionBar.y - baseHandHeight - tableTop - gutter) * scale);
	const tableWindow = {
		x: viewport.x,
		y: chrome.y + chrome.height,
		width: viewport.width,
		height: hand.y - (chrome.y + chrome.height)
	};
	const neutralFloor = options.neutralArea ? Math.min(Math.round(tableHeight * .6), 270) : 0;
	const compactRow = grow >= .5;
	const compactHeight = Math.min(96, Math.max(72, Math.round(tableHeight * .17)));
	const normalVillainHeight = Math.max(Math.round(tableHeight * .52), neutralFloor);
	const villainHeight = Math.round(normalVillainHeight + (tableHeight - compactHeight - gutter - normalVillainHeight) * grow);
	const playerTop = tableTop + villainHeight + gutter;
	const playerHeight = tableHeight - villainHeight - gutter;
	const left = viewport.x + gutter;
	const usable = viewport.width - gutter * 2;
	const encounterWidth = Math.round(Math.min(140, usable * .11));
	const schemesWidth = Math.round(usable * .3);
	const enemiesWidth = usable - schemesWidth - encounterWidth - gutter * 2;
	const teamWidth = options.playerCount > 1 ? Math.round(Math.min(260, usable * .2)) : 0;
	const normalIdentityWidth = Math.min(Math.max(Math.min(300, usable * .24), widePanelWidthFor(tableHeight - normalVillainHeight - gutter)), usable * .3);
	const identityWidth = Math.round(normalIdentityWidth + (Math.min(300, usable * .34) - normalIdentityWidth) * grow);
	const playAreaWidth = usable - identityWidth - teamWidth - gutter * (teamWidth > 0 ? 2 : 1);
	return {
		zones: {
			chrome,
			tabs: null,
			threat: {
				x: left,
				y: tableTop,
				width: schemesWidth,
				height: villainHeight
			},
			enemies: {
				x: left + schemesWidth + gutter,
				y: tableTop,
				width: enemiesWidth,
				height: villainHeight
			},
			encounter: {
				x: left + schemesWidth + enemiesWidth + gutter * 2,
				y: tableTop,
				width: encounterWidth,
				height: villainHeight
			},
			log: null,
			me: {
				x: left,
				y: playerTop,
				width: identityWidth,
				height: playerHeight
			},
			playArea: {
				x: left + identityWidth + gutter,
				y: playerTop,
				width: playAreaWidth,
				height: playerHeight
			},
			team: teamWidth > 0 ? {
				x: left + identityWidth + playAreaWidth + gutter * 2,
				y: playerTop,
				width: teamWidth,
				height: playerHeight
			} : null,
			hand,
			actionBar
		},
		tableWindow,
		contentHeight: tableTop + tableHeight + gutter - tableWindow.y,
		...compactRow ? { compactPlayerRow: true } : {}
	};
}
/**
* How much narrower a collapsed "spine" slot is than a full card in the same
* row, matched to `Board - Phone`'s own hand row (104px cards, 40px spines).
*/
var SPINE_WIDTH_RATIO = .38;
/**
* Card slots laid across a rect in one row, keeping `CARD_ASPECT`.
*
* By default a row that's too wide shrinks every card down to a readable
* floor and then overlaps rather than leaving the zone — used for the play
* area and minion rows, so they crowd the same way a real tabletop does when
* you run out of space in front of you.
*
* `options.fan` swaps that for `Board - Phone`'s hand: full-size cards for as
* many as fit, then the rest collapsed to "spine" slots, left-aligned and
* free to run past `bounds.width` rather than shrinking below a readable
* size — the design scrolls this row instead of crowding it (PLAN.md Phase 4,
* "the phone hand crowds at six cards"). `"expanded"` is the row's "Fan out"
* pill: every card stays full-size and none collapse, at the cost of an even
* longer scroll. Either way the scene owns turning the overflow into an
* actual scroll offset; this stays a pure layout, so "how wide is the whole
* row" and "which slots are collapsed" both stay testable without one.
*/
function cardRow(bounds, count, options = {}) {
	if (count <= 0) return [];
	const gap = options.gap ?? 6;
	const height = Math.min(bounds.height, options.maxHeight ?? bounds.height);
	const widthAtFullHeight = height * CARD_ASPECT;
	const needed = widthAtFullHeight * count + gap * (count - 1);
	if (options.fan && needed > bounds.width) return fannedRow(bounds, count, gap, height, widthAtFullHeight, options.fan === "expanded");
	const cardHeight = height * (needed <= bounds.width ? 1 : Math.max(.35, (bounds.width - gap * (count - 1)) / (widthAtFullHeight * count)));
	const cardWidth = cardHeight * CARD_ASPECT;
	const rowWidth = cardWidth * count + gap * (count - 1);
	const step = rowWidth <= bounds.width ? cardWidth + gap : (bounds.width - cardWidth) / Math.max(1, count - 1);
	const startX = rowWidth <= bounds.width && options.align !== "start" ? bounds.x + (bounds.width - rowWidth) / 2 : bounds.x;
	return Array.from({ length: count }, (_unused, index) => ({
		x: startX + step * index,
		y: bounds.y + (bounds.height - cardHeight) / 2,
		width: cardWidth,
		height: cardHeight,
		kind: "full"
	}));
}
/**
* A row of minion tiles, or, above Fit to screen (`cardScale` > 1), a grid of rows when a single row is limited by the
* area's width and a grid gives clearly bigger tiles (four minions on a phone: one row is four 80px tiles under a table
* that scrolls a screen tall). Each row after the first leaves `rowExtra` more than the gap, for the chips that hang
* above a tile. At Fit to screen it is exactly `cardRow`.
*/
function minionSlots(area, count, cardScale, gap, rowExtra) {
	const single = cardRow(area, count, {
		gap,
		maxHeight: area.height
	});
	if (cardScale <= 1 || count < 2 || single.length === 0) return single;
	let best = null;
	for (let rows = 2; rows <= Math.min(count, 3); rows++) {
		const cols = Math.ceil(count / rows);
		const slotHeight = (area.height - (rows - 1) * (gap + rowExtra)) / rows;
		const height = Math.min(slotHeight, (area.width - (cols - 1) * gap) / cols / CARD_ASPECT);
		if (height > 0 && (!best || height > best.height)) best = {
			rows,
			cols,
			height
		};
	}
	if (!best || best.height < single[0].height * 1.2) return single;
	const width = best.height * CARD_ASPECT;
	const used = best.rows * best.height + (best.rows - 1) * (gap + rowExtra);
	const top = area.y + (area.height - used) / 2;
	return Array.from({ length: count }, (_unused, index) => {
		const row = Math.floor(index / best.cols);
		const inRow = row === best.rows - 1 ? count - best.cols * row : best.cols;
		const rowWidth = inRow * width + (inRow - 1) * gap;
		return {
			x: area.x + (area.width - rowWidth) / 2 + (index - row * best.cols) * (width + gap),
			y: top + row * (best.height + gap + rowExtra),
			width,
			height: best.height,
			kind: "full"
		};
	});
}
/**
* Card slots for a choice sheet: one row while the cards stay a readable, tappable size, otherwise a grid. A single
* row of six on a phone overlaps its cards into slivers (QA C9, B-2); a 3x2 grid keeps each one whole and under a
* thumb. Picks whichever of the row and the grids gives the larger card, so a wide sheet keeps its row.
*/
function cardChoiceSlots(bounds, count, options = {}) {
	if (count <= 0) return [];
	const gap = options.gap ?? 6;
	const row = cardRow(bounds, count, { gap });
	const rowWidth = row[0]?.width ?? 0;
	const overlaps = count > 1 && row.length > 1 && row[1].x - row[0].x < row[0].width + gap - .5;
	let best = {
		cols: count,
		rows: 1,
		width: overlaps ? Math.max(0, row[1].x - row[0].x - gap) : rowWidth
	};
	if (overlaps) for (let cols = 1; cols < count; cols++) {
		const rows = Math.ceil(count / cols);
		const width = Math.min((bounds.width - gap * (cols - 1)) / cols, (bounds.height - gap * (rows - 1)) / rows * CARD_ASPECT);
		if (width > best.width + .5) best = {
			cols,
			rows,
			width
		};
	}
	if (best.rows === 1) return row;
	const height = best.width / CARD_ASPECT;
	const gridHeight = height * best.rows + gap * (best.rows - 1);
	const top = bounds.y + (bounds.height - gridHeight) / 2;
	return Array.from({ length: count }, (_unused, index) => {
		const r = Math.floor(index / best.cols);
		const inRow = Math.min(best.cols, count - r * best.cols);
		const rowWidth = best.width * inRow + gap * (inRow - 1);
		return {
			x: bounds.x + (bounds.width - rowWidth) / 2 + (index - r * best.cols) * (best.width + gap),
			y: top + r * (height + gap),
			width: best.width,
			height,
			kind: "full"
		};
	});
}
/**
* As many full-size cards as fit at the row's own height, then the remainder
* as spines, both left-aligned starting at `bounds.x` and never shrunk or
* overlapped — the row's true width may exceed `bounds.width`, which is the
* point: the scene clips or scrolls to it rather than this function lying
* about how much room the hand actually needs. `expanded` forces every card
* to stay full-size instead of collapsing whatever doesn't fit.
*/
function fannedRow(bounds, count, gap, cardHeight, cardWidth, expanded) {
	const capacity = expanded ? count : Math.max(1, Math.floor((bounds.width + gap) / (cardWidth + gap)));
	const fullCount = Math.min(count, capacity);
	const spineWidth = Math.round(cardWidth * SPINE_WIDTH_RATIO);
	const y = bounds.y + (bounds.height - cardHeight) / 2;
	const slots = [];
	let x = bounds.x;
	for (let index = 0; index < fullCount; index += 1) {
		slots.push({
			x,
			y,
			width: cardWidth,
			height: cardHeight,
			kind: "full"
		});
		x += cardWidth + gap;
	}
	for (let index = fullCount; index < count; index += 1) {
		slots.push({
			x,
			y,
			width: spineWidth,
			height: cardHeight,
			kind: "spine"
		});
		x += spineWidth + gap;
	}
	return slots;
}
var BADGE_GAP = 6;
/** Below this a starburst stops reading as one. Layout shrinks toward it, never past. */
var BADGE_FLOOR = 12;
/** Badges are kept at least this big while the HP plate can still shrink to make room (`statBlockLayout`). */
var BADGE_COMFORT = 30;
/** The gap between neighboring badges of `size`: wider below `BADGE_COMFORT`, where the name ribbon outgrows the burst. */
var badgeGap = (size) => BADGE_GAP + Math.max(0, BADGE_COMFORT - size);
/** The ink ribbon carrying a badge's stat name. */
var ribbonHeight = (size) => Math.max(9, Math.round(size * .3));
/** How far a badge reaches above and below its starburst's center, ribbon included. */
function badgeExtent(size) {
	return {
		above: size / 2,
		below: size * .34 + ribbonHeight(size)
	};
}
/**
* Stats for a wide panel (an identity, the villain): badges in a row, the HP
* plate full-width under them, the whole block pinned to the bottom of `rect`.
*
* Badges share the width evenly up to `BADGE_MAX`, so three hero stats in a
* ~110px column come out around 34px each — larger than the old 17px numbers
* in 25px boxes, whose labels overlapped into "TH|AT|DE".
*
* The badge size also shrinks toward `BADGE_FLOOR` when `rect.height` can't
* hold a `BADGE_MAX` row plus the HP plate — `cardStatColumn` already does
* this for a card-shaped panel. Without it, a caller passing the panel's
* *full* column height (rather than what's left under the name/subtitle it
* already drew) got a badge row bottom-pinned so tall it started above where
* the header text ended: the villain panel's fixed 128px height gave a
* two-stat row + HP plate no room to sit under "Villain · Stage II" without
* the badges being drawn — later, and so on top — right over it.
*/
function statBlockLayout(rect, count, withHp) {
	const stacked = stackedStatBlock(rect, count, withHp);
	if (count > 0 && withHp && (stacked.badges[0]?.size ?? 0) < BADGE_COMFORT) {
		const inline = inlineStatBlock(rect, count);
		if (inline && (inline.badges[0]?.size ?? 0) > (stacked.badges[0]?.size ?? 0)) return inline;
	}
	return stacked;
}
/**
* Badges in a row with the HP plate to their right, bottom-aligned in `rect`. Null when no badge size above the
* floor fits both the height and the width the plate needs.
*/
function inlineStatBlock(rect, count) {
	const rowWidthAt = (candidate) => count * candidate + badgeGap(candidate) * Math.max(0, count - 1);
	const heightAt = (candidate) => {
		const { above, below } = badgeExtent(candidate);
		return Math.ceil(above + below);
	};
	let size = 38;
	while (size > BADGE_FLOOR && (heightAt(size) > rect.height || rowWidthAt(size) + BADGE_GAP + 72 > rect.width)) size -= 1;
	if (heightAt(size) > rect.height || rowWidthAt(size) + BADGE_GAP + 72 > rect.width) return null;
	const { above } = badgeExtent(size);
	const rowHeight = heightAt(size);
	const top = rect.y + rect.height - rowHeight;
	const gap = badgeGap(size);
	const rowWidth = rowWidthAt(size);
	const hpHeight = Math.min(rowHeight, Math.max(24, Math.min(36, Math.round(size * 1.05))));
	const hpX = rect.x + rowWidth + BADGE_GAP + 2;
	return {
		badges: Array.from({ length: count }, (_unused, index) => ({
			cx: rect.x + size / 2 + index * (size + gap),
			cy: top + above,
			size
		})),
		hp: {
			x: hpX,
			y: top + rowHeight - hpHeight,
			width: rect.x + rect.width - hpX,
			height: hpHeight
		},
		height: rowHeight,
		top
	};
}
function stackedStatBlock(rect, count, withHp) {
	const roomyHp = withHp ? Math.max(24, Math.min(38, Math.round(rect.width * .26))) : 0;
	const widthLimited = count > 0 ? Math.max(BADGE_FLOOR, Math.min(46, Math.floor((rect.width - BADGE_GAP * (count - 1)) / count))) : 0;
	const requiredHeight = (candidate, hp) => {
		if (count === 0) return hp;
		const { above, below } = badgeExtent(candidate);
		return Math.ceil(above + below) + (withHp ? BADGE_GAP : 0) + hp;
	};
	const hpHeight = requiredHeight(Math.min(widthLimited, BADGE_COMFORT), roomyHp) <= rect.height ? roomyHp : withHp ? 24 : 0;
	let size = widthLimited;
	const rowWidthAt = (candidate) => count * candidate + badgeGap(candidate) * Math.max(0, count - 1);
	while (size > BADGE_FLOOR && (requiredHeight(size, hpHeight) > rect.height || rowWidthAt(size) > rect.width)) size -= 1;
	const gap = badgeGap(size);
	const { above, below } = badgeExtent(size);
	const rowHeight = count > 0 ? Math.ceil(above + below) : 0;
	const hpGap = withHp && count > 0 ? BADGE_GAP : 0;
	const height = rowHeight + hpGap + hpHeight;
	const top = Math.max(rect.y, rect.y + rect.height - height);
	const rowWidth = rowWidthAt(size);
	const startX = rect.x + (rect.width - rowWidth) / 2;
	return {
		badges: Array.from({ length: count }, (_unused, index) => ({
			cx: startX + size / 2 + index * (size + gap),
			cy: top + above,
			size
		})),
		hp: withHp ? {
			x: rect.x,
			y: top + rowHeight + hpGap,
			width: rect.width,
			height: hpHeight
		} : null,
		height,
		top
	};
}
/**
* Stats for a card-shaped panel (an ally, a minion): badges stacked down the
* left edge, where the printed card puts its own stat icons, and the HP plate
* along the foot.
*
* Over the printed icons on purpose. The scan still shows the *base* numbers;
* an opaque badge in the same spot replaces a stale printed value with the
* live one instead of leaving two numbers for one stat. A short card shrinks
* its badges until the stack clears the HP plate, rather than overrunning it.
*
* Given the stats' `labels`, the whole printed `card` as its scan is drawn (overhang included) and the `face` it shows
* in (strips and all), an ally's or a minion's
* badges sit on the printed bursts themselves and scale with the card (`printedStatSlots`, issue #935), so the printed
* consequential damage under each stat stays in sight at any card size; otherwise, or when that does not fit above
* the strips, they stack down from the top as before.
*/
function cardStatColumn(inner, count, withHp, printed) {
	const hpFloor = inner.height >= 100 ? 20 : 14;
	const hpHeight = withHp ? Math.max(hpFloor, Math.min(28, Math.round(inner.height * .13))) : 0;
	const hpTop = inner.y + inner.height - hpHeight;
	const hp = withHp ? {
		x: inner.x,
		y: hpTop,
		width: inner.width,
		height: hpHeight
	} : null;
	const onPrint = printed ? printedStatSlots(printed.card, printed.face, printed.labels, withHp ? hpTop - 4 : hpTop) : null;
	if (onPrint && onPrint.length === count) {
		const top = Math.min(...onPrint.map((slot) => slot.cy - badgeExtent(slot.size).above));
		return {
			badges: onPrint,
			hp,
			height: inner.y + inner.height - top,
			top
		};
	}
	const startTop = inner.y + Math.round(inner.height * .18);
	const bottom = withHp ? hpTop - 4 : inner.y + inner.height;
	const room = Math.max(0, bottom - startTop);
	const stack = (size) => {
		const { above, below } = badgeExtent(size);
		return count * (above + below) + Math.max(0, count - 1) * 3;
	};
	let size = count > 0 ? Math.max(BADGE_FLOOR, Math.min(46, Math.round(inner.width * .3))) : 0;
	while (size > BADGE_FLOOR && stack(size) > room) size -= 1;
	const { above, below } = badgeExtent(size);
	const cx = inner.x + size / 2 + 2;
	return {
		badges: Array.from({ length: count }, (_unused, index) => ({
			cx,
			cy: startTop + above + index * (above + below + 3),
			size
		})),
		hp,
		height: inner.y + inner.height - startTop,
		top: startTop
	};
}
/**
* Whether a character panel `height` tall draws its numbers as badges. A shorter one (a one-line row) collapsed them
* into an unreadable dot, so it says them in words instead (`statWords`).
*/
var panelHasBadges = (height) => height >= 48;
/**
* Where a card prints its stat bursts, as fractions of the card face, measured on the scans (issue #935): the
* column's center, and each stat's burst center. An ally prints THW over ATK, with its consequential damage icon under
* each name; a minion (and a villain stage, Rhino's measured the same) prints SCH over ATK.
*/
var PRINTED_STAT_X = .1;
/**
* `badge` is a badge's starburst against the card face's width: big enough to hide the printed number and, with its
* ribbon, the stat's printed name; short enough to end above an ally's consequential damage icon under that name, and
* for a minion, whose stats sit closer together, to clear the next stat down.
*/
var PRINTED_STAT_COLUMNS = [{
	ys: {
		THW: .235,
		ATK: .444
	},
	badge: .17
}, {
	ys: {
		SCH: .222,
		ATK: .347
	},
	badge: .15
}];
/** The narrowest a badge's ribbon is drawn: a three-letter stat name at the smallest caption size, plus its margin. */
var RIBBON_MIN_WIDTH = 32;
/**
* Badge slots over a card's printed stats, in `labels` order, or null when the card does not print these stats in a
* known column (a card-shaped identity) or a badge would run past `bottom` (the HP plate, the strips above it).
*
* The fractions are taken against `card`, the whole printed card where `drawArt` put it: a "cover" fit can overhang
* the visible `face` on one axis, cropped off-center vertically, so the caller passes the drawn image's own bounds.
*/
function printedStatSlots(card, face, labels, bottom) {
	const column = PRINTED_STAT_COLUMNS.find(({ ys }) => labels.length === Object.keys(ys).length && labels.every((label) => ys[label] !== void 0));
	if (!column || card.width <= 0 || card.height <= 0) return null;
	const { x: left, y: top, width, height } = card;
	const size = Math.max(BADGE_FLOOR, Math.round(width * column.badge));
	const { above, below } = badgeExtent(size);
	const slots = labels.map((label) => ({
		cx: left + width * PRINTED_STAT_X,
		cy: top + height * column.ys[label],
		size
	}));
	const halfWidth = Math.max(size, RIBBON_MIN_WIDTH) / 2;
	const inside = slots.every((slot) => slot.cy - above >= face.y && slot.cy + below <= bottom && slot.cx - halfWidth >= face.x && slot.cx + halfWidth <= face.x + face.width);
	const centers = slots.map((slot) => slot.cy).sort((a, b) => a - b);
	const apart = centers.every((cy, index) => index === 0 || cy - centers[index - 1] >= above + below);
	return inside && apart ? slots : null;
}
export { rectsOverlap as _, REPLAY_BAR_TOP_RESERVE as a, statBlockLayout as b, cardRow as c, formFactorFor as d, isTabbed as f, promptRowHeight as g, panelShape as h, REPLAY_BAR_HEIGHT as i, cardStatColumn as l, panelHasBadges as m, CHROME_HEIGHT as n, boardLayout as o, minionSlots as p, PHONE_RAIL_TABS as r, cardChoiceSlots as s, CARD_ASPECT as t, contentSlotHeights as u, ribbonHeight as v, scrollLayout as y };
