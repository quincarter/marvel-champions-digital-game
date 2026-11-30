var BASE_MAIN_HEIGHT = 92;
var BASE_MAIN_MAX_HEIGHT = 150;
var BASE_MAIN_COMPACT = 72;
var BASE_SIDE_HEIGHT = 52;
var BASE_SIDE_MAX_HEIGHT = 80;
/** How much of a next side scheme the scrolling viewport has to show, below the first, for it to read as a list. */
var PEEK_HEIGHT = 20;
/** The scrolling viewport stops this far above the panel's bottom edge. */
var VIEWPORT_EDGE = 4;
/** Under pinned rows the viewport starts this far below them, so a scrolled row is cut close to the pinned one. */
var VIEWPORT_TOP_INSET = 2;
var sum = (values) => values.reduce((total, value) => total + value, 0);
function schemeListLayout(rect, input) {
	const { mains, sides, tabbed } = input;
	const k = Math.max(1, input.scale ?? 1);
	const extra = input.mainExtra ?? 0;
	const MAIN_SCHEME_HEIGHT = Math.round(BASE_MAIN_HEIGHT * k) + extra;
	const MAIN_SCHEME_MAX_HEIGHT = Math.max(MAIN_SCHEME_HEIGHT, Math.round(Math.max(BASE_MAIN_MAX_HEIGHT * k, Math.min(240 * k, (rect.height - 20) * .36))));
	const MAIN_COMPACT_HEIGHT = Math.round(BASE_MAIN_COMPACT * k);
	const SIDE_SCHEME_HEIGHT = Math.round(BASE_SIDE_HEIGHT * k);
	const SIDE_SCHEME_MAX_HEIGHT = Math.round(BASE_SIDE_MAX_HEIGHT * k);
	const pad = 10;
	const gap = 6;
	const x = rect.x + pad;
	const width = rect.width - 20;
	const inner = rect.height - 20;
	const total = mains + sides;
	const gaps = gap * Math.max(0, total - 1);
	const rowRect = (y, height) => ({
		x,
		y,
		width,
		height
	});
	const fitsAt = (mainHeight) => mains * mainHeight + sides * SIDE_SCHEME_HEIGHT + gaps <= inner;
	const fitMain = fitsAt(MAIN_SCHEME_HEIGHT) ? MAIN_SCHEME_HEIGHT : fitsAt(MAIN_COMPACT_HEIGHT) ? MAIN_COMPACT_HEIGHT : 0;
	if (fitMain > 0) {
		const available = inner - gaps;
		const mainHeight = tabbed || fitMain !== MAIN_SCHEME_HEIGHT ? fitMain : Math.max(MAIN_SCHEME_HEIGHT, Math.min(MAIN_SCHEME_MAX_HEIGHT, (available - sides * SIDE_SCHEME_HEIGHT) / mains));
		const sideHeight = tabbed || sides === 0 ? SIDE_SCHEME_HEIGHT : Math.max(SIDE_SCHEME_HEIGHT, Math.min(SIDE_SCHEME_MAX_HEIGHT, Math.floor((available - mainHeight * mains) / sides)));
		const rows = [];
		let y = rect.y + pad;
		for (let index = 0; index < total; index++) {
			const kind = index < mains ? "main" : "side";
			const height = kind === "main" ? mainHeight : sideHeight;
			rows.push({
				index,
				kind,
				pinned: true,
				rect: rowRect(y, height),
				scrollIndex: -1
			});
			y += height + gap;
		}
		return {
			rows,
			viewport: null,
			heights: [],
			scrolls: false
		};
	}
	const bottom = rect.y + rect.height - VIEWPORT_EDGE;
	const pinnedEndAt = (mainHeight) => rect.y + pad + mains * mainHeight + gap * Math.max(0, mains - 1);
	const roomAt = (mainHeight) => bottom - (pinnedEndAt(mainHeight) + gap);
	const pinnedMain = roomAt(MAIN_SCHEME_HEIGHT) >= 2 * SIDE_SCHEME_HEIGHT + gap + PEEK_HEIGHT ? MAIN_SCHEME_HEIGHT : MAIN_COMPACT_HEIGHT;
	const pinnedEnd = pinnedEndAt(pinnedMain);
	const pinMains = sides > 0 && roomAt(pinnedMain) >= SIDE_SCHEME_HEIGHT + PEEK_HEIGHT;
	const rows = [];
	let viewport;
	let scrolling;
	let firstTop;
	if (pinMains) {
		let y = rect.y + pad;
		for (let index = 0; index < mains; index++) {
			rows.push({
				index,
				kind: "main",
				pinned: true,
				rect: rowRect(y, pinnedMain),
				scrollIndex: -1
			});
			y += pinnedMain + gap;
		}
		const top = pinnedEnd + VIEWPORT_TOP_INSET;
		viewport = {
			x: rect.x + 1,
			y: top,
			width: rect.width - 2,
			height: bottom - top
		};
		scrolling = Array.from({ length: sides }, (_unused, at) => mains + at);
		firstTop = pinnedEnd + gap;
	} else {
		viewport = {
			x: rect.x + 1,
			y: rect.y + VIEWPORT_EDGE,
			width: rect.width - 2,
			height: rect.height - 8
		};
		scrolling = Array.from({ length: total }, (_unused, at) => at);
		firstTop = rect.y + pad;
	}
	const heights = [];
	let y = firstTop;
	scrolling.forEach((index, at) => {
		const kind = index < mains ? "main" : "side";
		const height = kind === "main" ? MAIN_COMPACT_HEIGHT : SIDE_SCHEME_HEIGHT;
		rows.push({
			index,
			kind,
			pinned: false,
			rect: rowRect(y, height),
			scrollIndex: at
		});
		const lead = at === 0 ? firstTop - viewport.y : 0;
		const trail = at === scrolling.length - 1 ? 6 : gap;
		heights.push(lead + height + trail);
		y += height + gap;
	});
	return {
		rows,
		viewport,
		heights,
		scrolls: sum(heights) > viewport.height
	};
}
/** A scheme card's height over its width: the printed card is sideways, 3.5 wide by 2.5 tall. */
var SCHEME_CARD_ASPECT = 2.5 / 3.5;
/** The frame inset around the card and the gap and rule between it and the text column (`schemes.ts`). */
var LARGE_ART_INSET = 3;
/** How much of the next large scheme shows under a whole one. */
var LARGE_PEEK_HEIGHT = 36;
var LARGE_BESIDE_GUTTER = 22;
/**
* The Large schemes setting's rows (the owner, 2026-11-17, from a player's request): every scheme, main and side alike,
* drawn as a large card the way the hover popover shows it, without hovering. The table's own layout never changes for
* it, so the table never scrolls: each row is sized so one whole row fits the panel, and when they don't all fit the
* list scrolls inside the panel, mains first (nothing is pinned, since a pinned large main scheme would leave no room).
*
* The card goes beside the text column where that gives the larger card, else above the text.
*/
function largeSchemeListLayout(rect, input) {
	const pad = 10;
	const gap = 6;
	const width = rect.width - 20;
	const inner = rect.height - 20;
	const info = 52 + (input.infoExtra ?? 0);
	const inset = 6;
	const total = input.mains + input.sides;
	const room = total > 1 ? inner - gap - LARGE_PEEK_HEIGHT : inner;
	const besideWidth = Math.max(0, Math.min((room - inset) / SCHEME_CARD_ASPECT, width - LARGE_BESIDE_GUTTER - 170));
	const aboveWidth = Math.max(0, Math.min(width - inset, (room - inset - info) / SCHEME_CARD_ASPECT));
	const mode = besideWidth >= aboveWidth ? "beside" : "above";
	const cardWidth = Math.floor(Math.min(560, mode === "beside" ? besideWidth : aboveWidth));
	const cardHeight = Math.round(cardWidth * SCHEME_CARD_ASPECT);
	const rowHeight = mode === "beside" ? cardHeight + inset : cardHeight + inset + info;
	const shape = {
		mode,
		cardWidth
	};
	const x = rect.x + pad;
	const rows = [];
	if (total * rowHeight + gap * Math.max(0, total - 1) <= inner) {
		let y = rect.y + pad;
		for (let index = 0; index < total; index++) {
			const kind = index < input.mains ? "main" : "side";
			rows.push({
				index,
				kind,
				pinned: true,
				rect: {
					x,
					y,
					width,
					height: rowHeight
				},
				scrollIndex: -1
			});
			y += rowHeight + gap;
		}
		return {
			rows,
			viewport: null,
			heights: [],
			scrolls: false,
			shape
		};
	}
	const viewport = {
		x: rect.x + 1,
		y: rect.y + VIEWPORT_EDGE,
		width: rect.width - 2,
		height: rect.height - 8
	};
	const firstTop = rect.y + pad;
	const heights = [];
	let y = firstTop;
	for (let index = 0; index < total; index++) {
		const kind = index < input.mains ? "main" : "side";
		rows.push({
			index,
			kind,
			pinned: false,
			rect: {
				x,
				y,
				width,
				height: rowHeight
			},
			scrollIndex: index
		});
		const lead = index === 0 ? firstTop - viewport.y : 0;
		const trail = index === total - 1 ? 6 : gap;
		heights.push(lead + rowHeight + trail);
		y += rowHeight + gap;
	}
	return {
		rows,
		viewport,
		heights,
		scrolls: sum(heights) > viewport.height,
		shape
	};
}
/** Each card further back is this much narrower on each side, so the stack reads as a deck seen from the front. */
var STACK_INSET_STEP = 8;
/**
* The Stack schemes setting (Quin, 2026-11-18): every scheme in play stacked in the panel like a deck, the front one a
* large card (`largeSchemeListLayout`'s single row) and up to `STACK_MAX_BEHIND` more behind it, each showing its name
* band above the card in front. Nothing scrolls: the stack always fits the panel.
*/
function schemeStackLayout(rect, count, infoExtra = 0) {
	const pad = 10;
	const header = {
		x: rect.x + pad,
		y: rect.y + pad - 4,
		width: rect.width - 20,
		height: 30
	};
	const behindCount = Math.max(0, Math.min(3, count - 1));
	const top = header.y + header.height + 2 + behindCount * 22;
	const single = largeSchemeListLayout({
		x: rect.x,
		y: top - pad,
		width: rect.width,
		height: rect.y + rect.height - (top - pad)
	}, {
		mains: 1,
		sides: 0,
		infoExtra
	});
	const frontRect = single.rows[0].rect;
	const art = schemeRowGeometry(frontRect, 0, single.shape).art;
	const behind = Array.from({ length: art ? behindCount : 0 }, (_unused, at) => {
		const depth = at + 1;
		const inset = Math.min(depth * STACK_INSET_STEP, art.width / 4);
		const card = {
			x: art.x + inset,
			y: art.y - depth * 22,
			width: art.width - inset * 2,
			height: art.height
		};
		return {
			card,
			peek: {
				...card,
				height: 22
			}
		};
	});
	return {
		header,
		front: {
			rect: frontRect,
			shape: single.shape
		},
		behind
	};
}
/** The order the stack draws in from the scheme at the front: that one, then the rest in play order, wrapping around. */
function stackOrder(items, frontIndex) {
	if (items.length === 0) return [];
	const front = (frontIndex % items.length + items.length) % items.length;
	return [...items.slice(front), ...items.slice(0, front)];
}
/**
* Where a scheme row's card and its text go: the card in a column on the left (the usual row, and a large "beside"
* row) or across the top (a large "above" row), and the text, the notes and the meter in what is left.
* `art` is null for a row too narrow for a card.
*/
function schemeRowGeometry(rect, artWidth, large = null) {
	if (large?.mode === "above") {
		const cardHeight = Math.round(large.cardWidth * SCHEME_CARD_ASPECT);
		const art = {
			x: rect.x + Math.max(LARGE_ART_INSET, Math.round((rect.width - large.cardWidth) / 2)),
			y: rect.y + LARGE_ART_INSET,
			width: large.cardWidth,
			height: cardHeight
		};
		const top = art.y + art.height + 3;
		return {
			art,
			text: {
				x: rect.x + 8,
				y: top,
				width: rect.width - 16,
				height: rect.y + rect.height - top
			},
			above: true
		};
	}
	const width = large ? large.cardWidth : artWidth;
	const art = width > 0 ? {
		x: rect.x + LARGE_ART_INSET,
		y: rect.y + LARGE_ART_INSET,
		width,
		height: rect.height - 6
	} : null;
	const left = rect.x + 8 + (width > 0 ? width + 6 : 0);
	return {
		art,
		text: {
			x: left,
			y: rect.y,
			width: rect.x + rect.width - 8 - left,
			height: rect.height
		},
		above: false
	};
}
/** How far apart hidden rows' strips are, as a share of how far apart the rows are: keeps them in the list's order. */
var OFFSCREEN_ORDER_SCALE = .05;
/**
* Where a scrolling scheme row is a pad and keyboard focus stop: its visible slice, or, scrolled wholly out of view, a
* thin strip just outside the viewport's edge it lies past (`OFFSCREEN_FOCUS_STRIP`), so the D-pad can still move to it;
* focus landing there scrolls it into view (`schemes.ts`). Outside, not on, the edge: a row with a 1px sliver showing
* has its centre there, and the D-pad only moves to a stop whose centre is past the current one's (review on #834).
* A row's tap rect stays its visible slice only.
*/
function focusSliceOf(rect, offset, viewport) {
	const slice = visibleSlice(rect, offset, viewport);
	if (slice) return slice;
	const top = rect.y - offset;
	const bottom = viewport.y + viewport.height;
	if (top >= bottom) return {
		x: rect.x,
		y: bottom + (top - bottom) * OFFSCREEN_ORDER_SCALE,
		width: rect.width,
		height: 4
	};
	const gap = viewport.y - (top + rect.height);
	const y = viewport.y - 4 - gap * OFFSCREEN_ORDER_SCALE;
	return {
		x: rect.x,
		y,
		width: rect.width,
		height: 4
	};
}
/** `rect` as it is drawn with the list scrolled by `offset`, clipped to `viewport`; null when none of it shows. */
function visibleSlice(rect, offset, viewport) {
	const top = Math.max(rect.y - offset, viewport.y);
	const bottom = Math.min(rect.y - offset + rect.height, viewport.y + viewport.height);
	return bottom > top ? {
		x: rect.x,
		y: top,
		width: rect.width,
		height: bottom - top
	} : null;
}
/** Whether `rect`, drawn with the list scrolled by `offset`, lies wholly inside `viewport`. */
function fullyVisible(rect, offset, viewport) {
	return rect.y - offset >= viewport.y - .5 && rect.y - offset + rect.height <= viewport.y + viewport.height + .5;
}
export { schemeListLayout as a, stackOrder as c, largeSchemeListLayout as i, visibleSlice as l, focusSliceOf as n, schemeRowGeometry as o, fullyVisible as r, schemeStackLayout as s, SCHEME_CARD_ASPECT as t };
