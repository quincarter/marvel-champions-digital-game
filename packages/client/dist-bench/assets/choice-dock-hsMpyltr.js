// src/view/choice-dock.ts
var dock = null;
var options = {};
/** True when the dock or its options changed, so the publisher knows to ask an open sheet to redraw. */
function setChoiceDock(next, nextOptions = {}) {
	const kept = next ? nextOptions : {};
	const same = (dock === next || dock !== null && next !== null && dock.x === next.x && dock.y === next.y && dock.width === next.width && dock.height === next.height) && options.sourceStrip === kept.sourceStrip && options.onPhone === kept.onPhone;
	dock = next;
	options = kept;
	return !same;
}
function choiceDock() {
	return dock;
}
function choiceDockOptions() {
	return options;
}
var host = null;
/** True when the host changed (by key), so the publisher knows to ask an open sheet to redraw. */
function setChoiceSheetHost(next) {
	const changed = (host?.key ?? null) !== (next?.key ?? null);
	host = next;
	return changed;
}
function choiceSheetHost() {
	return host;
}
export { setChoiceSheetHost as a, setChoiceDock as i, choiceDockOptions as n, choiceSheetHost as r, choiceDock as t };
