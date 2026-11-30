import { i as t } from "./translate-7QrPtBxA.js";
import { d as hit } from "./tokens-73oS1jOt.js";
import { f as isTabbed, n as CHROME_HEIGHT } from "./layout-DGbpO-ga.js";
// src/view/peek-banner.ts
/**
* The compact PEEK AT TABLE banner shared by the full-screen decision sheet (`view/choice-peek.ts`) and the villain
* phase's own peek (`scenes/villain-phase.ts`), issue #329: on a phone the old banner (88 to 112 px tall) covered the
* main scheme or the first enemy. Now it is one line (a short question and BACK) with a small control that flips it
* between the top and the bottom of the free band, and the chosen edge is kept for the session so both banners sit
* where the player last put them.
*
* Pure: the scenes draw into these rectangles. The default edge is the bottom: on a tabbed board (phone, tablet in
* portrait) the main scheme and the enemy list both start at the top of the tab, and the foot only ever holds the hand.
*/
var PAD = 4;
var GAP = 8;
/** One line of question and a full-size control, so no taller than a touch target and its padding. */
var PEEK_BANNER_HEIGHT = hit.target + 8;
/** The seat row's height under the question line, when the banner offers seats. */
var PEEK_SEAT_ROW_HEIGHT = hit.target + PAD;
var edge = "bottom";
/** The edge the player last put the peek banner on (this session; the default is the bottom). */
function peekEdge() {
	return edge;
}
/** MOVE's action: the other edge, remembered. */
function flipPeekEdge() {
	edge = edge === "top" ? "bottom" : "top";
	return edge;
}
/** MOVE's label names where the banner goes, in words and an arrow (never the arrow alone). */
function peekMoveLabel(current) {
	return current === "bottom" ? t("peek.top") : t("peek.bottom");
}
/** The top of the free band on a full-screen sheet: under the title bar, and under the tab rail where the board has one. */
function peekTopClear(formFactor) {
	const rail = isTabbed(formFactor) && formFactor !== "phoneLandscape" ? hit.target : 0;
	return CHROME_HEIGHT[formFactor] + rail + 4;
}
/**
* The banner pinned to `edge` of `area` (the band it may use: under the title bar and tab rail at the top, above
* whatever must stay clear at the bottom), at most `maxWidth` wide, centered.
*/
function peekBannerLayout(area, edgeOf, phone, maxWidth = 720, seatCount = 0) {
	const width = Math.min(area.width, maxWidth);
	const x = area.x + (area.width - width) / 2;
	const seatRow = seatCount > 1 ? PEEK_SEAT_ROW_HEIGHT : 0;
	const height = Math.min(PEEK_BANNER_HEIGHT + seatRow, area.height);
	const lineHeight = Math.max(0, height - seatRow);
	const banner = {
		x,
		y: edgeOf === "top" ? area.y : area.y + area.height - height,
		width,
		height
	};
	const buttonHeight = Math.max(0, lineHeight - 8);
	const backWidth = phone ? 80 : 120;
	const moveWidth = phone ? 76 : 100;
	const y = banner.y + (lineHeight - buttonHeight) / 2;
	const back = {
		x: banner.x + banner.width - PAD - backWidth,
		y,
		width: backWidth,
		height: buttonHeight
	};
	const move = {
		x: back.x - GAP / 2 - moveWidth,
		y,
		width: moveWidth,
		height: buttonHeight
	};
	const textX = banner.x + GAP + 2;
	const text = {
		x: textX,
		y: banner.y,
		width: Math.max(0, move.x - GAP - textX),
		height: lineHeight
	};
	const seats = [];
	if (seatRow > 0) {
		const rowX = banner.x + PAD;
		const seatWidth = (banner.width - 8 - GAP / 2 * (seatCount - 1)) / seatCount;
		const seatY = banner.y + lineHeight;
		const seatHeight = Math.max(0, height - lineHeight - PAD);
		for (let index = 0; index < seatCount; index++) seats.push({
			x: rowX + index * (seatWidth + GAP / 2),
			y: seatY,
			width: seatWidth,
			height: seatHeight
		});
	}
	return {
		edge: edgeOf,
		banner,
		text,
		move,
		back,
		seats
	};
}
export { peekTopClear as a, peekMoveLabel as i, peekBannerLayout as n, peekEdge as r, flipPeekEdge as t };
