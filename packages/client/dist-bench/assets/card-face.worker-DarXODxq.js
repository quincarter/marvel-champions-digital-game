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
// src/view/desktop-type.ts
/**
* The size bump `ui/desktop-type.ts` applies to small text on desktop, as plain functions of a size or a CSS font
* string (no Phaser), so the rule is testable on its own.
*/
/** Sizes at or below this are the "small" text that gets bumped. */
const SMALL_MAX = 12;
/** How much a small size grows on desktop. */
const BUMP = 2;
/** Where a bumped size stops, so the largest small sizes don't overtake the next step up the scale. */
const BUMPED_MAX = 13;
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
/**
* Phaser's `TextStyle.testString`, what `MeasureText` takes a font's ascent and descent from — byte for byte, and
* those bytes are "|MÉqgy" mis-decoded (`Ã‰`, U+00C3 U+2030) in Phaser's own source. The tilde rides higher than the
* acute, so "fixing" it here would set every baked label a few pixels lower than the same label as a `Text`.
*/
const TEST_STRING = "|MÃ‰qgy";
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
const footerHeightOf = (spec) => spec.artOnly ? 0 : spec.titleFont.size + 8 + 16 + 8 + ((spec.subtitleLines ?? 1) - 1) * 13;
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
const ART_CACHE_SIZE = 32;
/** How long an evicted art bitmap stays open, for bakes already holding it to finish painting. */
const EVICTED_ART_CLOSE_DELAY_MS = 1e4;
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
// src/art/card-face.worker.ts
/**
* The card-face worker (`card-face-baker.ts` owns it): bakes roster card faces off the main thread. Fetching,
* decoding and downscaling the art, laying out and painting the text, and encoding the result as an `ImageBitmap`
* all happen here; the main thread only uploads the one finished bitmap as a texture.
*
* It needs the app's fonts, which a worker doesn't share with the page: `init` carries the page's own `@font-face`
* sources (read from its stylesheets, so they are whatever Vite emitted), and they are loaded here before anything
* is painted. A worker that can't do any of that (no `OffscreenCanvas` 2D, no `self.fonts`) says so in its `ready`
* reply, and the baker paints on the main thread instead.
*
* Requests are served newest first: while a shelf is flung past, the cards now on screen are the ones worth having
* soonest, not the ones that scrolled away.
*/
const worker = self;
const art = new ArtBitmaps();
const queue = [];
/** Bakes in flight at once: enough to overlap one card's fetch with another's paint. */
const CONCURRENCY = 3;
let running = 0;
let ready = null;
function post(message, transfer = []) {
	worker.postMessage(message, transfer);
}
async function loadFonts(fonts) {
	const set = worker.fonts;
	if (!set || typeof FontFace === "undefined") throw new Error("no FontFaceSet in workers");
	await Promise.all(fonts.map(async (source) => {
		const face = new FontFace(source.family, source.src, source.descriptors);
		set.add(face);
		await face.load();
	}));
}
function capable() {
	if (typeof OffscreenCanvas === "undefined") return "no OffscreenCanvas";
	if (!new OffscreenCanvas(1, 1).getContext("2d")) return "no OffscreenCanvas 2D context";
	if (typeof createImageBitmap === "undefined") return "no createImageBitmap";
	return null;
}
function pump() {
	while (running < CONCURRENCY && queue.length > 0) {
		const job = queue.pop();
		running++;
		(ready ?? Promise.resolve()).then(() => bakeCardFace(job.spec, art)).then((bitmap) => post({
			type: "baked",
			id: job.id,
			bitmap
		}, [bitmap]), (error) => post({
			type: "failed",
			id: job.id,
			reason: String(error)
		})).finally(() => {
			running--;
			pump();
		});
	}
}
worker.onmessage = (event) => {
	const message = event.data;
	if (message.type === "init") {
		const problem = capable();
		if (problem) {
			post({
				type: "ready",
				ok: false,
				reason: problem
			});
			return;
		}
		ready = loadFonts(message.fonts);
		ready.then(() => post({
			type: "ready",
			ok: true
		}), (error) => post({
			type: "ready",
			ok: false,
			reason: String(error)
		}));
		return;
	}
	if (message.type === "bake") {
		queue.push({
			id: message.id,
			spec: message.spec
		});
		pump();
	}
};
