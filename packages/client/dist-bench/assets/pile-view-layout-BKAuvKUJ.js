import { t as poolGridGeometry } from "./deck-pool-grid-c-xe6pqS.js";
import { d as formFactorFor } from "./layout-DGbpO-ga.js";
/** The widest the panel gets: wider than this the cards would sit on a field of empty paper. */
var PILE_MAX_WIDTH = 1500;
function pileViewLayout(width, height, count, cardScale = 1) {
	const inset = width < 600 ? 6 : 16;
	const panelWidth = Math.min(PILE_MAX_WIDTH, width - inset * 2);
	const panelHeight = height - inset * 2;
	const panel = {
		x: Math.round((width - panelWidth) / 2),
		y: inset,
		width: panelWidth,
		height: panelHeight
	};
	const bar = {
		x: panel.x,
		y: panel.y,
		width: panel.width,
		height: 48
	};
	const closeWidth = width < 600 ? 88 : 104;
	const close = {
		x: panel.x + panel.width - 12 - closeWidth,
		y: panel.y + 2,
		width: closeWidth,
		height: 44
	};
	const title = {
		x: panel.x + 12,
		y: panel.y,
		width: Math.max(40, close.x - (panel.x + 12) - 8),
		height: 48
	};
	const list = {
		x: panel.x + 12,
		y: panel.y + 48 + 12,
		width: panel.width - 24,
		height: panel.height - 48 - 24
	};
	return {
		panel,
		bar,
		close,
		title,
		list,
		geometry: poolGridGeometry(list.width, count, formFactorFor(width, height) === "desktop", cardScale)
	};
}
/** Card `index`'s cell within its row's rect: the row index, column and rect, left to right then down. */
function pileCell(geometry, rowRect, column) {
	const x = rowRect.x + column * (geometry.cellWidth + 12);
	return {
		art: {
			x,
			y: rowRect.y,
			width: geometry.cellWidth,
			height: geometry.artHeight
		},
		caption: {
			x,
			y: rowRect.y + geometry.artHeight,
			width: geometry.cellWidth,
			height: geometry.captionHeight
		}
	};
}
/** The title: the pile's name in capitals and its size. */
function pileTitle(name, count) {
	return `${name.toUpperCase()} · ${count} ${count === 1 ? "CARD" : "CARDS"}`;
}
export { pileTitle as n, pileViewLayout as r, pileCell as t };
