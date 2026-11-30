import { d as hit } from "./tokens-73oS1jOt.js";
hit.target;
/** The narrowest a cell can be and still fit `label` without `fitText` falling back to truncation, by this module's conservative estimate. */
function minChipCellWidth(label) {
	return label.length * 8 + 16;
}
/** True when every chip in `row`, drawn as equal-width cells across `rowWidth`, fits without truncating. */
function chipRowFits(row, rowWidth) {
	if (row.length === 0) return true;
	const cellWidth = (rowWidth - (row.length - 1) * 6) / row.length;
	return row.every((chip) => cellWidth >= minChipCellWidth(chip.text));
}
/**
* Greedily packs `chips` into as few equal-width rows as possible (in their
* given order, so aspect chips stay grouped ahead of source chips ahead of
* "Playable now" — the order a caller already builds them in), never letting
* a row hold a chip whose label wouldn't fit at that row's cell width.
*/
function wrapChipsToRows(chips, rowWidth) {
	const rows = [];
	let current = [];
	for (const chip of chips) {
		const trial = [...current, chip];
		if (current.length > 0 && !chipRowFits(trial, rowWidth)) {
			rows.push(current);
			current = [chip];
		} else current = trial;
	}
	if (current.length > 0) rows.push(current);
	return rows;
}
export { wrapChipsToRows as t };
