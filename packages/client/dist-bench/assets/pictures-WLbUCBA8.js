import { t as canvasOf } from "./bitmap-canvas-DziMgXH3.js";
import { i as grayKeyOf, n as decodedBakedPicture, o as scaledKeyOf, r as GRAY_BUCKETS } from "./picture-bake-client-DwJB9Jvy.js";
import { t as focusedOffset } from "./focus-BvlFw55X.js";
// src/art/pictures.ts
/**
* One picture at random — never `avoidKey` (the one shown last time) unless it's the only one.
* `random` is `Math.random` by default and injectable for tests.
*/
function pickPicture(pool, avoidKey = null, random = Math.random) {
	if (pool.length === 0) return null;
	const candidates = pool.length > 1 ? pool.filter((art) => art.key !== avoidKey) : pool;
	return candidates[Math.min(candidates.length - 1, Math.floor(random() * candidates.length))] ?? null;
}
var inFlight = /* @__PURE__ */ new WeakMap();
var failureListeners = /* @__PURE__ */ new Set();
function ensurePictureLoaded(scene, picture, onReady) {
	return ensureTextureLoaded(scene, picture.key, () => decodedPicture(picture.url), onReady);
}
/**
* `ensurePictureLoaded` for a copy of the picture baked for the slot it is drawn in (`graySlotOf`, device pixels),
* off the main thread (`art/picture-bake-client.ts`): scaled to that size (issue #722), so a small tile doesn't upload
* a 2400 x 3600 picture, and gray when `gray` (issue #716), so a locked tile draws without a filter re-rendering it
* every frame. Returns the baked texture's key (`bakedKeyOf`).
*/
function ensureBakedPictureLoaded(scene, picture, slot, gray, onReady) {
	const exact = bakedKeyOf(picture, slot, gray);
	if (!scene.textures.exists(exact)) {
		const loaded = loadedCopyCovering(scene, picture, slot, gray);
		if (loaded) return loaded;
	}
	return ensureTextureLoaded(scene, exact, () => decodedBakedPicture(picture.url, slot, gray), onReady);
}
/** The key of a copy of `picture` already loaded that covers `slot`: a larger bucket's, or (in color) the original. */
function loadedCopyCovering(scene, picture, slot, gray) {
	const textures = scene.textures;
	for (const width of GRAY_BUCKETS) {
		if (width < slot.width) continue;
		for (const height of GRAY_BUCKETS) {
			if (height < slot.height) continue;
			const key = bakedKeyOf(picture, {
				width,
				height
			}, gray);
			if (textures.exists(key)) return key;
		}
	}
	return !gray && textures.exists(picture.key) ? picture.key : null;
}
/** The texture key of `picture`'s copy baked for `slot` (gray or not): what `ensureBakedPictureLoaded` loads. */
var bakedKeyOf = (picture, slot, gray) => gray ? grayKeyOf(picture.key, slot) : scaledKeyOf(picture.key, slot);
function ensureTextureLoaded(scene, key, decode, onReady) {
	const textures = scene.textures;
	if (textures.exists(key)) return key;
	let loads = inFlight.get(textures);
	if (!loads) {
		loads = /* @__PURE__ */ new Map();
		inFlight.set(textures, loads);
	}
	const waiting = loads.get(key);
	if (waiting) {
		if (!waiting.some((waiter) => waiter.scene === scene && waiter.onReady === onReady)) waiting.push({
			scene,
			onReady
		});
		return null;
	}
	const waiters = [{
		scene,
		onReady
	}];
	loads.set(key, waiters);
	const settle = (source) => {
		loads.delete(key);
		if (source && !textures.exists(key)) textures.addImage(key, source);
		notify(textures, loads, source ? waiters : []);
		if (!source) for (const listener of [...failureListeners]) listener(key);
	};
	decode().then(settle, () => settle(null));
	return null;
}
var notices = /* @__PURE__ */ new WeakMap();
/**
* Tells the waiters a picture is ready, once every picture still loading has arrived too (or `PICTURE_BATCH_MS` has
* passed). A screen redraws whole when art arrives, so the Saga's ten covers landing one by one redrew it ten times,
* about 21 s of frozen frames at Chrome's 6x CPU slowdown (#223); held together, they cost one redraw. A scene that
* passes the same callback for every picture is told once per batch.
*/
function notify(textures, loads, arrived) {
	let pending = notices.get(textures);
	if (!pending) {
		pending = {
			waiters: [],
			timer: null
		};
		notices.set(textures, pending);
	}
	for (const waiter of arrived) if (!pending.waiters.some((other) => other.scene === waiter.scene && other.onReady === waiter.onReady)) pending.waiters.push(waiter);
	const batch = pending;
	if (loads.size === 0) flushNotices(batch);
	else if (batch.waiters.length > 0 && batch.timer === null) batch.timer = setTimeout(() => flushNotices(batch), 300);
}
function flushNotices(pending) {
	if (pending.timer !== null) clearTimeout(pending.timer);
	pending.timer = null;
	for (const waiter of pending.waiters.splice(0)) if (waiter.scene.sys.isActive()) waiter.onReady();
}
/**
* The picture, decoded before it reaches the main thread. Handing WebGL a freshly loaded `Image` makes the upload
* decode it first, on the main thread, in the middle of a frame: one title wallpaper froze the Title for about 3 s at
* Chrome's 6x CPU slowdown (#223). `createImageBitmap` on the fetched file decodes on the browser's own image-decoding
* threads instead, so the frame only pays for the upload. Where that can't run (no `createImageBitmap`, a fetch the
* shell refuses), the picture loads as a plain `Image` as before.
*/
async function decodedPicture(url) {
	if (typeof createImageBitmap === "function" && typeof fetch === "function") try {
		const response = await fetch(url);
		if (response.ok) return canvasOf(await createImageBitmap(await response.blob()));
	} catch {}
	return new Promise((resolve) => {
		const image = new Image();
		image.onload = () => resolve(image);
		image.onerror = () => resolve(null);
		image.src = url;
	});
}
/**
* Where a picture of `image` (natural size) goes to cover `panel` edge to edge, cropping whichever
* dimension overflows: the scale to draw it at, and the crop rectangle in the picture's own pixels.
*/
function coverFit(image, panel, focus) {
	const scale = Math.max(panel.width / image.width, panel.height / image.height);
	const cropWidth = Math.min(image.width, panel.width / scale);
	const cropHeight = Math.min(image.height, panel.height / scale);
	return {
		scale,
		cropX: focusedOffset(image.width, cropWidth, focus?.x),
		cropY: focusedOffset(image.height, cropHeight, focus?.y),
		cropWidth,
		cropHeight
	};
}
export { pickPicture as i, ensureBakedPictureLoaded as n, ensurePictureLoaded as r, coverFit as t };
