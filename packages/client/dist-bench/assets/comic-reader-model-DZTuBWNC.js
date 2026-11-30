import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { S as typeRole, a as accent, b as surface, o as border } from "./tokens-73oS1jOt.js";
import { l as textStyle } from "./theme-Cwdm7LOU.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { r as ensurePictureLoaded, t as coverFit } from "./pictures-WLbUCBA8.js";
import { o as lineForRoster } from "./story-BYbBQe1z.js";
import { S as setMask, d as dashedRect } from "./widgets-BW_6LTr4.js";
import { d as speechBubble, o as campaignPagePicture, s as captionBox, t as artNote } from "./campaign-chrome-CWcGWpa0.js";
// src/view/comic-bubble-tail.ts
/** A tail is at most this many bubble heights long, measured from the bubble's edge, and never under `MIN_TAIL`. */
var MAX_TAIL_HEIGHTS = .9;
function maxTailLength(rect) {
	return Math.max(28, rect.height * MAX_TAIL_HEIGHTS);
}
/**
* `target` itself when the tail from `rect`'s edge to it is within `maxTailLength`; otherwise the point that far
* along the same ray from the edge (the ray runs from the bubble's center to `target`).
*/
function cappedTailTarget(rect, target) {
	const cx = rect.x + rect.width / 2;
	const cy = rect.y + rect.height / 2;
	const dx = target.x - cx;
	const dy = target.y - cy;
	const tx = Math.abs(dx) > 1e-6 ? rect.width / 2 / Math.abs(dx) : Infinity;
	const ty = Math.abs(dy) > 1e-6 ? rect.height / 2 / Math.abs(dy) : Infinity;
	const t = Math.min(tx, ty);
	if (!Number.isFinite(t) || t >= 1) return target;
	const edge = {
		x: cx + dx * t,
		y: cy + dy * t
	};
	const length = Math.hypot(target.x - edge.x, target.y - edge.y);
	const cap = maxTailLength(rect);
	if (length <= cap) return target;
	const k = cap / length;
	return {
		x: edge.x + (target.x - edge.x) * k,
		y: edge.y + (target.y - edge.y) * k
	};
}
// src/view/comic-pan.ts
/**
* Cover-fit scale + crop window size for fitting `outer` into `target` (`art/pictures.ts`'s own `coverFit`,
* inlined so this module stays free of a `Phaser`-adjacent import for its own sake — it only ever needs the numbers).
*/
function coverFitDims(outer, target) {
	const scale = Math.max(target.width / Math.max(1, outer.width), target.height / Math.max(1, outer.height));
	return {
		scale,
		cropWidth: target.width / scale,
		cropHeight: target.height / scale
	};
}
/**
* Whether `panel` fits inside `page`'s own cover-fit crop window into `target` — the page-context draw is used
* as-is (just clamped, never blindly centered past the panel) when it does; the panel is panned to fill `target`
* on its own when it doesn't (`drawSpotlightStep`'s two branches).
*
* Deliberately narrow: only a panel that spans the page's *full width or height* — a full-bleed strip, the actual
* shape of the MTS bug this module exists for (`01-p1-titan` beat 0, `w: 1500` on a 1500-wide page) — can trigger
* the pan/full-bleed path, and only on the axis it doesn't already span. Any other panel (an ordinary bordered
* sub-panel positioned within the page, however tall or narrow — GMW's own `02-p2-order`-style insets) always
* counts as fitting, even where the page's own crop window is geometrically smaller than it, and keeps the
* page-context draw's plain clamped-centered crop instead.
*
* This is a narrower condition than "the panel's content never gets cropped" would call for — a sub-panel
* positioned within the page can still lose part of itself to the page-level crop the same way a full-bleed strip
* can. But *where* a sub-panel's own content actually sits (a GMW inset with dead space at the top of a tall
* panel, its figures lower down, already reads fine center-clamped) isn't something this module can see, only the
* page-based `stories/*.ts` rects were already visually checked against. Widening this to every panel that
* geometrically doesn't fit was tried and it panned GMW's own tall `01-badoon` insets straight past their own
* figures onto a bare corridor ceiling — worse than the plain crop it replaced. Scoping to the MTS bug's own shape
* (a full-width or full-height strip) fixes the reported crop without touching any panel whose own page-context
* draw was already correct.
*/
function panelFitsInPageCrop(panel, page, target) {
	const spansWidth = panel.w >= page.width - .5;
	const spansHeight = panel.h >= page.height - .5;
	if (spansWidth && spansHeight) return true;
	const { cropWidth, cropHeight } = coverFitDims(page, target);
	if (spansHeight && panel.w > cropWidth + .5) return false;
	if (spansWidth && panel.h > cropHeight + .5) return false;
	return true;
}
/**
* The pan plan for covering `target` with `panel`'s own content: cover-fit scale (the larger of the two axis
* ratios, so the panel always fills the frame, cropping only the overflowing axis), and the crop-origin range the
* overflowing axis travels across a beat, defaulting to a start at the panel's own top/left. `dir` overrides the
* direction only when it names the axis that's actually overflowing (a beat that asks to pan "left" on a panel
* that overflows vertically is a story-authoring mismatch — starting top/left is the safer fallback than ignoring
* the request outright).
*/
function planPan(panel, target, dir) {
	const { scale, cropWidth, cropHeight } = coverFitDims({
		width: panel.w,
		height: panel.h
	}, target);
	const xSlack = panel.w - cropWidth > .5;
	if (panel.h - cropHeight > .5) {
		const max = panel.h - cropHeight;
		const reversed = dir === "up";
		return {
			scale,
			axis: "y",
			cropWidth,
			cropHeight,
			from: reversed ? max : 0,
			to: reversed ? 0 : max
		};
	}
	if (xSlack) {
		const max = panel.w - cropWidth;
		const reversed = dir === "left";
		return {
			scale,
			axis: "x",
			cropWidth,
			cropHeight,
			from: reversed ? max : 0,
			to: reversed ? 0 : max
		};
	}
	return {
		scale,
		axis: "none",
		cropWidth,
		cropHeight,
		from: 0,
		to: 0
	};
}
/**
* The reduced-motion fallback: fit (never cover-cropped) `panel` inside `target`, letterboxed on whichever axis
* doesn't match — `drawSpotlightContain`'s own geometry, pulled out here so it's covered by this module's own
* "never crops" tests rather than only exercised through a scene.
*/
function containFit(panel, target) {
	const scale = Math.min(target.width / Math.max(1, panel.w), target.height / Math.max(1, panel.h));
	return {
		scale,
		drawWidth: panel.w * scale,
		drawHeight: panel.h * scale
	};
}
/** The absolute page-pixel crop rect for `plan` at progress `t` (0 at `from`, 1 at `to`) — `t` is clamped. */
function panCropAt(panel, plan, t) {
	const clamped = Math.max(0, Math.min(1, t));
	const local = plan.from + (plan.to - plan.from) * clamped;
	return {
		cropX: panel.x + (plan.axis === "x" ? local : 0),
		cropY: panel.y + (plan.axis === "y" ? local : 0),
		cropWidth: plan.cropWidth,
		cropHeight: plan.cropHeight
	};
}
/**
* Whether `SpotlightAutoPan` (`ui/comic-reader.ts`) actually has anything to animate for `panel` at `target`: it
* never does when the page-context draw is used (`panelFitsInPageCrop` true — the panel's crop never reads `t`) or
* when the panel-fill cover-fit has no overflow on either axis (`planPan`'s `axis: "none"` — every frame of the
* "pan" would be identical). Gates the tween itself so a beat that never actually moves doesn't still run one: a
* running tween redraws the whole scene every frame for its own full duration, and a scene that rebuilds its own
* buttons every frame (`opener.ts`'s `#draw`) can drop a tap that lands between two of those frames — a beat with
* nothing to animate must never cost a player a working "NEXT ▸".
*/
function needsSpotlightPan(panel, page, target, dir) {
	if (panelFitsInPageCrop(panel, page, target)) return false;
	return planPan(panel, target, dir).axis !== "none";
}
/** Linear interpolation between two camera frames — the cinematic reader's own beat-to-beat camera move. */
function lerpFrame(from, to, t) {
	const clamped = Math.max(0, Math.min(1, t));
	return {
		cx: from.cx + (to.cx - from.cx) * clamped,
		cy: from.cy + (to.cy - from.cy) * clamped,
		scale: from.scale + (to.scale - from.scale) * clamped
	};
}
/** The page-pixel crop rect `frame` sees through a `target`-sized viewport into a `source`-sized page, clamped so
* the crop window never runs past the page's own edges. */
function cropForFrame(frame, target, source) {
	const cropWidth = Math.min(source.width - .5, target.width / frame.scale);
	const cropHeight = Math.min(source.height - .5, target.height / frame.scale);
	return {
		cropX: Math.max(0, Math.min(source.width - cropWidth, frame.cx - cropWidth / 2)),
		cropY: Math.max(0, Math.min(source.height - cropHeight, frame.cy - cropHeight / 2)),
		cropWidth,
		cropHeight
	};
}
/**
* How far past a panel's own "contain" scale (`containFit` — the zoom that fits the whole panel with no crop on
* either axis) the cinematic camera (`ui/comic-reader.ts`'s `CinematicDriver`) is ever allowed to zoom in. A panel
* whose own aspect ratio already reads close to the reading area's (MTS p1's throne-room beat, cover scale barely
* past contain) is untouched by this — it only bites once cover-fitting a panel proportioned nothing like the
* frame (a narrow party-photo inset on a wide desktop reading area) would zoom in far enough to read as a crop
* rather than a close-up. Tuned so p1's own beat 0 (cover/contain ratio ~1.10) stays exactly as it already reads,
* while p4's party-photo and Hela-throne insets (cover/contain ratio ~1.6) pull back to show real margin around
* the figures instead. A capped beat still pans (`axis` below) if some overflow remains after the pull-back —
* just a shorter, gentler one than an uncapped cover-fit would have needed.
*/
var CINEMATIC_MAX_ZOOM_RATIO = 1.15;
/**
* The cinematic reader's own camera plan for `panel` on `page` into `target`: cover-fits the panel same as
* `planPan`, but caps the zoom at `CINEMATIC_MAX_ZOOM_RATIO` times the panel's own contain scale first. Uncapped,
* an axis that already matched the panel's own bounds exactly (`planPan`'s "no slack" axis) stays pinned to the
* panel's own edges the same way; capped, that axis gains real margin instead — centered on the panel, clamped so
* the crop window never opens past the *page's* own edges (not just the panel's) since the camera may now show
* more page than the panel alone. `dir` overrides which end of the (still-)overflowing axis, if any, the beat
* starts at, the same convention as `planPan`.
*/
/**
* How much of a slack axis's own crop a neighbor is ever allowed to fill, relative to the target panel's own size
* on that axis — 0.5 means a neighbor may take up at most a third of the frame (the panel occupies at least
* two-thirds). A panel whose own aspect is nothing like the page's (a portrait sliver near a page edge —
* `03-absorbing-man`'s own red-flash panel) can otherwise pull the frame so far toward a page edge, chasing a huge
* contain-derived margin, that the *neighbor* panel ends up filling most of the frame and the target panel reads
* as an afterthought off to one side, even though it's technically still "in frame." A panel close to a page edge
* on the side its own slack has to go (`05-taskmaster`'s own left column, 75px from the page's left edge) still
* has to push most of that slack into the neighbor on its *other* side — this can't fully undo that, only bound
* how much of it there is; kept tight enough that a lettered neighbor's own printed caption rarely fits whole in
* the leftover strip.
*/
var CINEMATIC_MAX_NEIGHBOR_RATIO = .5;
function cinematicCameraPlan(panel, page, target, dir) {
	const coverScale = coverFitDims({
		width: panel.w,
		height: panel.h
	}, target).scale;
	const containScale = Math.min(target.width / Math.max(1, panel.w), target.height / Math.max(1, panel.h));
	const pageCoverScale = coverFitDims(page, target).scale;
	const exactFitCap = Math.min(panel.w >= page.width - .5 ? target.width / panel.w : Infinity, panel.h >= page.height - .5 ? target.height / panel.h : Infinity);
	const capScale = Math.min(coverScale, containScale * CINEMATIC_MAX_ZOOM_RATIO, exactFitCap);
	let scale = Math.max(pageCoverScale, capScale);
	if (capScale > pageCoverScale + 1e-9) {
		for (const [panelSize, targetSize] of [[panel.w, target.width], [panel.h, target.height]]) if (targetSize / scale - panelSize > panelSize * CINEMATIC_MAX_NEIGHBOR_RATIO) {
			const required = targetSize / (panelSize * 1.5);
			scale = Math.min(coverScale, exactFitCap, Math.max(scale, required));
		}
	}
	const cropWidth = target.width / scale;
	const cropHeight = target.height / scale;
	const axisRange = (panelStart, panelSize, cropSize, pageSize, reversed) => {
		const overflow = panelSize - cropSize > .5;
		if (overflow) {
			const lo = panelStart + cropSize / 2;
			const hi = panelStart + panelSize - cropSize / 2;
			return reversed ? {
				lo: hi,
				hi: lo,
				overflow
			} : {
				lo,
				hi,
				overflow
			};
		}
		const center = Math.max(cropSize / 2, Math.min(pageSize - cropSize / 2, panelStart + panelSize / 2));
		return {
			lo: center,
			hi: center,
			overflow
		};
	};
	const x = axisRange(panel.x, panel.w, cropWidth, page.width, dir === "left");
	const y = axisRange(panel.y, panel.h, cropHeight, page.height, dir === "up");
	const axis = x.overflow ? "x" : y.overflow ? "y" : "none";
	return {
		start: {
			cx: x.lo,
			cy: y.lo,
			scale
		},
		end: {
			cx: x.hi,
			cy: y.hi,
			scale
		},
		axis
	};
}
// src/ui/comic-reader.ts
/**
* The page-based comic reader (`art/README.md`'s "comic reader"): one full comic page at a time, cover-fit to the
* reading area and re-centered on whichever panel is current, that panel lit and the rest of the page dimmed. Pure
* *drawing* over `view/comic-reader-model.ts`'s `ComicReaderStepView` — every bit of stepping, labeling and roster
* fallback logic lives there; this module only turns one resolved step into game objects. Shared today by the issue
* opener (`scenes/campaign/opener.ts`); any later screen that reads comic pages (The Run, the in-game stage beat,
* Rewind, the Aftermath, the Finale) draws through the same function over its own `ComicBeatRef` list.
*/
/** Below this, a text wrap throws in Phaser (`Text.setWordWrapWidth`) — the same floor `opener.ts` clamps to. */
var MIN_WRAP_WIDTH = 40;
/** Below this reading-area width (a phone), placed bubbles fall back to the stacked layout under the panel. */
var PLACED_MIN_WIDTH = 600;
var NO_SPOTLIGHT_PAN = {
	t: 0,
	reducedMotion: false
};
/**
* Draws one step into `rect`.
*
* A **lettered** page (`step.page.lettered`, MC10's official rulebook pages) is drawn as a guided view: the
* reading area is zoomed to the current panel's own bounds — fit inside the frame, never cover-cropped, so a
* tall or wide panel letterboxes instead of losing its edges (and any balloon printed near them) — with no
* caption/line/SFX overlay of the reader's own, because the panel's printed lettering already carries the beat.
* `tween` interpolates the camera between the previous panel and this one for a smooth pan/zoom; omitted (or a
* `fromPanel` on a different page) draws the step at rest.
*
* An unlettered page (GMW today) keeps its original draw: the whole page cover-fit to `rect`, recentered on the
* current panel, that panel spotlit and dimmed elsewhere, with the reader's own caption/bubbles/SFX over it —
* `tween` is ignored for this path so GMW's reader is unchanged.
*
* `onReady` is `ensurePictureLoaded`'s redraw hook — called once the page's own art file finishes loading. Returns
* `{ lit: null }` (and draws only the dark ground) until then, so the caller's next `onReady`-triggered redraw
* picks the real layout up.
*/
function drawComicReaderStep(scene, rect, campaignId, step, onReady, tween, spotPan, cinematic) {
	if (cinematic) return drawCinematicReaderStep(scene, rect, campaignId, step, onReady, cinematic);
	return drawComicReaderPicture(scene, rect, campaignPagePicture(campaignId, step.page.file), step, onReady, tween, spotPan);
}
/**
* `drawComicReaderStep` over a picture the caller already resolved — a one-off scenario's intro artboard
* (`campaign/scenario-intros.ts`) lives under `art/scenarios/`, not a campaign's `pages/`.
*/
function drawComicReaderPicture(scene, rect, picture, step, onReady, tween, spotPan) {
	scene.add.rectangle(rect.x, rect.y, rect.width, rect.height, surface.ink.hex).setOrigin(0, 0);
	if (rect.width <= 0 || rect.height <= 0) return { lit: null };
	const key = picture ? ensurePictureLoaded(scene, picture, onReady) : null;
	if (!key) return { lit: null };
	const source = scene.textures.get(key).getSourceImage();
	if (step.page.lettered) return drawGuidedStep(scene, rect, key, source, step, tween);
	return drawSpotlightStep(scene, rect, key, source, step, spotPan ?? NO_SPOTLIGHT_PAN);
}
/**
* The spotlight (unlettered) draw: when the current panel fits inside the page's own cover-fit crop window
* (`view/comic-pan.ts`'s `panelFitsInPageCrop` — the ordinary case, GMW today), the whole page is cover-fit and
* recentered on the panel exactly as before (just clamped so the panel is never partly outside the window, rather
* than blindly centered past it). When it doesn't (a dense MTS spread whose panel is proportioned nothing like the
* reading area), the reader instead fills the frame with the *panel's* own cover-fit and pans the excess along
* whichever axis overflows (`drawSpotlightPan`) — or, under reduced motion, holds the whole panel letterboxed
* (`drawSpotlightContain`) rather than crop or animate.
*/
function drawSpotlightStep(scene, rect, key, source, step, spotPan) {
	if (panelFitsInPageCrop(step.panel, {
		width: step.page.width,
		height: step.page.height
	}, rect)) return drawSpotlightPageContext(scene, rect, key, source, step);
	return spotPan.reducedMotion ? drawSpotlightContain(scene, rect, key, source, step) : drawSpotlightPan(scene, rect, key, source, step, spotPan.t);
}
/** GMW's own draw, unchanged: cover-fit the whole page, recenter on the current panel, spotlight and dim, then
* the reader's own caption/lines/SFX. Only reached once `panelFitsInPageCrop` has already established the panel
* lands acceptably in this crop (a full-bleed panel, or a sub-panel the page-level window is big enough for) — this
* function itself is deliberately the exact pre-existing math, not reworked to also try to fully contain an
* arbitrary sub-panel: an earlier version of this fix clamped the crop to guarantee that, and it traded one
* GMW page's own already-fine crop (a few pixels of a panel's own edge, invisibly outside the frame) for a worse
* one (Groot's own head, now cut) on `01-badoon`'s third panel — biasing crop position by geometry alone, with no
* sense of where a panel's *content* actually sits, isn't reliably better than the plain center this always used.
*/
function drawSpotlightPageContext(scene, rect, key, source, step) {
	const fit = coverFit(source, rect);
	const panel = step.panel;
	const focusX = clamp01((panel.x + panel.w / 2) / step.page.width);
	const focusY = clamp01((panel.y + panel.h / 2) / step.page.height);
	const cropX = clamp(0, source.width - fit.cropWidth, (source.width - fit.cropWidth) * focusX);
	const cropY = clamp(0, source.height - fit.cropHeight, (source.height - fit.cropHeight) * focusY);
	const imageX = rect.x - cropX * fit.scale;
	const imageY = rect.y - cropY * fit.scale;
	scene.add.image(imageX, imageY, key).setOrigin(0, 0).setScale(fit.scale).setCrop(cropX, cropY, fit.cropWidth, fit.cropHeight);
	const litX = Math.max(rect.x, imageX + panel.x * fit.scale);
	const litY = Math.max(rect.y, imageY + panel.y * fit.scale);
	const litRight = Math.min(rect.x + rect.width, imageX + (panel.x + panel.w) * fit.scale);
	const litBottom = Math.min(rect.y + rect.height, imageY + (panel.y + panel.h) * fit.scale);
	const lit = {
		x: litX,
		y: litY,
		width: Math.max(0, litRight - litX),
		height: Math.max(0, litBottom - litY)
	};
	if (lit.width > 0 && lit.height > 0) {
		const overlay = scene.add.rectangle(rect.x, rect.y, rect.width, rect.height, surface.ink.hex, .72).setOrigin(0, 0);
		const maskShape = scene.make.graphics({}, false);
		maskShape.fillStyle(16777215, 1).fillRect(lit.x, lit.y, lit.width, lit.height);
		setMask(overlay, maskShape, "world", true);
		overlay.once(__webpack_exports__default.GameObjects.Events.DESTROY, () => maskShape.destroy());
		scene.add.rectangle(lit.x, lit.y, lit.width, lit.height).setOrigin(0, 0).setStrokeStyle(border.object, surface.paper.hex, .95);
	}
	if (lit.width > 0 && lit.height > 0) drawStepContent(scene, rect, lit, step);
	return { lit };
}
/**
* The full-bleed guided pan for a spotlight panel that doesn't fit the page's own crop (`view/comic-pan.ts`):
* fills `rect` with the panel's own cover-fit and pans the overflowing axis to `t` — the caller's own auto-running
* progress. No dimming or spotlight border (the panel already fills the whole reading area), same caption/lines/SFX
* overlay as the page-context draw.
*/
function drawSpotlightPan(scene, rect, key, source, step, t) {
	const panel = step.panel;
	const plan = planPan(panel, {
		width: rect.width,
		height: rect.height
	}, step.pan ?? void 0);
	const raw = panCropAt(panel, plan, t);
	const cropX = clamp(0, Math.max(0, source.width - 1), raw.cropX);
	const cropY = clamp(0, Math.max(0, source.height - 1), raw.cropY);
	const cropWidth = clamp(1, source.width - cropX, raw.cropWidth);
	const cropHeight = clamp(1, source.height - cropY, raw.cropHeight);
	const imageX = rect.x - cropX * plan.scale;
	const imageY = rect.y - cropY * plan.scale;
	scene.add.image(imageX, imageY, key).setOrigin(0, 0).setScale(plan.scale).setCrop(cropX, cropY, cropWidth, cropHeight);
	const lit = {
		x: rect.x,
		y: rect.y,
		width: rect.width,
		height: rect.height
	};
	drawStepContent(scene, rect, lit, step);
	return { lit };
}
/**
* The reduced-motion fallback for a spotlight panel that doesn't fit the page's own crop: the whole panel, fit
* (never cover-cropped) inside `rect` and letterboxed on whichever axis doesn't match — the same "never crop"
* shape as the lettered guided view's own `drawGuidedStep`, just without its panel-to-panel tween.
*/
function drawSpotlightContain(scene, rect, key, source, step) {
	const panel = step.show ?? step.panel;
	const { scale, drawWidth, drawHeight } = containFit(panel, rect);
	const offsetX = rect.x + (rect.width - drawWidth) / 2;
	const offsetY = rect.y + (rect.height - drawHeight) / 2;
	const cropX = clamp(0, Math.max(0, source.width - 1), panel.x);
	const cropY = clamp(0, Math.max(0, source.height - 1), panel.y);
	const cropWidth = clamp(1, source.width - cropX, panel.w);
	const cropHeight = clamp(1, source.height - cropY, panel.h);
	scene.add.image(offsetX - cropX * scale, offsetY - cropY * scale, key).setOrigin(0, 0).setScale(scale).setCrop(cropX, cropY, cropWidth, cropHeight);
	const lit = {
		x: offsetX,
		y: offsetY,
		width: drawWidth,
		height: drawHeight
	};
	drawStepContent(scene, rect, lit, step);
	return { lit };
}
/**
* The shortest reading area (height over width) a beat's `show` region is drawn fit-and-centered in. A desktop's is
* 0.49 and a portrait phone's 1.7; a landscape phone's is about 0.3, where a fit tall panel would be a postage stamp,
* so it keeps the camera's cover framing there instead.
*/
var SHOW_MIN_ASPECT = .4;
/**
* A cinematic page's own draw (`ComicPage.cinematic`, MTS): reduced motion cuts straight to the whole-panel
* contain-fit (`drawSpotlightContain`, reused as-is — "never crop" looks the same whether the page dims around it
* or fills the frame). Otherwise `cinematic.driver` supplies the current camera frame (and, mid page-turn, the
* outgoing page's own frame to crossfade from) and this draws one or two full-bleed cover-fit images with no
* dimming, no spotlight border, and no square ever visible — `drawCinematicCrossfade`/`drawCinematicFrame` below.
*/
function drawCinematicReaderStep(scene, rect, campaignId, step, onReady, cinematic) {
	scene.add.rectangle(rect.x, rect.y, rect.width, rect.height, surface.ink.hex).setOrigin(0, 0);
	if (rect.width <= 0 || rect.height <= 0) return { lit: null };
	const currentPicture = campaignPagePicture(campaignId, step.page.file);
	if (!currentPicture && step.page.note) return drawArtPlaceholder(scene, rect, step);
	const currentKey = currentPicture ? ensurePictureLoaded(scene, currentPicture, onReady) : null;
	if (!currentKey) return { lit: null };
	const currentSource = scene.textures.get(currentKey).getSourceImage();
	if (cinematic.reducedMotion || step.show && rect.height >= rect.width * SHOW_MIN_ASPECT) {
		cinematic.driver.reset();
		return drawSpotlightContain(scene, rect, currentKey, currentSource, step);
	}
	const state = cinematic.driver.advance(scene, campaignId, step, {
		width: rect.width,
		height: rect.height
	});
	if (state.from) {
		drawCinematicFrame(scene, rect, state.from.key, state.from.source, state.from.frame).setAlpha(1 - state.crossfadeT);
		drawCinematicFrame(scene, rect, currentKey, currentSource, state.frame).setAlpha(state.crossfadeT);
	} else drawCinematicFrame(scene, rect, currentKey, currentSource, state.frame);
	const lit = {
		x: rect.x,
		y: rect.y,
		width: rect.width,
		height: rect.height
	};
	if (state.showContent && !step.page.lettered) drawStepContent(scene, rect, lit, step);
	return { lit };
}
/**
* An artboard page whose picture is not on disk yet (`ComicPage.note`): the design's "Panel art: ..." note inside a
* dashed frame on the ink, with the beat's own caption and bubbles over it, so the beat reads as a panel that is
* waiting for its picture rather than a blank screen.
*/
function drawArtPlaceholder(scene, rect, step) {
	const inset = 14;
	const frame = {
		x: rect.x + inset,
		y: rect.y + inset,
		width: Math.max(0, rect.width - 28),
		height: Math.max(0, rect.height - 28)
	};
	const g = scene.add.graphics();
	dashedRect(g, frame, 2, surface.paper.hex);
	artNote(scene, frame, step.page.note ?? "", true);
	drawStepContent(scene, rect, frame, step);
	return { lit: frame };
}
/** One cover-fit image at `frame`'s own camera framing, cropped so it always fills `rect` with no letterbox. */
function drawCinematicFrame(scene, rect, key, source, frame) {
	const crop = cropForFrame(frame, rect, source);
	const imageX = rect.x - crop.cropX * frame.scale;
	const imageY = rect.y - crop.cropY * frame.scale;
	return scene.add.image(imageX, imageY, key).setOrigin(0, 0).setScale(frame.scale).setCrop(crop.cropX, crop.cropY, crop.cropWidth, crop.cropHeight);
}
/**
* The guided view for a lettered page: zoom to the current panel's own bounds (interpolated from the previous
* panel while `tween` is in flight), fit inside `rect` rather than cover-cropped, letterboxed on whichever axis
* doesn't match the frame's own aspect. No dimming, no spotlight border, no caption/lines/SFX — the panel's
* printed lettering is the whole of what a step shows.
*/
function drawGuidedStep(scene, rect, key, source, step, tween) {
	const panel = tween && tween.fromPanel !== step.panel ? lerpPanel(tween.fromPanel, step.panel, clamp01(tween.progress)) : step.panel;
	const scale = Math.min(rect.width / Math.max(1, panel.w), rect.height / Math.max(1, panel.h));
	const drawWidth = panel.w * scale;
	const drawHeight = panel.h * scale;
	const offsetX = rect.x + (rect.width - drawWidth) / 2;
	const offsetY = rect.y + (rect.height - drawHeight) / 2;
	const cropX = clamp(0, Math.max(0, source.width - 1), panel.x);
	const cropY = clamp(0, Math.max(0, source.height - 1), panel.y);
	const cropWidth = clamp(1, source.width - cropX, panel.w);
	const cropHeight = clamp(1, source.height - cropY, panel.h);
	scene.add.image(offsetX - cropX * scale, offsetY - cropY * scale, key).setOrigin(0, 0).setScale(scale).setCrop(cropX, cropY, cropWidth, cropHeight);
	return { lit: {
		x: offsetX,
		y: offsetY,
		width: drawWidth,
		height: drawHeight
	} };
}
/** Linear interpolation between two panel rects — used only while the same page's camera is panning between
* two of its own panels (a page change never tweens; see `opener.ts`). */
function lerpPanel(from, to, t) {
	return {
		x: lerpNum(from.x, to.x, t),
		y: lerpNum(from.y, to.y, t),
		w: lerpNum(from.w, to.w, t),
		h: lerpNum(from.h, to.h, t)
	};
}
function lerpNum(a, b, t) {
	return a + (b - a) * t;
}
/**
* The reader's own caption, SFX and speech bubbles for a step, over `lit` inside `rect`. The unlettered page draw
* calls it itself; a guided (`lettered`) page whose art carries no lettering of its own — a one-off scenario intro
* artboard — calls it once the pan has settled.
*/
function drawComicLettering(scene, rect, lit, step) {
	drawStepContent(scene, rect, lit, step);
}
function drawStepContent(scene, rect, lit, step) {
	let bubbleTop = rect.y + 12;
	if (step.caption) {
		const capWidth = Math.max(MIN_WRAP_WIDTH, Math.min(rect.width - 24, 520));
		const { rect: capRect } = captionBox(scene, rect.x + 12, rect.y + 12, capWidth, step.caption);
		bubbleTop = capRect.y + capRect.height + 10;
	}
	if (step.sfx) scene.add.text(lit.x + lit.width - 14, lit.y + 14, step.sfx, textStyle({
		...typeRole.barTitle,
		size: 26
	}, accent.heroRed.hex)).setOrigin(1, 0).setAngle(-6);
	const placedHere = rect.width >= PLACED_MIN_WIDTH;
	const loose = placedHere ? step.lines.filter((line) => !line.placement) : step.lines;
	if (placedHere) {
		for (const line of step.lines) if (line.placement) drawPlacedBubble(scene, rect, lit, bubbleTop, step.panel, line, line.placement);
	}
	if (loose.length === 0) return;
	const belowRoom = rect.y + rect.height - (lit.y + lit.height) - 16;
	const rightRoom = rect.x + rect.width - (lit.x + lit.width) - 16;
	const bubbleWidth = Math.max(MIN_WRAP_WIDTH, Math.min(360, rightRoom > 160 ? rightRoom : rect.width - 24));
	if (rightRoom > 160) {
		let y = Math.max(bubbleTop, lit.y);
		for (const line of loose) {
			const speaker = line.speaker.kind === "hero" || line.speaker.kind === "npc" ? line.speaker.name : void 0;
			const { rect: bubbleRect } = speechBubble(scene, lit.x + lit.width + 12, y, bubbleWidth, line.text, {
				...speaker ? { speaker } : {},
				tail: "left",
				size: 14
			});
			y = bubbleRect.y + bubbleRect.height + 8;
		}
	} else if (belowRoom > 90) {
		let y = lit.y + lit.height + 10;
		for (const line of loose) {
			if (y > rect.y + rect.height - 20) break;
			const speaker = line.speaker.kind === "hero" || line.speaker.kind === "npc" ? line.speaker.name : void 0;
			const { rect: bubbleRect } = speechBubble(scene, lit.x + 10, y, Math.max(MIN_WRAP_WIDTH, lit.width - 20), line.text, {
				...speaker ? { speaker } : {},
				tail: "none",
				size: 14
			});
			y = bubbleRect.y + bubbleRect.height + 8;
		}
	} else {
		let bottom = lit.y + lit.height - 14;
		for (const line of [...loose].reverse()) {
			const speaker = line.speaker.kind === "hero" || line.speaker.kind === "npc" ? line.speaker.name : void 0;
			const overlapWidth = Math.max(MIN_WRAP_WIDTH, lit.width * .7);
			const probe = speechBubble(scene, -1e4, -1e4, overlapWidth, line.text, {
				...speaker ? { speaker } : {},
				tail: "none",
				size: 14
			});
			const bubbleHeight = probe.rect.height;
			for (const object of probe.objects) object.destroy();
			const bubbleY = bottom - bubbleHeight;
			speechBubble(scene, lit.x + lit.width - 10 - overlapWidth, bubbleY, overlapWidth, line.text, {
				...speaker ? { speaker } : {},
				tail: "none",
				size: 14
			});
			bottom = bubbleY - 8;
		}
	}
}
function clamp(lo, hi, v) {
	return Math.max(lo, Math.min(hi, v));
}
function clamp01(v) {
	return clamp(0, 1, v);
}
/**
* One line's bubble at its own spot (`BubblePlacement`), mapped from page pixels through the panel's current
* on-screen rect. It may run past the art into the reading area's gutter — a spot just outside the panel keeps the
* scene clear — but stays inside the reading area and below any caption, with a tail from the bubble's edge to the
* speaker. A narrator line (a hero's fallback) keeps the spot but has no one to point at.
*/
function drawPlacedBubble(scene, area, lit, minTop, panel, line, placement) {
	const scale = lit.width / Math.max(1, panel.w);
	const toScreen = (point) => ({
		x: lit.x + (point.x - panel.x) * scale,
		y: lit.y + (point.y - panel.y) * scale
	});
	const speaker = line.speaker.kind === "hero" || line.speaker.kind === "npc" ? line.speaker.name : void 0;
	const width = Math.max(MIN_WRAP_WIDTH, Math.min(260, lit.width * .3));
	const options = {
		...speaker ? { speaker } : {},
		tail: "none",
		size: 15
	};
	const probe = speechBubble(scene, -1e4, -1e4, width, line.text, options);
	const { width: w, height: h } = probe.rect;
	for (const object of probe.objects) object.destroy();
	const center = toScreen(placement.bubble);
	const margin = 10;
	const x = clamp(area.x + margin, Math.max(area.x + margin, area.x + area.width - margin - w), center.x - w / 2);
	const y = clamp(Math.max(area.y + margin, minTop), Math.max(area.y + margin, minTop, area.y + area.height - margin - h), center.y - h / 2);
	const pointAt = line.speaker.kind === "narrator" ? void 0 : cappedTailTarget({
		x,
		y,
		width: w,
		height: h
	}, toScreen(placement.speaker));
	speechBubble(scene, x, y, width, line.text, {
		...options,
		...pointAt ? { pointAt } : {}
	});
}
/** How long a spotlight panel's own within-beat pan (`SpotlightAutoPan`) takes to cross the whole overflow. */
var SPOTLIGHT_PAN_DURATION_MS = 3200;
/**
* Drives a spotlight panel's own within-beat pan (`SpotlightPan`) as a Phaser tween: call `progressFor` every
* redraw with the step about to be drawn — starts (or restarts) the pan the moment the current beat's own panel
* changes, runs once to completion and then holds at `t = 1` until the next beat changes it again. Reduced motion
* never starts a tween at all (`t` stays 0 and `drawSpotlightStep` falls back to a static contain-fit instead of
* animating a crop — motion off means "never crop," not "the same crop, held still").
*
* One instance per scene (`opener.ts`, `aftermath.ts`, `scenario-intro.ts` each own one, the same shape as their
* existing `#panTween` field for the lettered guided view's own panel-to-panel pan): call `destroy` on shutdown to
* stop its own tween without touching the scene's others.
*/
var SpotlightAutoPan = class {
	#scene;
	#onTick;
	#key = null;
	#tween = null;
	#t = 0;
	constructor(scene, onTick) {
		this.#scene = scene;
		this.#onTick = onTick;
	}
	progressFor(step, target, reducedMotion) {
		const key = `${step.page.file}:${step.panel.x},${step.panel.y},${step.panel.w},${step.panel.h}`;
		if (key !== this.#key) {
			this.#key = key;
			this.#tween?.stop();
			this.#tween = null;
			this.#t = 0;
			const page = {
				width: step.page.width,
				height: step.page.height
			};
			if (!reducedMotion && needsSpotlightPan(step.panel, page, target, step.pan ?? void 0)) {
				const state = { t: 0 };
				this.#tween = this.#scene.tweens.add({
					targets: state,
					t: 1,
					duration: SPOTLIGHT_PAN_DURATION_MS,
					ease: "Sine.easeInOut",
					onUpdate: () => {
						this.#t = state.t;
						this.#onTick();
					},
					onComplete: () => {
						this.#tween = null;
					}
				});
			}
		}
		return {
			t: this.#t,
			reducedMotion
		};
	}
	/** Stops the in-flight tween, if any — the scene's own SHUTDOWN handler, matching `#panTween?.stop()`. */
	destroy() {
		this.#tween?.stop();
		this.#tween = null;
	}
};
/** How long a cinematic page's own camera takes to settle from one panel's framing to the next (same page). */
var CINEMATIC_SETTLE_MS = 700;
/** How long a cinematic page turn's own crossfade takes. */
var CINEMATIC_CROSSFADE_MS = 450;
/** How long a cinematic beat's own slow within-beat reveal pan takes, once settled — same pace as the spotlight
* reader's own `SPOTLIGHT_PAN_DURATION_MS` (both are "read the rest of an overflowing panel at a comfortable pace"). */
var CINEMATIC_REVEAL_MS = SPOTLIGHT_PAN_DURATION_MS;
/**
* Drives a cinematic page's own continuous camera (`ComicPage.cinematic`, MTS): the panel-to-panel *settle* (a
* smooth pan+zoom from the previous panel's own last framing to the new one's start, `CINEMATIC_SETTLE_MS`), the
* page-turn *crossfade* (a short alpha blend between the outgoing and incoming page, `CINEMATIC_CROSSFADE_MS` —
* there's no pixel-continuous camera move *across* two different images, so this is the "clean transition" instead
* of a cut), and, once settled, a beat whose panel overflows the frame after fitting keeps panning slowly on its
* own (`CINEMATIC_REVEAL_MS`, the same shape as `SpotlightAutoPan`'s reveal but continuing from the settle's own
* end point rather than always starting over at the panel's own top/left).
*
* `advance` is called every redraw with the step about to be drawn; a beat change (the step's own key differs from
* the last one seen) starts the appropriate transition, a still-current beat just returns where the camera already
* is. `skipAhead` is `opener.ts`'s own "NEXT ▸ never blocks" door: a tap that lands while `isSettling()` jumps the
* in-flight settle/crossfade straight to its own end instead of queuing a second one — the caller still has to tap
* again to actually advance the beat, the same "one tap always does exactly one thing" a moving target wouldn't.
* `reset` drops every tween without settling anywhere (reduced motion's own use, and this is a one-per-scene
* instance — the same shape as `SpotlightAutoPan`, `destroy` on shutdown to stop its own tweens).
*/
var CinematicDriver = class {
	#onTick;
	#scene = null;
	#key = null;
	#pageFile = null;
	#frame = null;
	#from = null;
	#crossfadeT = 1;
	#showContent = true;
	#settleTween = null;
	#crossfadeTween = null;
	#revealTween = null;
	/** The reveal this beat starts once its own settle/crossfade finishes — null for a beat with no overflow left
	* once the zoom cap (`cinematicCameraPlan`'s own `CINEMATIC_MAX_ZOOM_RATIO`) is applied. */
	#pendingReveal = null;
	constructor(onTick) {
		this.#onTick = onTick;
	}
	/** True while a settle or crossfade is in flight — the ongoing slow reveal pan doesn't count (it never blocks
	* "NEXT ▸", only a beat-to-beat camera move does). */
	isSettling() {
		return this.#settleTween !== null || this.#crossfadeTween !== null;
	}
	/** Jumps any in-flight settle/crossfade straight to its own end and starts the arriving beat's reveal, if it has
	* one — a no-op once `isSettling()` is already false. */
	skipAhead() {
		this.#settleTween?.stop();
		this.#settleTween = null;
		this.#crossfadeTween?.stop();
		this.#crossfadeTween = null;
		if (!this.#pendingReveal) return;
		this.#from = null;
		this.#crossfadeT = 1;
		this.#showContent = true;
		this.#startReveal();
	}
	advance(scene, campaignId, step, target) {
		this.#scene = scene;
		const key = `${step.page.file}:${step.panel.x},${step.panel.y},${step.panel.w},${step.panel.h}`;
		if (key === this.#key && this.#pageFile === step.page.file && this.#frame) return this.#snapshot();
		const plan = cinematicCameraPlan(step.panel, {
			width: step.page.width,
			height: step.page.height
		}, target, step.pan ?? void 0);
		const startFrame = plan.start;
		const pageChanged = this.#pageFile !== null && this.#pageFile !== step.page.file;
		this.#key = key;
		this.#settleTween?.stop();
		this.#settleTween = null;
		this.#crossfadeTween?.stop();
		this.#crossfadeTween = null;
		this.#revealTween?.stop();
		this.#revealTween = null;
		this.#pendingReveal = plan.axis === "none" ? null : { endFrame: plan.end };
		if (this.#pageFile === null) {
			this.#pageFile = step.page.file;
			this.#frame = startFrame;
			this.#showContent = true;
			this.#startReveal();
			return this.#snapshot();
		}
		if (pageChanged) {
			const fromPicture = campaignPagePicture(campaignId, this.#pageFile);
			const fromKey = fromPicture ? ensurePictureLoaded(scene, fromPicture, () => {
				this.#onTick();
			}) : null;
			const fromFrame = this.#frame;
			this.#pageFile = step.page.file;
			this.#showContent = false;
			if (fromKey && fromFrame) {
				const fromSource = scene.textures.get(fromKey).getSourceImage();
				this.#from = {
					key: fromKey,
					source: fromSource,
					frame: fromFrame
				};
				this.#crossfadeT = 0;
				this.#frame = startFrame;
				const state = { t: 0 };
				this.#crossfadeTween = scene.tweens.add({
					targets: state,
					t: 1,
					duration: CINEMATIC_CROSSFADE_MS,
					ease: "Sine.easeInOut",
					onUpdate: () => {
						this.#crossfadeT = state.t;
						this.#onTick();
					},
					onComplete: () => {
						this.#crossfadeTween = null;
						this.#from = null;
						this.#showContent = true;
						this.#startReveal();
						this.#onTick();
					}
				});
			} else {
				this.#frame = startFrame;
				this.#from = null;
				this.#crossfadeT = 1;
				this.#showContent = true;
				this.#startReveal();
			}
			return this.#snapshot();
		}
		const fromFrame = this.#frame ?? startFrame;
		this.#showContent = false;
		const state = { t: 0 };
		this.#settleTween = scene.tweens.add({
			targets: state,
			t: 1,
			duration: CINEMATIC_SETTLE_MS,
			ease: "Sine.easeInOut",
			onUpdate: () => {
				this.#frame = lerpFrame(fromFrame, startFrame, state.t);
				this.#onTick();
			},
			onComplete: () => {
				this.#settleTween = null;
				this.#frame = startFrame;
				this.#showContent = true;
				this.#startReveal();
				this.#onTick();
			}
		});
		return this.#snapshot();
	}
	#startReveal() {
		const pending = this.#pendingReveal;
		if (!pending || !this.#scene) return;
		const endFrame = pending.endFrame;
		const startFrame = this.#frame ?? endFrame;
		const state = { t: 0 };
		this.#revealTween = this.#scene.tweens.add({
			targets: state,
			t: 1,
			duration: CINEMATIC_REVEAL_MS,
			ease: "Sine.easeInOut",
			onUpdate: () => {
				this.#frame = lerpFrame(startFrame, endFrame, state.t);
				this.#onTick();
			},
			onComplete: () => {
				this.#revealTween = null;
			}
		});
	}
	#snapshot() {
		return {
			frame: this.#frame,
			from: this.#from,
			crossfadeT: this.#crossfadeT,
			showContent: this.#showContent
		};
	}
	/** Stops every in-flight tween, if any, and forgets the last-settled frame — reduced motion's own use (`advance`
	* is never called for a reduced-motion step, so this is the only way a later un-reduced-motion beat starts a
	* clean settle rather than lerping from a frame drawn under a different geometry), and the scene's own SHUTDOWN. */
	reset() {
		this.#settleTween?.stop();
		this.#settleTween = null;
		this.#crossfadeTween?.stop();
		this.#crossfadeTween = null;
		this.#revealTween?.stop();
		this.#revealTween = null;
		this.#pageFile = null;
		this.#key = null;
		this.#frame = null;
		this.#from = null;
		this.#pendingReveal = null;
	}
	/** Stops every in-flight tween — the scene's own SHUTDOWN handler. */
	destroy() {
		this.#settleTween?.stop();
		this.#crossfadeTween?.stop();
		this.#revealTween?.stop();
	}
};
// src/view/comic-reader-model.ts
/**
* Resolves an issue's ordered `ComicBeatRef` list against the box's `pages`. Throws on a ref that names a page or
* beat that does not exist — a story-authoring bug, not a runtime condition a player can hit, so it fails loudly
* rather than silently dropping a beat.
*/
function resolveComicBeats(pages, refs) {
	return refs.map((ref) => {
		const page = pages.find((candidate) => candidate.file === ref.page);
		if (!page) throw new Error(`comic reader: unknown page "${ref.page}"`);
		const beat = page.beats[ref.beatIndex];
		if (!beat) throw new Error(`comic reader: page "${ref.page}" has no beat ${ref.beatIndex}`);
		return {
			page,
			beat,
			beatIndexInPage: ref.beatIndex
		};
	});
}
/**
* Drops a `wideOnly` beat (`ComicBeat.wideOnly`) when `wide` is false — a phone's own narrow reading area. The
* caller (`opener.ts`) recomputes this from `resolveComicBeats`'s own full list every draw against the current
* `isPhoneWidth`, so resizing across the phone breakpoint mid-read picks the right list up on the next redraw
* rather than needing the whole issue re-resolved.
*/
function visibleComicBeats(steps, wide) {
	return steps.filter((step) => wide ? step.beat.narrowOnly !== true : step.beat.wideOnly !== true);
}
/** `current` is clamped into range — a caller can pass an out-of-range index (e.g. after a page resize) safely. */
function comicReaderViewOf(steps, current, rosterIdentityIds) {
	const total = steps.length;
	const clamped = Math.max(0, Math.min(current, total - 1));
	const resolved = steps[clamped];
	const lines = resolved.beat.lines.flatMap((line) => {
		const shown = lineForRoster(line, rosterIdentityIds);
		if (!shown) return [];
		const view = {
			speaker: shown.speaker,
			text: shown.text
		};
		return [line.placement ? {
			...view,
			placement: line.placement
		} : view];
	});
	const orderedPageFiles = [];
	for (const step of steps) if (!orderedPageFiles.includes(step.page.file)) orderedPageFiles.push(step.page.file);
	const pageStrip = orderedPageFiles.map((file) => ({
		file,
		active: file === resolved.page.file
	}));
	const pageNumber = orderedPageFiles.indexOf(resolved.page.file) + 1;
	const isLast = clamped >= total - 1;
	return {
		step: {
			page: resolved.page,
			panel: resolved.beat.panel,
			...resolved.beat.show ? { show: resolved.beat.show } : {},
			pan: resolved.beat.pan ?? null,
			caption: resolved.beat.caption ?? null,
			lines,
			sfx: resolved.beat.sfx ?? null,
			pageLabel: `PAGE ${pageNumber} · PANEL ${resolved.beatIndexInPage + 1}`,
			beatLabel: `BEAT ${clamped + 1} OF ${total}`,
			credit: resolved.page.credit ?? null
		},
		pageStrip,
		isFirst: clamped === 0,
		isLast,
		ctaLabel: isLast ? "SUIT UP ▸" : "NEXT ▸"
	};
}
/** Advances one beat, clamped at the last — the caller checks `isLast`/`ctaLabel` to know when to leave instead. */
function nextComicBeat(current, total) {
	return Math.min(current + 1, Math.max(0, total - 1));
}
/** Steps back one beat, clamped at the first. */
function prevComicBeat(current) {
	return Math.max(current - 1, 0);
}
/**
* The new-game scenario intro's main button in `lang` (issue #390): "NEXT ▸" until the last page, then "SUIT UP ▸".
* `ctaLabel` above stays English for the campaign readers not translated yet.
*/
function introCtaLabelOf(isLast, lang = "en") {
	return t(isLast ? "scenario.introSuitUp" : "scenario.introNext", void 0, lang);
}
export { resolveComicBeats as a, SpotlightAutoPan as c, drawComicReaderStep as d, prevComicBeat as i, drawComicLettering as l, introCtaLabelOf as n, visibleComicBeats as o, nextComicBeat as r, CinematicDriver as s, comicReaderViewOf as t, drawComicReaderPicture as u };
