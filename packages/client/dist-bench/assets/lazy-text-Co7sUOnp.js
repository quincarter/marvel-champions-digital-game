import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { n as reusableCanvasOf, t as canvasOf } from "./bitmap-canvas-DziMgXH3.js";
import { t as focusedOffset } from "./focus-BvlFw55X.js";
import { n as faceBudgetBytes } from "./memory-budget-BnwtPa3n.js";
import { t as CLIENT_VERSION } from "./version-CV8y2rRT.js";
import { n as detectPlatform } from "./platform-gHsC5gzk.js";
// src/view/desktop-type.ts
/**
* The size bump `ui/desktop-type.ts` applies to small text on desktop, as plain functions of a size or a CSS font
* string (no Phaser), so the rule is testable on its own.
*/
/** Sizes at or below this are the "small" text that gets bumped. */
var SMALL_MAX = 12;
/** How much a small size grows on desktop. */
var BUMP = 2;
/** Where a bumped size stops, so the largest small sizes don't overtake the next step up the scale. */
var BUMPED_MAX = 13;
/** The px size actually drawn for a requested `size`, on desktop or not. */
function desktopTypeSize(size, onDesktop) {
	if (!onDesktop || size > SMALL_MAX) return size;
	return Math.min(BUMPED_MAX, size + BUMP);
}
/** `font` ("800 11px \"Public Sans\", sans-serif") with its px size swapped for the drawn one. */
function desktopFont(font, onDesktop) {
	if (!onDesktop) return font;
	return font.replace(/(\d+(?:\.\d+)?)px/, (_, size) => `${desktopTypeSize(Number(size), true)}px`);
}
// src/art/card-face.ts
/**
* A roster "entity card" face (`scenes/roster-panel.ts`'s `renderShelfCard`: the art window, the footer's title
* and label line, the aspect stamps, the border and the corner tag) painted onto one 2D canvas, so the card reaches
* Phaser as one texture instead of a dozen game objects.
*
* It exists for the pack-shelf rosters' scroll performance. Drawn as game objects, a card is three to five Phaser
* `Text` labels, each with its own canvas, its own `fitText` search and its own texture upload, plus five
* `Graphics`, plus the full-size art image the Phaser loader decoded on the main thread (some hero art is
* 2160×3840, 33 MB decoded, to show at a few hundred pixels). This module paints the same card from plain data, so
* it runs in a worker (`card-face.worker.ts`, over an `OffscreenCanvas`) as happily as on the main thread (the
* fallback where a worker can't), and the art it draws from is decoded and downscaled off the main thread too.
*
* Nothing here imports Phaser. The text layout mirrors Phaser's own `Text` (`updateText`, `GetTextSize`,
* `MeasureText`) and this app's `fitText` step for step, so a baked card measures, shrinks and truncates exactly as
* the game-object version did: same font string (including the desktop size bump, `view/desktop-type.ts`), same
* per-letter spacing, same ascent-based baseline, same binary searches.
*/
/** A stable cache key for a spec: equal specs, equal keys. */
function cardFaceKey(spec) {
	return JSON.stringify(spec);
}
/**
* Phaser's `TextStyle.testString`, what `MeasureText` takes a font's ascent and descent from — byte for byte, and
* those bytes are "|MÉqgy" mis-decoded (`Ã‰`, U+00C3 U+2030) in Phaser's own source. The tilde rides higher than the
* acute, so "fixing" it here would set every baked label a few pixels lower than the same label as a `Text`.
*/
var TEST_STRING = "|MÃ‰qgy";
/** Phaser's `TextStyle._font` for `font` at `size`, through the desktop bump. */
function fontString(font, size, desktop) {
	return desktopFont(`${font.weight === 400 ? "normal" : `${font.weight}`} ${size}px ${font.family}`, desktop);
}
function measureBox(ctx, text, font, size, desktop) {
	const css = fontString(font, size, desktop);
	ctx.font = css;
	let lineWidth = 0;
	if (font.letterSpacing === 0) lineWidth = ctx.measureText(text).width;
	else {
		for (const char of text.split("")) lineWidth += ctx.measureText(char).width;
		if (text.length > 1) lineWidth += font.letterSpacing * (text.length - 1);
	}
	const metrics = ctx.measureText(TEST_STRING);
	const ascent = metrics.actualBoundingBoxAscent ?? size * .8;
	const descent = metrics.actualBoundingBoxDescent ?? size * .2;
	return {
		text,
		font: css,
		letterSpacing: font.letterSpacing,
		width: Math.ceil(lineWidth) + font.padRight,
		height: ascent + descent,
		baseline: Math.round(ascent)
	};
}
/**
* `ui/widgets.ts`'s `fitText`, over a measuring function instead of a live `Text`: the largest size from `startSize`
* down to `floor` at which `text` fits `maxWidth`, else the floor (or `startSize`, if that is already below it) with
* the text cut to the longest prefix that fits with an ellipsis.
*/
function fitLine(measure, text, maxWidth, startSize, floor) {
	if (measure(text, startSize).width <= maxWidth) return {
		text,
		size: startSize
	};
	let low = floor;
	let high = startSize - 1;
	let fits = null;
	while (low <= high) {
		const size = low + high >> 1;
		if (measure(text, size).width <= maxWidth) {
			fits = size;
			low = size + 1;
		} else high = size - 1;
	}
	if (fits !== null) return {
		text,
		size: fits
	};
	const size = Math.min(floor, startSize);
	const clipped = (length) => `${text.slice(0, length).trimEnd()}…`;
	let short = 1;
	let long = text.length - 1;
	let best = 1;
	while (short <= long) {
		const length = short + long >> 1;
		if (measure(clipped(length), size).width <= maxWidth) {
			best = length;
			short = length + 1;
		} else long = length - 1;
	}
	return {
		text: clipped(best),
		size
	};
}
function fitBox(ctx, text, font, maxWidth, startSize, spec) {
	const measure = (t, size) => measureBox(ctx, t, font, size, spec.desktop);
	const fitted = fitLine(measure, text, maxWidth, startSize, spec.captionFloor);
	return measure(fitted.text, fitted.size);
}
/** `Text.updateText`'s fill: one `fillText` for the line, or one per character when letter-spaced. */
function drawBox(ctx, box, x, top, color) {
	ctx.font = box.font;
	ctx.fillStyle = color;
	ctx.textBaseline = "alphabetic";
	const y = top + box.baseline;
	if (box.letterSpacing === 0) {
		ctx.fillText(box.text, x, y);
		return;
	}
	let offset = 0;
	for (const char of box.text.split("")) {
		ctx.fillText(char, x + offset, y);
		offset += ctx.measureText(char).width + box.letterSpacing;
	}
}
/** A CSS color at `alpha`, the way `cssOf` would write it (colors arrive as `#rrggbb`). */
function withAlpha(hex, alpha) {
	if (alpha >= 1) return hex;
	const value = Number.parseInt(hex.slice(1), 16);
	return `rgba(${value >> 16 & 255},${value >> 8 & 255},${value & 255},${alpha})`;
}
/** The footer band's height, from the title size as asked for (not as drawn — `renderShelfCard` never bumped it). */
var footerHeightOf = (spec) => spec.artOnly ? 0 : spec.titleFont.size + 8 + 16 + 8 + ((spec.subtitleLines ?? 1) - 1) * 13;
/**
* `text` wrapped onto at most `maxLines` lines of `maxWidth`: the largest size from `startSize` down to `floor` at
* which it fits (a caption that fits one line stays on one), else the floor size with the last line cut by an
* ellipsis. Words are never split unless one is wider than a line.
*/
function wrapLines(measure, text, maxWidth, startSize, floor, maxLines) {
	const layout = (size) => {
		const lines = [];
		let current = "";
		for (const word of text.split(/\s+/).filter((w) => w.length > 0)) {
			const next = current ? `${current} ${word}` : word;
			if (current && measure(next, size).width > maxWidth) {
				lines.push(current);
				current = word;
			} else current = next;
		}
		if (current) lines.push(current);
		return lines;
	};
	const lowest = Math.min(floor, startSize);
	for (let size = startSize; size >= lowest; size--) {
		const lines = layout(size);
		if (lines.length <= maxLines && lines.every((line) => measure(line, size).width <= maxWidth)) return {
			lines,
			size
		};
	}
	const lines = layout(lowest).slice(0, maxLines);
	const last = lines.length - 1;
	lines[last] = fitLine(measure, `${lines[last] ?? ""}…`, maxWidth, lowest, lowest).text;
	return {
		lines,
		size: lowest
	};
}
/**
* `wrapLines` that also fits `maxHeight`: the lines plus 2px between each. The footer band reserves only
* `SUBTITLE_EXTRA_LINE` for a second line, less than a line at the starting size, so two lines at that size ran off the
* card's bottom (issue #521, the Fear No Evil scenario tiles); the size steps down until they fit, to the floor.
*/
function wrapLinesToFit(measure, text, maxWidth, startSize, floor, maxLines, maxHeight) {
	const heightOf = (lines, size) => lines.reduce((sum, line) => sum + measure(line, size).height + 2, -2);
	let wrapped = wrapLines(measure, text, maxWidth, startSize, floor, maxLines);
	for (let start = wrapped.size - 1; heightOf(wrapped.lines, wrapped.size) > maxHeight && start >= floor; start--) wrapped = wrapLines(measure, text, maxWidth, start, floor, maxLines);
	return wrapped;
}
/**
* Paints `spec` at (0, 0), in game pixels (the caller scales the context by `spec.resolution`). `art` is the
* decoded art, at any size: it is cropped in its own pixels, so a bitmap already downscaled for this card crops the
* same as the full picture would.
*/
function paintCardFace(ctx, spec, art) {
	const { width, height, dim, colors } = spec;
	const footerHeight = footerHeightOf(spec);
	ctx.fillStyle = withAlpha(colors.card, dim);
	ctx.fillRect(0, 0, width, height);
	const artHeight = height - footerHeight;
	if (art && art.width > 0 && art.height > 0) {
		ctx.save();
		ctx.globalAlpha = dim;
		ctx.imageSmoothingEnabled = true;
		ctx.imageSmoothingQuality = "high";
		const place = artPlacement(art, {
			width,
			height: artHeight
		}, spec.artFit, spec.artFocusY, spec.artFocus);
		ctx.drawImage(art.source, place.sx, place.sy, place.sw, place.sh, place.dx, place.dy, place.dw, place.dh);
		ctx.restore();
	} else {
		ctx.fillStyle = withAlpha(colors.parchment, dim);
		ctx.fillRect(0, 0, width, artHeight);
	}
	if (spec.artOnly) {
		ctx.strokeStyle = withAlpha(colors.ink, spec.inkLabel);
		ctx.lineWidth = 1.5;
		ctx.strokeRect(.75, .75, width - 1.5, height - 1.5);
		return;
	}
	const textX = 8;
	const textWidth = width - 16;
	const textY = artHeight + 8;
	const title = fitBox(ctx, spec.title, spec.titleFont, textWidth, spec.titleFont.size, spec);
	drawBox(ctx, title, textX, textY, withAlpha(colors.ink, dim));
	const subtitleText = spec.subtitleFont.uppercase ? spec.subtitle.toUpperCase() : spec.subtitle;
	const subtitleColor = withAlpha(spec.subtitleColor, spec.subtitleAlpha);
	if ((spec.subtitleLines ?? 1) > 1) {
		const measure = (t, size) => measureBox(ctx, t, spec.subtitleFont, size, spec.desktop);
		let lineY = textY + title.height + 3;
		const wrapped = wrapLinesToFit(measure, subtitleText, textWidth, spec.subtitleFitStart, spec.captionFloor, spec.subtitleLines ?? 1, height - lineY - 2);
		for (const line of wrapped.lines) {
			const box = measure(line, wrapped.size);
			drawBox(ctx, box, textX, lineY, subtitleColor);
			lineY += box.height + 2;
		}
	} else drawBox(ctx, fitBox(ctx, subtitleText, spec.subtitleFont, textWidth, spec.subtitleFitStart, spec), textX, textY + title.height + 3, subtitleColor);
	let stampX = 8;
	for (const stamp of spec.stamps) {
		const box = measureBox(ctx, spec.stampFont.uppercase ? stamp.label.toUpperCase() : stamp.label, spec.stampFont, spec.stampFont.size, spec.desktop);
		const stampWidth = Math.ceil(box.width) + 16;
		const stampHeight = 24;
		if (stampX + stampWidth > width - 8) break;
		const y = artHeight - stampHeight - 8;
		ctx.fillStyle = withAlpha(stamp.fill, dim);
		ctx.fillRect(stampX, y, stampWidth, stampHeight);
		ctx.strokeStyle = withAlpha(colors.ink, dim);
		ctx.lineWidth = 1.5;
		ctx.strokeRect(stampX + .75, y + .75, stampWidth - 1.5, 22.5);
		drawBox(ctx, box, stampX + 8, y + stampHeight / 2 - box.height / 2, withAlpha(stamp.ink, dim));
		stampX += stampWidth + 4;
	}
	if (spec.selected) {
		ctx.strokeStyle = colors.heroRed;
		ctx.lineWidth = 4;
		ctx.strokeRect(2, 2, width - 4, height - 4);
	} else {
		ctx.strokeStyle = withAlpha(colors.ink, spec.blocked ? dim : spec.inkLabel);
		ctx.lineWidth = 1.5;
		ctx.strokeRect(.75, .75, width - 1.5, height - 1.5);
	}
	if (spec.tag) {
		const box = measureBox(ctx, spec.tagFont.uppercase ? spec.tag.toUpperCase() : spec.tag, spec.tagFont, spec.tagFont.size, spec.desktop);
		const tagWidth = Math.min(width - 8, Math.max(spec.tag.length * 6 + 16, box.width + 8));
		ctx.fillStyle = colors.heroRed;
		ctx.fillRect(width - tagWidth, 0, tagWidth, 16);
		drawBox(ctx, box, width - tagWidth + 4, 2, colors.paper);
	}
}
/** `art/card-art.ts`'s `drawArt` geometry, as a `drawImage` source and destination rectangle. */
function artPlacement(source, slot, fit, focusY, focus) {
	const { width: sourceWidth, height: sourceHeight } = source;
	if (fit === "contain") {
		const scale = Math.min(slot.width / sourceWidth, slot.height / sourceHeight);
		const dw = sourceWidth * scale;
		const dh = sourceHeight * scale;
		return {
			sx: 0,
			sy: 0,
			sw: sourceWidth,
			sh: sourceHeight,
			dx: (slot.width - dw) / 2,
			dy: (slot.height - dh) / 2,
			dw,
			dh
		};
	}
	const scale = Math.max(slot.width / sourceWidth, slot.height / sourceHeight);
	const sw = Math.min(sourceWidth, slot.width / scale);
	const sh = Math.min(sourceHeight, slot.height / scale);
	return {
		sx: focusedOffset(sourceWidth, sw, focus?.x),
		sy: focus?.y !== void 0 ? focusedOffset(sourceHeight, sh, focus.y) : Math.max(0, Math.min(sourceHeight - sh, (sourceHeight - sh) * focusY)),
		sw,
		sh,
		dx: 0,
		dy: 0,
		dw: sw * scale,
		dh: sh * scale
	};
}
/** The size to decode `source` at so it still covers (or fits) `slot` at `resolution` — never larger than itself. */
function artDecodeSize(source, slot, fit, resolution) {
	const scale = fit === "cover" ? Math.max(slot.width / source.width, slot.height / source.height) : Math.min(slot.width / source.width, slot.height / source.height);
	const factor = Math.min(1, scale * resolution);
	return {
		width: Math.max(1, Math.ceil(source.width * factor)),
		height: Math.max(1, Math.ceil(source.height * factor))
	};
}
// src/art/card-face-bake.ts
/**
* Bakes a `CardFaceSpec` (`card-face.ts`) into an `ImageBitmap`: fetches and decodes the art, downscaled to the size
* the card shows it at, and paints the face over it. The same code runs inside `card-face.worker.ts` and, where a
* worker can't (no `OffscreenCanvas`, or no fonts in workers — older WebKit), on the main thread
* (`card-face-baker.ts`'s inline fallback). Either way the decode itself is `createImageBitmap`'s, which browsers
* do off the main thread.
*
* Decoded art is kept in a small LRU (`ArtBitmaps`), keyed by URL and decode size, so re-baking a card for a new
* state (selected, seated, dimmed) doesn't fetch and decode its art again.
*/
/** How many decoded (already downscaled) art bitmaps one baker keeps. A shelf screen shows a dozen or two at once. */
var ART_CACHE_SIZE = 32;
/** How long an evicted art bitmap stays open, for bakes already holding it to finish painting. */
var EVICTED_ART_CLOSE_DELAY_MS = 1e4;
var ArtBitmaps = class {
	#decoded = /* @__PURE__ */ new Map();
	/** Fetches in flight, by URL, so two decode sizes of one picture asked for at once fetch it once. */
	#blobs = /* @__PURE__ */ new Map();
	#reported = /* @__PURE__ */ new Set();
	get(spec) {
		const url = spec.artUrl;
		if (!url) return Promise.resolve(null);
		const slot = {
			width: spec.width,
			height: spec.height - footerHeightOf(spec)
		};
		const key = `${url}|${Math.round(slot.width)}x${Math.round(slot.height)}@${spec.resolution}|${spec.artFit}`;
		const hit = this.#decoded.get(key);
		if (hit) {
			this.#decoded.delete(key);
			this.#decoded.set(key, hit);
			return hit;
		}
		const decoding = this.#decode(url, slot, spec);
		this.#decoded.set(key, decoding);
		while (this.#decoded.size > ART_CACHE_SIZE) {
			const oldest = this.#decoded.keys().next().value;
			const evicted = this.#decoded.get(oldest);
			this.#decoded.delete(oldest);
			evicted?.then((art) => {
				if (art) setTimeout(() => art.source.close(), EVICTED_ART_CLOSE_DELAY_MS);
			});
		}
		return decoding;
	}
	async #decode(url, slot, spec) {
		const blob = await this.#blob(url);
		if (!blob) {
			this.#reportFailure(url, "could not be fetched");
			return null;
		}
		try {
			const full = await createImageBitmap(blob);
			const size = artDecodeSize(full, slot, spec.artFit, spec.resolution);
			if (size.width >= full.width || size.height >= full.height) return {
				width: full.width,
				height: full.height,
				source: full
			};
			const scaled = await createImageBitmap(full, {
				resizeWidth: size.width,
				resizeHeight: size.height,
				resizeQuality: "high"
			});
			full.close();
			return {
				width: scaled.width,
				height: scaled.height,
				source: scaled
			};
		} catch (error) {
			this.#reportFailure(url, `could not be decoded (${String(error)}, ${blob.type || "no type"}, ${blob.size} bytes)`);
			return null;
		}
	}
	/** Said once per picture, so a device where one will not load (a decoder refusing it) names it in its console. */
	#reportFailure(url, why) {
		if (this.#reported.has(url)) return;
		this.#reported.add(url);
		console.warn(`Card art ${url} ${why}; the tile falls back to the printed scan.`);
	}
	#blob(url) {
		let pending = this.#blobs.get(url);
		if (!pending) {
			pending = fetch(url).then((response) => response.ok ? response.blob() : null).catch(() => null).finally(() => this.#blobs.delete(url));
			this.#blobs.set(url, pending);
		}
		return pending;
	}
};
/** A canvas to paint on, and how to turn what was painted into a bitmap. */
function surfaceFor(width, height) {
	if (typeof OffscreenCanvas !== "undefined") {
		const canvas = new OffscreenCanvas(width, height);
		const ctx = canvas.getContext("2d");
		if (ctx) return {
			ctx,
			finish: () => Promise.resolve(canvas.transferToImageBitmap())
		};
	}
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext("2d");
	if (!ctx) throw new Error("no 2D canvas context");
	return {
		ctx,
		finish: () => createImageBitmap(canvas)
	};
}
async function bakeCardFace(spec, art) {
	let decoded = await art.get(spec);
	let painted = spec;
	if (!decoded && spec.artFallbackUrl) {
		const { artFocus: _pictureFocus, ...rest } = spec;
		painted = {
			...rest,
			artUrl: spec.artFallbackUrl
		};
		decoded = await art.get(painted);
	}
	const { ctx, finish } = surfaceFor(Math.max(1, Math.ceil(spec.width * spec.resolution)), Math.max(1, Math.ceil(spec.height * spec.resolution)));
	ctx.save();
	ctx.scale(spec.resolution, spec.resolution);
	paintCardFace(ctx, painted, decoded);
	ctx.restore();
	return finish();
}
// src/platform/worker-crash-guard.ts
/**
* Remembers a worker whose start took the whole page down, so the next start does without it (issue #932).
*
* WebView2 158 (Windows) crashes the page's process (STATUS_BREAKPOINT) in a dedicated worker that loads the app's
* fonts and paints on an `OffscreenCanvas`: the text-paint worker, as the game starts. A crashed page can't run any
* code, so the worker's own error handling never sees it. Instead the page writes a mark just before it starts such a
* worker and clears it once the worker has answered. A mark still there on the next start means the last start died
* with the worker on its way up: that worker is skipped and its work is painted on the main thread, which is slower
* but doesn't crash.
*
* - Desktop app only: the crash is WebView2's, and on the web several tabs share storage, where one tab could read
*   another's live mark as a crash.
* - A page that is left normally (closed, reloaded) clears its mark on `pagehide`, which a crashed page never fires.
* - The skip is decided once per page, and holds for this app version on this browser engine (the user agent names
*   the WebView2 version). An update of either tries the worker again, so a WebView2 fix brings it back by itself.
*/
var STARTING = "starting";
/** A page still up this long after the worker started didn't crash with that start, even if it was given no work. */
var GUARD_SETTLE_MS = 15e3;
var KEY_PREFIX = "mc-worker-crash:";
/** The desktop app's deps, or null (no guard) anywhere else. */
function pageDeps() {
	if (detectPlatform() !== "tauri") return null;
	let storage;
	try {
		storage = globalThis.localStorage ?? null;
	} catch {
		storage = null;
	}
	return {
		storage,
		where: `${CLIENT_VERSION}|${globalThis.navigator?.userAgent ?? ""}`,
		setTimer: (fn, ms) => setTimeout(fn, ms),
		onLeave: (fn) => globalThis.addEventListener?.("pagehide", fn)
	};
}
var WorkerCrashGuard = class {
	#key;
	#deps;
	/** This page's decision, made at its first start. */
	#skipping = null;
	#leaveHooked = false;
	/** Starts so far on this page; the latest is the one a settle timer may clear. */
	#starts = 0;
	/** Jobs handed to the worker and not answered yet. */
	#inFlight = 0;
	constructor(name, deps = pageDeps()) {
		this.#key = KEY_PREFIX + name;
		this.#deps = deps;
	}
	/**
	* Whether to do without the worker: the last page crashed while it was starting, here. Decided at the first call
	* of a page; a leftover mark becomes the skip, which holds until the app or the engine changes.
	*/
	skip() {
		if (this.#skipping !== null) return this.#skipping;
		const value = this.#read();
		if (value === STARTING) {
			this.#write(this.#deps.where);
			console.info(`Worker ${this.#key.slice(16)}: skipped, the last start crashed with it (#932).`);
			this.#skipping = true;
		} else if (value !== null && value === this.#deps.where) this.#skipping = true;
		else {
			if (value !== null) this.#remove();
			this.#skipping = false;
		}
		return this.#skipping;
	}
	/** Just before each start of the worker (a restart after it went idle loads its fonts again, so it is watched too). */
	starting() {
		if (!this.#deps || this.skip()) return;
		this.#write(STARTING);
		if (!this.#leaveHooked) {
			this.#leaveHooked = true;
			this.#deps.onLeave(() => this.settled());
		}
		const start = ++this.#starts;
		this.#inFlight = 0;
		this.#deps.setTimer(() => {
			if (start === this.#starts && this.#inFlight === 0) this.settled();
		}, GUARD_SETTLE_MS);
	}
	/**
	* `jobs` were handed to the worker. The mark is up for as long as any job is out, the first or the hundredth, so a
	* crash while the worker works is remembered too (the settle timer may have cleared the mark of an idle start).
	*/
	working(jobs = 1) {
		if (!this.#deps || this.#skipping !== false || jobs <= 0) return;
		if (this.#inFlight === 0 && this.#read() !== STARTING) this.#write(STARTING);
		this.#inFlight += jobs;
	}
	/** The worker answered `jobs` (painted them or reported them failed): once none is out, the mark comes down. */
	answered(jobs = 1) {
		if (this.#inFlight === 0) return this.settled();
		this.#inFlight = Math.max(0, this.#inFlight - jobs);
		if (this.#inFlight === 0) this.settled();
	}
	/** The worker stopped on terms the page saw (an error, terminated), the page was left, or it outlived its start. */
	settled() {
		this.#inFlight = 0;
		if (this.#read() === STARTING) this.#remove();
	}
	#read() {
		try {
			return this.#deps?.storage?.getItem(this.#key) ?? null;
		} catch {
			return null;
		}
	}
	#write(value) {
		try {
			this.#deps?.storage?.setItem(this.#key, value);
		} catch {}
	}
	#remove() {
		try {
			this.#deps?.storage?.removeItem(this.#key);
		} catch {}
	}
};
// src/art/card-face-baker.ts
/** Decoded bytes of baked faces allowed resident: 96 MB, half that on iOS (`memory-budget.ts`, #871). */
var FACE_BUDGET_BYTES = faceBudgetBytes();
/** How long to wait for the worker to load its fonts before painting on the main thread instead. */
var READY_TIMEOUT_MS = 5e3;
/** The font families a card face draws with; only their `@font-face` rules are sent to the worker. */
var FACE_FAMILIES = /* @__PURE__ */ new Set(["Bangers", "Public Sans"]);
var bakers = /* @__PURE__ */ new WeakMap();
function cardFaces(scene) {
	let baker = bakers.get(scene.game);
	if (!baker) {
		baker = new CardFaceBaker(scene.game);
		bakers.set(scene.game, baker);
	}
	return baker;
}
var CardFaceBaker = class {
	#game;
	#entries = /* @__PURE__ */ new Map();
	#byTexture = /* @__PURE__ */ new Map();
	#inflight = /* @__PURE__ */ new Map();
	#listeners = /* @__PURE__ */ new Set();
	#mode = "starting";
	#worker = null;
	#waiting = [];
	#inlineArt = null;
	#nextId = 1;
	#tick = 0;
	#notifyQueued = false;
	/** Skips the worker after a start that crashed the page (`platform/worker-crash-guard.ts`, #932). */
	#guard = new WorkerCrashGuard("card-faces");
	constructor(game) {
		this.#game = game;
		this.#start();
	}
	/** The texture key for `spec` if it's baked; otherwise null, and it's queued (once). */
	request(spec) {
		const specKey = cardFaceKey(spec);
		let entry = this.#entries.get(specKey);
		if (!entry) {
			entry = {
				textureKey: `card-face:${this.#nextId++}`,
				state: "pending",
				bytes: 0,
				lastUsed: 0,
				holds: 0,
				fresh: true,
				triedInline: false,
				spec
			};
			this.#entries.set(specKey, entry);
			this.#byTexture.set(entry.textureKey, entry);
			this.#dispatch(entry);
		}
		entry.lastUsed = ++this.#tick;
		entry.fresh = true;
		return entry.state === "ready" ? entry.textureKey : null;
	}
	/** Keeps `textureKey` from being evicted until `object` is destroyed. */
	hold(textureKey, object) {
		const entry = this.#byTexture.get(textureKey);
		if (!entry) return;
		entry.holds++;
		object.once("destroy", () => {
			entry.holds--;
		});
	}
	/** Called (at most once a frame) after new faces arrive. Returns the unsubscribe. */
	onBaked(listener) {
		this.#listeners.add(listener);
		return () => this.#listeners.delete(listener);
	}
	/** Which thread paints — for diagnostics. */
	get mode() {
		return this.#mode;
	}
	#start() {
		if (this.#guard.skip()) {
			this.#goInline("the last start crashed with the worker");
			return;
		}
		let worker;
		try {
			this.#guard.starting();
			worker = new Worker(new URL(
				/* @vite-ignore */
				"/assets/card-face.worker-DarXODxq.js",
				"" + import.meta.url
			), {
				type: "module",
				name: "mc-card-faces"
			});
		} catch (error) {
			this.#goInline(`no worker: ${String(error)}`);
			return;
		}
		this.#worker = worker;
		const timeout = setTimeout(() => {
			if (this.#mode === "starting") this.#goInline("the worker never became ready");
		}, READY_TIMEOUT_MS);
		worker.onmessage = (event) => this.#onMessage(event.data, timeout);
		worker.onerror = (event) => {
			clearTimeout(timeout);
			this.#goInline(`worker error: ${event.message}`);
		};
		const message = {
			type: "init",
			fonts: pageFontSources(FACE_FAMILIES)
		};
		worker.postMessage(message);
	}
	#onMessage(message, timeout) {
		if (message.type === "ready") {
			clearTimeout(timeout);
			if (!message.ok) {
				this.#goInline(message.reason ?? "the worker can't bake here");
				return;
			}
			if (this.#mode !== "starting") return;
			this.#mode = "worker";
			const waiting = this.#waiting;
			this.#waiting = [];
			for (const entry of waiting) this.#dispatch(entry);
			return;
		}
		this.#guard.answered();
		const entry = this.#inflight.get(message.id);
		this.#inflight.delete(message.id);
		if (!entry) {
			if (message.type === "baked") message.bitmap.close();
			return;
		}
		if (message.type === "baked") this.#accept(entry, message.bitmap);
		else this.#bakeInline(entry);
	}
	/** Stops using the worker; everything it was asked for is painted here instead. */
	#goInline(reason) {
		if (this.#mode === "inline") return;
		this.#guard.settled();
		console.info(`Card faces: painting on the main thread (${reason}).`);
		this.#mode = "inline";
		this.#worker?.terminate();
		this.#worker = null;
		const orphans = [...this.#waiting, ...this.#inflight.values()];
		this.#waiting = [];
		this.#inflight.clear();
		for (const entry of orphans) this.#bakeInline(entry);
	}
	#dispatch(entry) {
		if (this.#mode === "starting") {
			this.#waiting.push(entry);
			return;
		}
		if (this.#mode === "inline" || !this.#worker) {
			this.#bakeInline(entry);
			return;
		}
		const id = this.#nextId++;
		this.#inflight.set(id, entry);
		const message = {
			type: "bake",
			id,
			spec: entry.spec
		};
		this.#guard.working();
		this.#worker.postMessage(message);
	}
	#bakeInline(entry) {
		if (entry.triedInline) {
			entry.state = "failed";
			return;
		}
		entry.triedInline = true;
		this.#inlineArt ??= new ArtBitmaps();
		bakeCardFace(entry.spec, this.#inlineArt).then((bitmap) => this.#accept(entry, bitmap), () => {
			entry.state = "failed";
		});
	}
	#accept(entry, bitmap) {
		if (this.#byTexture.get(entry.textureKey) !== entry) {
			bitmap.close();
			return;
		}
		const textures = this.#game.textures;
		if (textures.exists(entry.textureKey)) textures.remove(entry.textureKey);
		const bytes = bitmap.width * bitmap.height * 4;
		textures.addImage(entry.textureKey, canvasOf(bitmap));
		entry.state = "ready";
		entry.bytes = bytes;
		this.#evict();
		this.#queueNotify();
	}
	#evict() {
		let total = 0;
		for (const entry of this.#entries.values()) total += entry.bytes;
		if (total <= FACE_BUDGET_BYTES) return;
		const coldestFirst = [...this.#entries.entries()].filter(([, entry]) => entry.state === "ready" && entry.holds <= 0 && !entry.fresh).sort(([, a], [, b]) => a.lastUsed - b.lastUsed);
		for (const [specKey, entry] of coldestFirst) {
			if (total <= FACE_BUDGET_BYTES) break;
			total -= entry.bytes;
			this.#entries.delete(specKey);
			this.#byTexture.delete(entry.textureKey);
			const textures = this.#game.textures;
			if (textures.exists(entry.textureKey)) {
				const source = textures.get(entry.textureKey).getSourceImage();
				textures.remove(entry.textureKey);
				source.width = 0;
				source.height = 0;
			}
		}
	}
	#queueNotify() {
		if (this.#notifyQueued) return;
		this.#notifyQueued = true;
		requestAnimationFrame(() => {
			this.#notifyQueued = false;
			for (const entry of this.#entries.values()) entry.fresh = false;
			for (const listener of [...this.#listeners]) listener();
		});
	}
};
/**
* The page's own `@font-face` rules for `families`, with every `url(…)` made absolute against the stylesheet that
* declared it — whatever Vite emitted, in dev (inline `<style>`) or a build (hashed files), with nothing to keep in
* step by hand. A font the build inlined as a `data:` URL goes as its bytes (`inlineFontBytes`).
*/
function pageFontSources(families) {
	const sources = [];
	for (const sheet of Array.from(document.styleSheets)) {
		let rules;
		try {
			rules = sheet.cssRules;
		} catch {
			continue;
		}
		const base = sheet.href ?? document.baseURI;
		for (const rule of Array.from(rules)) {
			if (!(rule instanceof CSSFontFaceRule)) continue;
			const style = rule.style;
			const family = style.getPropertyValue("font-family").trim().replace(/^["']|["']$/g, "");
			if (!families.has(family)) continue;
			const src = style.getPropertyValue("src").replace(/url\(\s*(["']?)([^"')]+)\1\s*\)/g, (_, _quote, url) => `url("${new URL(url, base).href}")`);
			const descriptors = {};
			const weight = style.getPropertyValue("font-weight").trim();
			const fontStyle = style.getPropertyValue("font-style").trim();
			const unicodeRange = style.getPropertyValue("unicode-range").trim();
			if (weight) descriptors.weight = weight;
			if (fontStyle) descriptors.style = fontStyle;
			if (unicodeRange) descriptors.unicodeRange = unicodeRange;
			sources.push({
				family,
				src: inlineFontBytes(src) ?? src,
				descriptors
			});
		}
	}
	return sources;
}
/**
* The bytes of a `src` that is one inline `data:` font (`url("data:font/woff2;base64,…") format("woff2")`), or null.
* Vite inlines small fonts in a build (Bangers' 7, `fonts/bangers-seven.css`, is 2.6 KB), and WebView2 158 crashes the
* whole page (STATUS_BREAKPOINT) when a worker's `FontFace` loads a `data:` URL (#932); bytes load fine everywhere.
*/
function inlineFontBytes(src) {
	const match = /^\s*url\(\s*(["']?)(data:[^"')]*)\1\s*\)(?:\s+format\([^)]*\))?\s*$/i.exec(src);
	if (!match) return null;
	const url = match[2];
	const comma = url.indexOf(",");
	if (comma < 0) return null;
	const meta = url.slice(5, comma);
	const payload = url.slice(comma + 1);
	try {
		if (/;base64$/i.test(meta)) {
			const binary = atob(payload);
			const bytes = new Uint8Array(binary.length);
			for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
			return bytes.buffer;
		}
		const bytes = [];
		for (let i = 0; i < payload.length; i++) if (payload[i] === "%" && /^[0-9a-f]{2}$/i.test(payload.slice(i + 1, i + 3))) {
			bytes.push(parseInt(payload.slice(i + 1, i + 3), 16));
			i += 2;
		} else bytes.push(payload.charCodeAt(i) & 255);
		return new Uint8Array(bytes).buffer;
	} catch {
		return null;
	}
}
// src/ui/font-metrics.ts
/** What a font is cached under: the canvas font string and the test string measured with it. */
function metricsKey(font, testString) {
	return `${font}\u0000${testString}`;
}
/** Fonts whose Latin-1 faces the browser has reported loaded: a loaded face stays loaded. */
var latinReady = /* @__PURE__ */ new Set();
var LATIN_1 = /^[ -ÿ]*$/;
/**
* What a font's Latin-1 readiness is checked with: letters and every digit, since a family may load a character from a
* face of its own (Bangers' 7, `fonts/bangers-seven.css`, #660), and checking "Aa" alone would call it ready too soon.
*/
var LATIN_SAMPLE = "Aa0123456789";
/**
* `document.fonts.check`, asked once per font for Latin-1 text rather than once per string (issue #722): it was 14 ms
* of every screen's first build, called for each new label. Text outside Latin-1 (another script, a symbol) is asked
* each time, since its face may be another, not yet loaded, subset.
*/
var documentFontReady = (font, testString) => {
	const latin = LATIN_1.test(testString);
	if (latin && latinReady.has(font)) return true;
	try {
		const ready = typeof document !== "undefined" && document.fonts?.check(font, latin ? LATIN_SAMPLE : testString) === true;
		if (ready && latin) latinReady.add(font);
		return ready;
	} catch {
		return false;
	}
};
var FontMetricsCache = class {
	#known = /* @__PURE__ */ new Map();
	#ready;
	/** Fonts recalled rather than measured, for tests and diagnostics. */
	recalled = 0;
	constructor(ready = documentFontReady) {
		this.#ready = ready;
	}
	get(font, testString) {
		return this.#known.get(metricsKey(font, testString));
	}
	/** Remembers `metrics` for `font` if it is safe to. */
	remember(font, testString, metrics) {
		if (!metrics) return;
		const key = metricsKey(font, testString);
		if (this.#known.has(key) || !this.#ready(font, testString)) return;
		this.#known.set(key, {
			ascent: metrics.ascent,
			descent: metrics.descent,
			fontSize: metrics.fontSize
		});
	}
	/** Installs the two hooks on a `TextStyle` prototype. */
	patch(proto) {
		const update = proto.update;
		const get = (font, testString) => this.get(font, testString);
		const note = () => {
			this.recalled++;
		};
		const remember = (font, testString, metrics) => this.remember(font, testString, metrics);
		Object.defineProperty(proto, "metrics", {
			configurable: true,
			get() {
				if (this.mcMetrics) return this.mcMetrics;
				const known = get(this._font, this.testString);
				if (!known) return void 0;
				note();
				this.mcMetrics = { ...known };
				return this.mcMetrics;
			},
			set(value) {
				this.mcMetrics = value;
				remember(this._font, this.testString, value);
			}
		});
		proto.update = function(recalculateMetrics) {
			if (!recalculateMetrics) return update.call(this, recalculateMetrics);
			this._font = [
				this.fontStyle,
				this.fontSize,
				this.fontFamily
			].join(" ").trim();
			const known = get(this._font, this.testString);
			if (!known) return update.call(this, recalculateMetrics);
			note();
			this.mcMetrics = { ...known };
			return this.parent.updateText();
		};
	}
};
var fontMetrics = new FontMetricsCache();
var patched = false;
/**
* Makes every `TextStyle` recall metrics it has measured before. Call once, before the game is created, with
* `Phaser.GameObjects.TextStyle.prototype` (passed in so this module stays loadable without Phaser, under Vitest).
*/
function installFontMetricsCache(textStyle) {
	if (patched) return;
	patched = true;
	fontMetrics.patch(textStyle);
}
// src/ui/text-layout.ts
function layoutText(input, widthOf) {
	const { strokeThickness, letterSpacing, padding } = input;
	const drawn = input.maxLines > 0 && input.maxLines < input.lines.length ? input.maxLines : input.lines.length;
	const lineWidths = [];
	let widest = 0;
	for (let i = 0; i < drawn; i++) {
		const line = input.lines[i];
		let lineWidth = strokeThickness;
		if (letterSpacing === 0) lineWidth += widthOf(line);
		else {
			for (const char of line.split("")) lineWidth += widthOf(char);
			if (line.length > 1) lineWidth += letterSpacing * (line.length - 1);
		}
		lineWidths[i] = Math.ceil(lineWidth);
		widest = Math.max(widest, lineWidths[i]);
	}
	const lineHeight = input.metrics.fontSize + strokeThickness;
	let textHeight = lineHeight * drawn;
	if (drawn > 1) textHeight += input.lineSpacing * (drawn - 1);
	let width;
	let textWidth;
	if (input.fixedWidth === 0) {
		width = widest + padding.left + padding.right;
		textWidth = widest;
	} else {
		width = input.fixedWidth;
		textWidth = Math.max(width - padding.left - padding.right, widest);
	}
	const height = input.fixedHeight === 0 ? textHeight + padding.top + padding.bottom : input.fixedHeight;
	const lines = [];
	for (let i = 0; i < drawn; i++) {
		let x = strokeThickness / 2;
		let y = strokeThickness / 2 + i * lineHeight + input.metrics.ascent;
		if (i > 0) y += input.lineSpacing * i;
		if (input.align === "right") x += textWidth - lineWidths[i];
		else if (input.align === "center") x += (textWidth - lineWidths[i]) / 2;
		if (input.autoRound) {
			x = Math.round(x);
			y = Math.round(y);
		}
		lines.push({
			text: input.lines[i],
			x,
			y
		});
	}
	return {
		width,
		height,
		canvasWidth: Math.max(width * input.resolution, 1),
		canvasHeight: Math.max(height * input.resolution, 1),
		lines
	};
}
/** The first family of a CSS `font-family` list, unquoted: `"Public Sans", sans-serif` is `Public Sans`. */
function primaryFamily(fontFamily) {
	return fontFamily.split(",")[0].trim().replace(/^["']|["']$/g, "");
}
/**
* Whether the worker paints a label with this style exactly as Phaser would. Anything unusual stays on the main
* thread: right-to-left, justified text (it re-measures spaces while painting), a wrap callback (arbitrary code that
* receives the label), or a face the worker was not given.
*/
function workerCanPaint(style, families) {
	if (style.rtl || style.wordWrapCallback) return false;
	if (style.align !== "left" && style.align !== "center" && style.align !== "right") return false;
	if (!(style.resolution > 0)) return false;
	return families.has(primaryFamily(style.fontFamily));
}
/**
* Line widths by font and text, so a label whose text was measured before (a stat, a button word, a repeated card
* name) skips `context.measureText`. A width is only remembered once the browser has the font's faces for that text,
* the same rule `font-metrics.ts` uses, and the map is cleared rather than grown without bound.
*/
var WidthCache = class {
	#known = /* @__PURE__ */ new Map();
	#ready;
	#limit;
	hits = 0;
	misses = 0;
	constructor(ready, limit = 6e3) {
		this.#ready = ready;
		this.#limit = limit;
	}
	widthOf(font, text, measure) {
		const key = `${font}\u0000${text}`;
		const known = this.#known.get(key);
		if (known !== void 0) {
			this.hits++;
			return known;
		}
		this.misses++;
		const width = measure();
		if (this.#ready(font, text)) {
			if (this.#known.size >= this.#limit) this.#known.clear();
			this.#known.set(key, width);
		}
		return width;
	}
};
// src/ui/text-painter.ts
/** How long the worker lives after its last result with nothing pending. */
var TEXT_WORKER_IDLE_MS = 5e3;
/** How long a (re)starting worker may take to load its fonts before labels are painted on the main thread. */
var TEXT_WORKER_START_MS = 3e3;
var TextPainter = class {
	#deps;
	#mode = "idle";
	#worker = null;
	/** The worker has loaded its fonts at least once, so a restart is worth waiting for. */
	#everReady = false;
	#nextId = 1;
	#pending = /* @__PURE__ */ new Map();
	#queue = [];
	#flushQueued = false;
	#arrived = [];
	#applyQueued = false;
	#idleTimer = null;
	#startTimer = null;
	constructor(deps) {
		this.#deps = deps;
	}
	get mode() {
		return this.#mode;
	}
	get pendingCount() {
		return this.#pending.size;
	}
	/**
	* Whether a label should be handed to the worker now. Starts the worker when it is the first label in a while;
	* the label that asked paints on the main thread unless the worker has been up before (then it waits).
	*/
	wants() {
		if (this.#mode === "off") return false;
		if (this.#mode === "idle") this.#start();
		return this.#usable();
	}
	/** After a start attempt: the worker is up, or was up before and is on its way back. */
	#usable() {
		const mode = this.#mode;
		return mode === "ready" || mode === "starting" && this.#everReady;
	}
	/** Queues a paint and returns its id. The target's earlier job (`supersedes`) is dropped. */
	submit(target, supersedes, job, frame) {
		if (supersedes !== void 0) this.#pending.delete(supersedes);
		const id = this.#nextId++;
		this.#pending.set(id, {
			target,
			canvasWidth: frame.width,
			canvasHeight: frame.height,
			resolution: job.resolution
		});
		this.#queue.push({
			...job,
			id
		});
		this.#clearIdle();
		if (!this.#flushQueued) {
			this.#flushQueued = true;
			this.#deps.afterTask(() => this.#post());
		}
		return id;
	}
	/** The label no longer wants job `id` (destroyed, or being painted on the main thread). */
	forget(id) {
		if (id !== void 0) this.#pending.delete(id);
	}
	/** Ends the worker now (a game being torn down, a test). */
	destroy() {
		this.#stopWorker();
		this.#fail();
		this.#mode = "idle";
	}
	#start() {
		const guard = this.#deps.guard;
		if (guard?.skip()) {
			this.#mode = "off";
			return;
		}
		let worker;
		try {
			guard?.starting();
			worker = this.#deps.spawn();
		} catch {
			worker = null;
		}
		if (!worker) {
			guard?.settled();
			this.#mode = "off";
			return;
		}
		this.#worker = worker;
		this.#mode = "starting";
		worker.onmessage = (event) => this.#onMessage(worker, event.data);
		worker.onerror = () => {
			if (this.#worker === worker) this.#giveUp();
		};
		this.#startTimer = this.#deps.setTimer(() => {
			if (this.#mode === "starting") this.#giveUp();
		}, TEXT_WORKER_START_MS);
		worker.postMessage({
			type: "init",
			fonts: this.#deps.fonts()
		});
	}
	#onMessage(from, message) {
		if (from !== this.#worker) {
			if (message.type === "painted") for (const result of message.results) result.bitmap.close();
			return;
		}
		switch (message.type) {
			case "ready":
				this.#deps.clearTimer(this.#startTimer);
				if (!message.ok) {
					this.#giveUp();
					return;
				}
				this.#mode = "ready";
				this.#everReady = true;
				this.#post();
				this.#armIdle();
				return;
			case "painted":
				this.#deps.guard?.answered(message.results.length);
				for (const result of message.results) this.#arrived.push(result);
				this.#scheduleApply();
				return;
			case "failed":
				this.#deps.guard?.answered(message.ids.length);
				for (const id of message.ids) this.#paintHere(id);
				this.#armIdle();
				return;
		}
	}
	#post() {
		this.#flushQueued = false;
		if (this.#mode !== "ready" || !this.#worker) return;
		const jobs = this.#queue.filter((job) => this.#pending.has(job.id));
		this.#queue = [];
		if (jobs.length === 0) return;
		this.#deps.guard?.working(jobs.length);
		this.#worker.postMessage({
			type: "paint",
			jobs
		});
	}
	#scheduleApply() {
		if (this.#applyQueued || this.#arrived.length === 0) return;
		this.#applyQueued = true;
		this.#deps.nextFrame(() => {
			this.#applyQueued = false;
			this.#apply();
		});
	}
	#apply() {
		const started = this.#deps.now();
		while (this.#arrived.length > 0) {
			const { id, bitmap } = this.#arrived.shift();
			const entry = this.#pending.get(id);
			this.#pending.delete(id);
			if (!entry || !entry.target.active) bitmap.close();
			else entry.target.applyBitmap(bitmap, entry.canvasWidth, entry.canvasHeight, entry.resolution);
			if (this.#deps.now() - started >= 8) break;
		}
		this.#scheduleApply();
		this.#armIdle();
	}
	#paintHere(id) {
		const entry = this.#pending.get(id);
		this.#pending.delete(id);
		if (entry?.target.active) entry.target.paintOnMain();
	}
	/** The worker can't paint: do everything waiting on the main thread and stop using it. */
	#giveUp() {
		this.#deps.guard?.settled();
		this.#stopWorker();
		this.#mode = "off";
		this.#fail();
	}
	#fail() {
		const ids = [...this.#pending.keys()];
		this.#queue = [];
		for (const { bitmap } of this.#arrived.splice(0)) bitmap.close();
		for (const id of ids) this.#paintHere(id);
	}
	#stopWorker() {
		this.#deps.clearTimer(this.#startTimer);
		this.#clearIdle();
		this.#worker?.terminate();
		this.#worker = null;
	}
	#clearIdle() {
		if (this.#idleTimer !== null) this.#deps.clearTimer(this.#idleTimer);
		this.#idleTimer = null;
	}
	/** Ends the worker after `TEXT_WORKER_IDLE_MS` with nothing pending. */
	#armIdle() {
		this.#clearIdle();
		if (this.#mode !== "ready" || this.#pending.size > 0 || this.#arrived.length > 0) return;
		this.#idleTimer = this.#deps.setTimer(() => {
			this.#idleTimer = null;
			if (this.#mode !== "ready" || this.#pending.size > 0) return;
			this.#stopWorker();
			this.#mode = "idle";
		}, TEXT_WORKER_IDLE_MS);
	}
};
// src/ui/label-bitmap-cache.ts
/** Up to this many bytes of label pixels are kept (width × height × 4 per label). */
var LABEL_CACHE_BYTES = 25165824;
/** The cache key of a paint job: every field the pixels depend on. */
function labelKeyOf(job) {
	return JSON.stringify([
		job.width,
		job.height,
		job.resolution,
		job.font,
		job.background,
		job.paddingLeft,
		job.paddingTop,
		job.fill,
		job.stroke,
		job.strokeThickness,
		job.letterSpacing,
		job.shadow.offsetX,
		job.shadow.offsetY,
		job.shadow.color,
		job.shadow.blur,
		job.shadow.fill,
		job.shadow.stroke,
		job.lines.map((line) => [
			line.text,
			line.x,
			line.y
		])
	]);
}
var bytesOf = (label) => label.canvas.width * label.canvas.height * 4;
var LabelBitmapCache = class {
	#entries = /* @__PURE__ */ new Map();
	#budget;
	#maxEntries;
	#bytes = 0;
	constructor(budgetBytes = LABEL_CACHE_BYTES, maxEntries = 500) {
		this.#budget = budgetBytes;
		this.#maxEntries = maxEntries;
	}
	get size() {
		return this.#entries.size;
	}
	get bytes() {
		return this.#bytes;
	}
	/** The painted label for `key`, now the most recently used, or undefined. */
	get(key) {
		const found = this.#entries.get(key);
		if (!found) return void 0;
		this.#entries.delete(key);
		this.#entries.set(key, found);
		return found;
	}
	set(key, label) {
		const size = bytesOf(label);
		if (size <= 0 || size > this.#budget / 4) return;
		const old = this.#entries.get(key);
		if (old) {
			this.#bytes -= bytesOf(old);
			this.#entries.delete(key);
		}
		this.#entries.set(key, label);
		this.#bytes += size;
		for (const [oldest, entry] of this.#entries) {
			if (this.#bytes <= this.#budget && this.#entries.size <= this.#maxEntries) break;
			this.#entries.delete(oldest);
			this.#bytes -= bytesOf(entry);
		}
	}
	clear() {
		this.#entries.clear();
		this.#bytes = 0;
	}
};
// src/ui/lazy-text.ts
/**
* A `Text` that rasterizes once, when something needs the result, instead of
* once per setter.
*
* Phaser's `Text` redraws its whole 2D canvas and re-uploads its texture inside
* every call that could change how it looks: the constructor's `setText`, then
* again for a style's `padding`, again for its `letterSpacing`, and again for
* each `setPadding` / `setBackgroundColor` / `setFontSize` / `setWordWrapWidth`
* chained after it. Measured on the phone board (2026-09-21): about 40 labels,
* about 100 rasterizations, and four fifths of a redraw's time — and every
* screen here redraws whole on every change, so that is what a tap waits for.
*
* Nothing between those calls looks at the result, so they only have to mark
* the label dirty. The work happens the first time anyone reads the label's
* size (layout, `fitText`, `setOrigin`'s display origin, a sizer) or draws it.
* What a caller observes is unchanged; how often the canvas is painted is not.
*
* The same deferral is where text can leave the main thread. Layout (size, line positions) stays here and is
* computed from cached font metrics and line widths (`font-metrics.ts`, `text-layout.ts`); only the painting goes to
* the text-paint worker (`text-painter.ts`), and only in a screen's first frames (`WORKER_YOUTH_FRAMES`), when
* the fade-in hides a label that draws a frame late. A label the worker can't paint exactly (`workerCanPaint`), a
* Canvas renderer, a missing worker or a worker that fails all take the main-thread path below.
*
* Painted labels are kept (`label-bitmap-cache.ts`): a redraw that makes a label again with the same text, style and
* size reuses its pixels at once instead of painting it again, and labels waiting on the worker for the same pixels
* share one job. A screen held on the void before its entrance (`holdLabelsOnMain`, from `fadeScreenIn`) paints
* here, where a long frame is not seen, so it fades in whole.
*
* Installed by replacing the `text` factory (`installLazyText`), so every
* `scene.add.text(...)` in the app gets it without naming it. A `Text` built
* with `new` directly is untouched.
*/
/** The faces the text worker is given: the ones `main.ts` bundles. A label in any other family is painted here. */
var WORKER_FAMILIES = /* @__PURE__ */ new Set([
	"Bangers",
	"Public Sans",
	"IBM Plex Mono"
]);
/**
* Only a screen's first frames use the worker: it fades in from the void, so a label that draws a frame or two late
* is hidden, whereas the Board redraws whole on every store update and would flicker. Counted in game frames, not
* milliseconds, so a long build on a slow device still counts as one moment. The one other use is `paintScrolledIn`.
*/
var WORKER_YOUTH_FRAMES = 40;
var widths = new WidthCache(documentFontReady);
var sceneFirstFrame = /* @__PURE__ */ new WeakMap();
var painterDeps = {
	spawn: () => {
		if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") return null;
		if (typeof createImageBitmap === "undefined") return null;
		return new Worker(new URL(
			/* @vite-ignore */
			"/assets/text-paint.worker-XTaqzexh.js",
			"" + import.meta.url
		), {
			type: "module",
			name: "mc-text-paint"
		});
	},
	fonts: () => pageFontSources(WORKER_FAMILIES),
	now: () => performance.now(),
	afterTask: (fn) => queueMicrotask(fn),
	nextFrame: (fn) => requestAnimationFrame(fn),
	setTimer: (fn, ms) => setTimeout(fn, ms),
	clearTimer: (handle) => clearTimeout(handle),
	guard: new WorkerCrashGuard("text-paint")
};
var painter = null;
/** Labels already painted, by everything their pixels depend on (`label-bitmap-cache.ts`). */
var painted = new LabelBitmapCache();
/** Above zero while `paintScrolledIn` runs. */
var scrolledInDepth = 0;
/**
* Every label `draw` makes goes to the text worker, however old the screen is. For a list row being drawn because it
* scrolled into reach (`ui/virtual-list.ts`): it starts in the overscan, out of sight, and painting its labels here
* was what made a slow tablet stutter under the finger, a row at a time (#631). A list redrawing its rows in place
* doesn't use this: those are on screen, and would blink.
*/
function paintScrolledIn(draw) {
	scrolledInDepth++;
	try {
		return draw();
	} finally {
		scrolledInDepth--;
	}
}
/** The worker painter, or null where it can't exist (Vitest, and anything without workers or `OffscreenCanvas`). */
function textPainter() {
	if (painter) return painter;
	if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined" || typeof document === "undefined") return null;
	painter = new TextPainter(painterDeps);
	return painter;
}
/**
* Starts the text worker ahead of a screen change (`goToScreen`), so a worker that ended while the player sat on one
* screen has its fonts loaded again by the time the next screen's labels are measured, rather than holding them blank.
*/
function prewarmTextPainter() {
	textPainter()?.wants();
}
/** Screens held on the void before their entrance (`fadeScreenIn`): see `holdLabelsOnMain`. */
var heldScenes = /* @__PURE__ */ new WeakSet();
/**
* While `scene` is held on the void, waiting to fade in, its labels are painted here rather than in the worker: the
* screen shows nothing yet, so a long frame there is not seen, and every label is ready in that one frame instead of
* arriving over the next several. False when the screen fades in.
*/
function holdLabelsOnMain(scene, held) {
	if (!held) {
		heldScenes.delete(scene);
		return;
	}
	heldScenes.add(scene);
	const visit = (objects) => {
		for (const object of objects) if (object instanceof McLazyText) {
			if (object.shared) object.repaintHere();
		} else {
			const inner = object.list;
			if (Array.isArray(inner)) visit(inner);
		}
	};
	visit(scene.children.list);
}
/** How many labels are waiting on the text worker: while any are, some text on screen is not drawn yet. */
function labelsWaitingForPaint() {
	return awaited.size;
}
/** True while `scene` is in its first frames (see `WORKER_YOUTH_FRAMES`). */
function sceneIsYoung(scene) {
	const loop = scene?.sys?.game?.loop;
	if (!scene || !loop) return false;
	let first = sceneFirstFrame.get(scene);
	if (first === void 0) {
		first = loop.frame;
		sceneFirstFrame.set(scene, first);
		scene.events.once("shutdown", () => sceneFirstFrame.delete(scene));
	}
	return loop.frame - first < WORKER_YOUTH_FRAMES;
}
var McLazyText = class extends __webpack_exports__default.GameObjects.Text {
	updateText() {
		this.lazyDirty = true;
		if (scrolledInDepth > 0) this.scrolledIn = true;
		return this;
	}
	/** Paints the canvas if anything changed since the last paint. */
	flush() {
		if (!this.lazyDirty) return;
		this.lazyDirty = false;
		const plan = this.planPaint();
		if (plan) {
			const known = plan.key === null ? void 0 : painted.get(plan.key);
			if (known) {
				this.leaveShared();
				this.applyCanvas(known.canvas, known.canvasWidth, known.canvasHeight, known.resolution);
				return;
			}
			if (this.paintInWorker(plan)) return;
		}
		this.paintOnMain();
		if (plan?.key) this.rememberMainPaint(plan.key, plan);
	}
	/** Keeps a copy of what Phaser just painted, when it is the canvas `plan` describes. */
	rememberMainPaint(key, plan) {
		const own = this.canvas;
		if (own.width !== plan.job.width || own.height !== plan.job.height) return;
		const copy = document.createElement("canvas");
		copy.width = own.width;
		copy.height = own.height;
		const context = copy.getContext("2d", { willReadFrequently: true });
		if (!context) return;
		context.drawImage(own, 0, 0);
		painted.set(key, {
			canvas: copy,
			canvasWidth: plan.frame.width,
			canvasHeight: plan.frame.height,
			resolution: plan.job.resolution
		});
	}
	/** Stops waiting on the worker and paints now, the way `flush` would in a held screen. */
	repaintHere() {
		this.leaveShared();
		this.lazyDirty = true;
		this.flush();
	}
	/** Phaser's own paint: measure, size the canvas, draw, upload. */
	paintOnMain() {
		this.leaveShared();
		if (this.workerPainted) {
			this.workerPainted = false;
			this.canvas.width = 0;
		}
		super.updateText();
	}
	preDestroy() {
		this.leaveShared(true);
		super.preDestroy();
	}
	/**
	* Stops waiting on the worker. The job is dropped once no label waits on it, unless the label is being destroyed
	* (`keep`): a redraw is usually about to make the same label again, which then joins the job instead of starting
	* another, and its pixels are kept for later. A label laid out again (a new text, a font size being fitted) does
	* not want its old pixels.
	*/
	leaveShared(keep = false) {
		this.shared?.leave(this, keep);
		this.shared = void 0;
		this.workerJob = void 0;
	}
	/**
	* Puts painted pixels that are not this label's own canvas into its texture (a worker bitmap, a cached paint),
	* sizing the frame as `updateText` does for its own canvas.
	*/
	applyCanvas(canvas, canvasWidth, canvasHeight, resolution) {
		this.shared = void 0;
		this.workerJob = void 0;
		this.workerPainted = true;
		this.frame.setSize(canvasWidth, canvasHeight);
		this.frame.source.updateSize(canvasWidth, canvasHeight);
		this.frame.source.resolution = resolution;
		this.frame.updateUVs();
		const source = this.frame.source;
		source.glTexture = this.renderer.canvasToTexture(canvas, source.glTexture, true);
	}
	/**
	* Lays the label out here (its size must be known now) and describes its painting as a worker job, which is also
	* its cache key. Null when only Phaser can paint this label (a style the worker can't reproduce, no WebGL).
	*/
	planPaint() {
		const style = this.style;
		if (!this.renderer?.gl) return null;
		if (typeof style.color !== "string" || typeof style.stroke !== "string") return null;
		if (!workerCanPaint(style, WORKER_FAMILIES)) return null;
		const context = this.context;
		const padding = this.padding;
		const font = style._font;
		let fontSet = false;
		const widthOf = (text) => widths.widthOf(font, text, () => {
			if (!fontSet) {
				style.syncFont(this.canvas, context);
				fontSet = true;
			}
			return context.measureText(text).width;
		});
		let text = this._text;
		if (style.wordWrapWidth) {
			style.syncFont(this.canvas, context);
			fontSet = true;
			text = this.runWordWrap(text);
		}
		const layout = layoutText({
			lines: text.split(this.splitRegExp),
			metrics: style.metrics,
			strokeThickness: style.strokeThickness,
			letterSpacing: this.letterSpacing,
			lineSpacing: this.lineSpacing,
			maxLines: style.maxLines,
			fixedWidth: style.fixedWidth,
			fixedHeight: style.fixedHeight,
			padding: {
				left: padding.left ?? 0,
				right: padding.right ?? 0,
				top: padding.top ?? 0,
				bottom: padding.bottom ?? 0
			},
			align: style.align,
			resolution: style.resolution,
			autoRound: this.autoRound
		}, widthOf);
		this.width = layout.width;
		this.height = layout.height;
		this.updateDisplayOrigin();
		const hit = this.input;
		if (hit && !hit.customHitArea) {
			hit.hitArea.width = this.width;
			hit.hitArea.height = this.height;
		}
		const job = {
			width: Math.trunc(layout.canvasWidth),
			height: Math.trunc(layout.canvasHeight),
			resolution: style.resolution,
			font,
			background: style.backgroundColor || null,
			paddingLeft: padding.left ?? 0,
			paddingTop: padding.top ?? 0,
			fill: style.color,
			stroke: style.stroke,
			strokeThickness: style.strokeThickness,
			letterSpacing: this.letterSpacing,
			shadow: {
				offsetX: style.shadowOffsetX ?? 0,
				offsetY: style.shadowOffsetY ?? 0,
				color: style.shadowColor,
				blur: style.shadowBlur,
				fill: style.shadowFill,
				stroke: style.shadowStroke
			},
			lines: layout.lines
		};
		const fontReady = layout.lines.every((line) => documentFontReady(font, line.text || " "));
		return {
			job,
			frame: {
				width: layout.canvasWidth,
				height: layout.canvasHeight
			},
			key: fontReady ? labelKeyOf(job) : null
		};
	}
	/** Queues `plan` for the worker. False when this label should be painted by Phaser instead. */
	paintInWorker(plan) {
		const worker = textPainter();
		if (!worker) return false;
		if (heldScenes.has(this.scene)) return false;
		if (!this.scrolledIn && !sceneIsYoung(this.scene)) return false;
		if (!worker.wants()) return false;
		this.leaveShared();
		let shared = plan.key === null ? void 0 : inFlight.get(plan.key);
		if (!shared) {
			shared = new SharedPaint(plan.key);
			shared.id = worker.submit(shared, void 0, plan.job, plan.frame);
			if (plan.key !== null) inFlight.set(plan.key, shared);
		}
		shared.join(this);
		this.shared = shared;
		this.workerJob = shared.id;
		return true;
	}
};
/** Worker paints on their way, by cache key. */
var inFlight = /* @__PURE__ */ new Map();
/** Worker paints some label is waiting on: not those kept on only for the cache after their labels went. */
var awaited = /* @__PURE__ */ new Set();
/** One worker job and the labels waiting on its pixels: the painter's target, on behalf of them all. */
var SharedPaint = class {
	id = 0;
	#key;
	#labels = /* @__PURE__ */ new Set();
	/** Every label waiting on it was destroyed; it is still painted, for the cache and for a label made again. */
	#orphaned = false;
	constructor(key) {
		this.#key = key;
	}
	/** Wanted while a label waits on it, or (its last label destroyed) while its pixels can be kept for the next redraw. */
	get active() {
		return this.#labels.size > 0 || this.#orphaned;
	}
	join(label) {
		this.#orphaned = false;
		this.#labels.add(label);
		awaited.add(this);
	}
	leave(label, keep) {
		this.#labels.delete(label);
		if (this.#labels.size > 0) return;
		awaited.delete(this);
		if (keep && this.#key !== null) {
			this.#orphaned = true;
			return;
		}
		this.#orphaned = false;
		textPainter()?.forget(this.id);
		this.#done();
	}
	applyBitmap(bitmap, canvasWidth, canvasHeight, resolution) {
		this.#done();
		const canvas = reusableCanvasOf(bitmap);
		if (this.#key !== null) painted.set(this.#key, {
			canvas,
			canvasWidth,
			canvasHeight,
			resolution
		});
		for (const label of this.#take()) label.applyCanvas(canvas, canvasWidth, canvasHeight, resolution);
	}
	paintOnMain() {
		this.#done();
		for (const label of this.#take()) label.paintOnMain();
	}
	/** No later label joins this job. */
	#done() {
		if (this.#key !== null && inFlight.get(this.#key) === this) inFlight.delete(this.#key);
	}
	/** The labels still waiting on this job, which stop waiting on it. */
	#take() {
		const labels = [...this.#labels].filter((label) => label.shared === this);
		this.#labels.clear();
		awaited.delete(this);
		for (const label of labels) label.shared = void 0;
		return labels;
	}
};
/**
* `width` and `height` become accessors that paint first. Defined on the prototype rather than in the class:
* `Text` declares them as plain properties, which TypeScript will not let a subclass redeclare as accessors, and the
* base constructor's own `this.width = …` still lands in the setter this way.
*/
function flushBeforeMeasure(size, slot) {
	Object.defineProperty(McLazyText.prototype, size, {
		configurable: true,
		get() {
			this.flush();
			return this[slot] ?? 0;
		},
		set(value) {
			this[slot] = value;
		}
	});
}
/**
* The renderers live on the prototype as plain functions (`TextRender`), so they are wrapped rather than overridden.
* Phaser calls them detached, as `render(renderer, gameObject, …)`: the label is the second argument, never `this`.
*/
function flushBeforeRender(method) {
	const proto = McLazyText.prototype;
	const render = proto[method];
	if (!render) return;
	proto[method] = function(...args) {
		const label = args[1];
		if (label instanceof McLazyText) {
			label.flush();
			if (label.workerJob !== void 0) return;
		}
		render.apply(this, args);
	};
}
var installed = false;
/** Makes `scene.add.text` build a `McLazyText`. Call once, before the game is created. */
function installLazyText() {
	if (installed) return;
	installed = true;
	installFontMetricsCache(__webpack_exports__default.GameObjects.TextStyle.prototype);
	flushBeforeMeasure("width", "lazyWidth");
	flushBeforeMeasure("height", "lazyHeight");
	flushBeforeRender("renderWebGL");
	flushBeforeRender("renderCanvas");
	const factory = __webpack_exports__default.GameObjects.GameObjectFactory.prototype;
	factory.text = function(x, y, text, style) {
		return this.displayList.add(new McLazyText(this.scene, x, y, text, style ?? {}));
	};
}
export { prewarmTextPainter as a, paintScrolledIn as i, installLazyText as n, cardFaces as o, labelsWaitingForPaint as r, desktopFont as s, holdLabelsOnMain as t };
