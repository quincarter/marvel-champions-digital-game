var TARGET_CELL_WIDTH = 150;
var MIN_CELL_WIDTH = 110;
/** Room for the name line and the "Type · X of Y in deck" line under the art. */
var CAPTION_HEIGHT = 46;
/** The same two lines drawn a size up on desktop (`view/desktop-type.ts`): a wrapped caption needs the extra room. */
var DESKTOP_CAPTION_HEIGHT = 58;
/** Height / width of a printed card, the same ratio `drawArt`'s `"contain"` fit already respects. */
var CARD_ASPECT = 3.5 / 2.5;
/**
* How the pool grid divides a pane of `width` px holding `cardCount` cards. `cardScale` is the global Card size
* factor (1, 1.25 or 1.5): it scales the target and minimum cell width, so a larger setting gives fewer, bigger columns
* (and taller rows, since `artHeight` follows the width). The minimum is clamped to the pane and the column count to
* what fits at that minimum, so a cell is never wider than the pane and a row never spills past it. `columns` is always
* at least 1, and at most `maxColumns`.
*/
function poolGridGeometry(width, cardCount, onDesktop = false, cardScale = 1, maxColumns = 8) {
	const usable = Math.max(1, width);
	const scale = cardScale > 0 ? cardScale : 1;
	const minCell = Math.min(MIN_CELL_WIDTH * scale, usable);
	const fitting = Math.max(1, Math.floor((usable + 12) / (minCell + 12)));
	const columns = Math.max(1, Math.min(maxColumns, fitting, Math.round((usable + 12) / (TARGET_CELL_WIDTH * scale + 12))));
	const cellWidth = Math.max(minCell, (usable - (columns - 1) * 12) / columns);
	const artHeight = cellWidth * CARD_ASPECT;
	const captionHeight = onDesktop ? DESKTOP_CAPTION_HEIGHT : CAPTION_HEIGHT;
	return {
		columns,
		cellWidth,
		artHeight,
		captionHeight,
		cellHeight: artHeight + captionHeight,
		rows: Math.max(1, Math.ceil(cardCount / columns))
	};
}
export { poolGridGeometry as t };
