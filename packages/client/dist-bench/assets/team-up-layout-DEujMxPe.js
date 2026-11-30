// src/view/team-up-layout.ts
var SPLASH_GAP = 10;
/** Banner height above the picture: tall enough for the title's type at desktop and phone widths. */
var SPLASH_TITLE_HEIGHT = 40;
/**
* The whole picture, contained (never cropped) in the viewport's height, with the title banner above it, the pair
* centered as one block. A wide window is height-limited (the picture is portrait), a narrow phone width-limited.
*/
function splashLayout(viewport, image) {
	const maxWidth = Math.max(1, viewport.width - 24);
	const maxHeight = Math.max(1, viewport.height - 24 - SPLASH_TITLE_HEIGHT - SPLASH_GAP);
	const scale = Math.min(maxWidth / image.width, maxHeight / image.height);
	const width = Math.round(image.width * scale);
	const height = Math.round(image.height * scale);
	const blockHeight = 50 + height;
	const top = Math.round((viewport.height - blockHeight) / 2);
	const x = Math.round((viewport.width - width) / 2);
	const titleWidth = Math.max(width, Math.min(maxWidth, 360));
	return {
		title: {
			x: Math.round((viewport.width - titleWidth) / 2),
			y: top,
			width: titleWidth,
			height: SPLASH_TITLE_HEIGHT
		},
		picture: {
			x,
			y: top + SPLASH_TITLE_HEIGHT + SPLASH_GAP,
			width,
			height
		}
	};
}
/** Ring diameters: on the phone's tabbed board and on the wider table. */
var RING_DIAMETER = {
	phone: 48,
	desktop: 64
};
var RING_GAP = 6;
var ringDiameterFor = (tabbed) => tabbed ? RING_DIAMETER.phone : RING_DIAMETER.desktop;
/** The smallest ring worth drawing; a gap shorter than this is not a gap. */
var MIN_RING = 32;
/**
* Rings in the free space of an identity panel's text column: below the name, tags and ability line and above the
* stats and HP plate (which are pinned to the foot), right-aligned to the column with the first against its edge and
* any others to its left while the width allows. They shrink to the gap's height (never under `MIN_RING`), and are
* centered in it. That space is empty at every panel shape, and a ring there covers no stat, HP or form label.
*/
function columnRings(free, keys, diameter) {
	const d = Math.max(MIN_RING, Math.min(diameter, free.height));
	const radius = d / 2;
	const fit = Math.max(1, Math.floor((free.width + RING_GAP) / (d + RING_GAP)));
	return keys.slice(0, Math.min(2, fit)).map((key, index) => ({
		key,
		cx: free.x + free.width - radius - index * (d + RING_GAP),
		cy: free.y + free.height / 2,
		radius
	}));
}
/**
* Where an identity panel's rings go: `columnRings` when the text column's free gap is tall enough for one, else (an
* identity with three chips, whose gap is closed) over the card's own picture, at the art column's right edge just above
* the printed text box (the scan's lower body, clear of the face). That part of a scan is illustration; the printed text box starts lower and the live stat badges, HP
* plate and attachment chips are all in the text column, so nothing a player reads is covered at any chip count.
*/
function panelRings(free, art, keys, diameter) {
	if (free.height >= MIN_RING || !art) return columnRings(free, keys, diameter);
	const d = Math.max(MIN_RING, Math.min(diameter, 44, Math.floor(art.width * .4)));
	const radius = d / 2;
	const fit = Math.max(1, Math.floor(art.width * .7 / (d + RING_GAP)));
	return keys.slice(0, Math.min(2, fit)).map((key, index) => ({
		key,
		cx: art.x + art.width - radius - 6 - index * (d + RING_GAP),
		cy: art.y + art.height * .57 - radius,
		radius
	}));
}
/**
* A row under "Other heroes" with rings beside it: the row gives up the width to its right, one ring slot per key,
* each centered vertically on the row and never larger than the row is tall.
*/
function rowRings(row, keys, diameter) {
	const d = Math.max(20, Math.min(diameter, row.height - 4));
	const radius = d / 2;
	const shown = keys.slice(0, 2);
	if (shown.length === 0) return {
		row,
		slots: []
	};
	const used = shown.length * (d + RING_GAP);
	const slots = shown.map((key, index) => ({
		key,
		cx: row.x + row.width - radius - index * (d + RING_GAP),
		cy: row.y + row.height / 2,
		radius
	}));
	return {
		row: {
			...row,
			width: row.width - used
		},
		slots
	};
}
/** The label under a badge: right-aligned to the circle, then pulled back inside the viewport. */
function badgeLabelRect(slot, size, viewport) {
	return {
		x: Math.max(4, Math.min(viewport.width - size.width - 4, slot.cx + slot.radius - size.width)),
		y: slot.cy + slot.radius + 6,
		width: size.width,
		height: size.height
	};
}
export { splashLayout as a, rowRings as i, panelRings as n, ringDiameterFor as r, badgeLabelRect as t };
