// src/art/focus.ts
/**
* Where a crop of `cropLength` starts along an axis of `length` so it is centered on the `point` (0 to 1) of the
* picture, kept inside the picture. No point, or a crop that is the whole axis, centers it.
*/
function focusedOffset(length, cropLength, point) {
	const room = length - cropLength;
	if (point === void 0 || !Number.isFinite(point) || room <= 0) return room / 2;
	return Math.max(0, Math.min(room, point * length - cropLength / 2));
}
/** A `focus.json`'s content as a focus, or null when it names no usable axis. Values outside 0 to 1 are clamped. */
function parseFocus(raw) {
	if (typeof raw !== "object" || raw === null) return null;
	const axis = (value) => typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : void 0;
	const x = axis(raw.x);
	const y = axis(raw.y);
	if (x === void 0 && y === void 0) return null;
	return {
		...x === void 0 ? {} : { x },
		...y === void 0 ? {} : { y }
	};
}
export { parseFocus as n, focusedOffset as t };
