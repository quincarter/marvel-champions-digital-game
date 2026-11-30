import { t as coverFit } from "./pictures-WLbUCBA8.js";
// src/view/comic-crop.ts
/**
* Cover-fits a `RunPageCrop` (`view/campaign-run-model.ts`) into a target rect, biasing the crop window toward the
* union's own constituent panels rather than its bare geometric center. A plain centered cover-fit is fine when a
* page's content fills its whole bounding box (GMW's `01-badoon`), but a page split across two issues (`02-museum`,
* "the alarm cutting the lights") has a genuinely blank/blacked-out gap between the two panels an issue actually
* wants shown — center it blind and a narrow target column crops straight into that gap instead of either panel.
*
* Pure so `scenes/campaign/run.ts`'s `drawPageCrop` (the only caller so far) stays thin and this stays Vitest-
* tested without a scene.
*/
function overlap(a, b) {
	return Math.max(0, Math.min(a.end, b.end) - Math.max(a.start, b.start));
}
/**
* The offset (0 to `axisMax - windowSize`) for a `windowSize`-wide window along one axis that covers the most
* total length of `intervals` — tried at a handful of candidate offsets (each interval's own start, end, and
* center, clamped into range) rather than every integer offset, since the true optimum for a set of intervals
* always sits at one of a interval's own edges.
*/
function bestOffset(intervals, windowSize, axisMax) {
	const maxOffset = Math.max(0, axisMax - windowSize);
	if (intervals.length === 0 || maxOffset === 0) return maxOffset / 2;
	const clamp = (v) => Math.max(0, Math.min(maxOffset, v));
	const candidates = /* @__PURE__ */ new Set([0, maxOffset]);
	for (const interval of intervals) {
		candidates.add(clamp(interval.start));
		candidates.add(clamp(interval.end - windowSize));
		candidates.add(clamp((interval.start + interval.end) / 2 - windowSize / 2));
	}
	const center = maxOffset / 2;
	let best = center;
	let bestScore = -1;
	for (const candidate of candidates) {
		const window = {
			start: candidate,
			end: candidate + windowSize
		};
		const score = intervals.reduce((sum, interval) => sum + overlap(interval, window), 0);
		if (score > bestScore || score === bestScore && Math.abs(candidate - center) < Math.abs(best - center)) {
			bestScore = score;
			best = candidate;
		}
	}
	return best;
}
/** `crop.rect` cover-fit into `target`, its crop window nudged toward `crop.beats` on whichever axis has slack. */
function coverCropFavoringBeats(crop, target) {
	const fit = coverFit({
		width: crop.rect.w,
		height: crop.rect.h
	}, target);
	const xSlack = crop.rect.w - fit.cropWidth > .5;
	const ySlack = crop.rect.h - fit.cropHeight > .5;
	const toLocalX = (rect) => ({
		start: rect.x - crop.rect.x,
		end: rect.x + rect.w - crop.rect.x
	});
	const toLocalY = (rect) => ({
		start: rect.y - crop.rect.y,
		end: rect.y + rect.h - crop.rect.y
	});
	const localX = xSlack ? bestOffset(crop.beats.map(toLocalX), fit.cropWidth, crop.rect.w) : fit.cropX;
	const localY = ySlack ? bestOffset(crop.beats.map(toLocalY), fit.cropHeight, crop.rect.h) : fit.cropY;
	return {
		scale: fit.scale,
		cropX: crop.rect.x + localX,
		cropY: crop.rect.y + localY,
		cropWidth: fit.cropWidth,
		cropHeight: fit.cropHeight
	};
}
export { coverCropFavoringBeats as t };
