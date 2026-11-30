import { t as canvasOf } from "./bitmap-canvas-DziMgXH3.js";
// src/art/grayscale.ts
/**
* A picture's gray copy, baked once (issue #716). A live grayscale filter re-renders its picture through a framebuffer
* on every frame the screen draws, which on Extras' shelf of locked tiles made each frame of the fade-in 60 to 190 ms.
* Baked into its own texture, a gray picture draws like any other. It is baked at the size it is drawn at (to a
* power-of-two bucket), not the picture's own: some are 2400 x 3600, and uploading those for a 180-pixel tile held the
* screen for a fifth of a second.
*
* The same mix as Phaser's `ColorMatrix.grayscale(1)` (`saturate(-1)`: every channel the mean of the three), so a
* baked picture looks as the filtered one did. Alpha is left as it is. Plain TypeScript, for the worker and the tests.
*/
function grayscalePixels(data) {
	for (let index = 0; index + 3 < data.length; index += 4) {
		const gray = (data[index] + data[index + 1] + data[index + 2]) / 3;
		data[index] = gray;
		data[index + 1] = gray;
		data[index + 2] = gray;
	}
}
/** The sizes a gray copy is baked for: the smallest that covers what is drawn, so one bake serves similar slots. */
var GRAY_BUCKETS = [
	128,
	256,
	512,
	1024,
	2048,
	4096
];
/** The bucket for a slot `pixels` device pixels long. */
function grayBucket(pixels) {
	return GRAY_BUCKETS.find((bucket) => bucket >= pixels) ?? GRAY_BUCKETS[GRAY_BUCKETS.length - 1];
}
/** The slot a gray copy is baked for: the drawn rect in device pixels, each side to its bucket. */
function graySlotOf(rect, renderScale) {
	return {
		width: grayBucket(rect.width * renderScale),
		height: grayBucket(rect.height * renderScale)
	};
}
/**
* The size to bake a `source` picture at so it still covers `slot` (a cover crop's scale), never larger than the
* picture itself.
*/
function bakedSizeOf(source, slot) {
	if (source.width <= 0 || source.height <= 0) return {
		width: 1,
		height: 1
	};
	const scale = Math.min(1, Math.max(slot.width / source.width, slot.height / source.height));
	return {
		width: Math.max(1, Math.round(source.width * scale)),
		height: Math.max(1, Math.round(source.height * scale))
	};
}
/** A picture's gray copy's texture key, beside the picture's own: one per slot bucket. */
var grayKeyOf = (key, slot) => `${key}#gray@${slot.width}x${slot.height}`;
/**
* A picture's color copy scaled to a slot (issue #722): uploading a 2400 x 3600 picture for a 180-pixel tile cost the
* frame it landed in. One per slot bucket, like the gray copies.
*/
var scaledKeyOf = (key, slot) => `${key}#@${slot.width}x${slot.height}`;
// src/art/pixelate.ts
/** The size of a pixelated bake: `cells` wide, the crop's aspect tall (at least one cell). */
function pixelatedSizeOf(pixelate) {
	const { crop, cells } = pixelate;
	return {
		width: cells,
		height: Math.max(1, Math.round(cells * crop.h / Math.max(1, crop.w)))
	};
}
// src/art/picture-bake-client.ts
/**
* A picture baked for the slot it is drawn in, as a canvas Phaser can upload: scaled to that size (issue #722), and
* gray when asked (issue #716). Baked in `workers/picture-bake.worker.ts` where the browser has workers and
* `OffscreenCanvas`; elsewhere on the main thread, the same way (`art/grayscale.ts`).
*/
/** How long a bake may take in the worker before it is done on the main thread instead. */
var BAKE_WORKER_TIMEOUT_MS = 4e3;
/** No answer from the worker (it failed to start, or was stopped): the picture is baked on the main thread. */
var UNAVAILABLE = "unavailable";
var worker;
/** How many answers the worker has sent: a worker still answering is slow (a big picture, a slow line), not stuck. */
var answers = 0;
var nextId = 1;
var pending = /* @__PURE__ */ new Map();
function bakeWorker() {
	if (worker !== void 0) return worker;
	worker = null;
	if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") return null;
	try {
		const made = new Worker(new URL(
			/* @vite-ignore */
			"/assets/picture-bake.worker-Bw3xkfCw.js",
			"" + import.meta.url
		), {
			type: "module",
			name: "mc-picture-bake"
		});
		made.onmessage = (event) => {
			answers++;
			const { id, bitmap, failed } = event.data;
			const settle = pending.get(id);
			pending.delete(id);
			if (settle) settle(failed ? UNAVAILABLE : bitmap);
			else bitmap?.close();
		};
		made.onerror = () => retireWorker();
		worker = made;
	} catch {
		worker = null;
	}
	return worker;
}
/**
* Stops using the worker (it failed to start, or stopped answering): everything waiting on it goes to the main thread,
* and so does every later bake, rather than each one waiting out the timeout.
*/
function retireWorker() {
	const retired = worker;
	worker = null;
	retired?.terminate();
	for (const settle of pending.values()) settle(UNAVAILABLE);
	pending.clear();
}
/** The picture decoded the way `decodedPicture` does (fetched, then `createImageBitmap`), or as a CORS image. */
async function decodedSource(url) {
	if (typeof createImageBitmap === "function" && typeof fetch === "function") try {
		const response = await fetch(url);
		if (response.ok) return await createImageBitmap(await response.blob());
	} catch {}
	return new Promise((resolve) => {
		const image = new Image();
		image.crossOrigin = "anonymous";
		image.onload = () => resolve(image);
		image.onerror = () => resolve(null);
		image.src = url;
	});
}
/** Bakes on the main thread, where there is no worker to do it (or it didn't answer). */
async function bakeOnMain(url, slot, gray, pixelate) {
	const source = await decodedSource(url);
	if (!source) return null;
	const width = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
	const height = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
	if (pixelate) {
		const tiny = pixelatedSizeOf(pixelate);
		const canvas = document.createElement("canvas");
		canvas.width = tiny.width;
		canvas.height = tiny.height;
		const context = canvas.getContext("2d");
		if (!context) return null;
		const { x, y, w, h } = pixelate.crop;
		context.drawImage(source, x, y, w, h, 0, 0, tiny.width, tiny.height);
		if (!(source instanceof HTMLImageElement)) source.close();
		return canvas;
	}
	const size = bakedSizeOf({
		width,
		height
	}, slot);
	const canvas = document.createElement("canvas");
	canvas.width = size.width;
	canvas.height = size.height;
	const context = canvas.getContext("2d", { willReadFrequently: true });
	if (!context) return null;
	context.imageSmoothingQuality = "high";
	context.drawImage(source, 0, 0, size.width, size.height);
	if (!(source instanceof HTMLImageElement)) source.close();
	if (!gray) return canvas;
	try {
		const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
		grayscalePixels(pixels.data);
		context.putImageData(pixels, 0, 0);
	} catch {
		return null;
	}
	return canvas;
}
/**
* The picture at `url` baked to cover `slot` (gray when asked), or null when it can't be loaded. A worker that answers
* nothing at all for `BAKE_WORKER_TIMEOUT_MS` (stopped under memory pressure, a fetch that hangs) is not waited on for
* good: it is retired and the bake moves to the main thread, so the picture's key never stays loading. A worker that
* answered other bakes meanwhile is only slow, and is given another period rather than moving the work back here.
*/
async function decodedBakedPicture(url, slot, gray, pixelate) {
	const baker = bakeWorker();
	if (!baker) return bakeOnMain(url, slot, gray, pixelate);
	const id = nextId++;
	const absolute = new URL(url, document.baseURI).href;
	const answer = await new Promise((resolve) => {
		let heard = answers;
		let timer;
		const expire = () => {
			if (worker === baker && answers !== heard) {
				heard = answers;
				timer = setTimeout(expire, BAKE_WORKER_TIMEOUT_MS);
				return;
			}
			pending.delete(id);
			resolve(UNAVAILABLE);
			if (worker === baker) retireWorker();
		};
		timer = setTimeout(expire, BAKE_WORKER_TIMEOUT_MS);
		pending.set(id, (reply) => {
			clearTimeout(timer);
			resolve(reply);
		});
		baker.postMessage({
			id,
			url: absolute,
			slot: {
				width: slot.width,
				height: slot.height
			},
			gray,
			...pixelate ? { pixelate } : {}
		});
	});
	if (answer === UNAVAILABLE) return bakeOnMain(url, slot, gray, pixelate);
	return answer ? canvasOf(answer) : null;
}
export { graySlotOf as a, grayKeyOf as i, decodedBakedPicture as n, scaledKeyOf as o, GRAY_BUCKETS as r, BAKE_WORKER_TIMEOUT_MS as t };
