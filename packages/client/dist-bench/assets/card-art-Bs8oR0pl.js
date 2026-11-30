import { n as CARD_BACKS } from "./art-source-BkYxbMUr.js";
import { i as onLanguageChange, r as onArtChange } from "./language-change-FOdj55m0.js";
import { a as leasePackUrl, i as isPackArtKey, n as currentPackArt, u as releasePackArt } from "./pack-art-B4J1_eE9.js";
import { t as artBudgetBytes } from "./memory-budget-BnwtPa3n.js";
import { n as decodedBakedPicture } from "./picture-bake-client-DwJB9Jvy.js";
import { C as currentRenderScale } from "./widgets-BW_6LTr4.js";
// src/art/card-art.ts
/**
* Textures live on the game, not the scene, so this cache does too: one per
* `Phaser.Game`, shared by the board and every overlay above it.
*/
var caches = /* @__PURE__ */ new WeakMap();
/**
* Decoded bytes allowed resident at once. ~256 MB comfortably holds a full
* board plus an open overlay while keeping a long or repeated session from
* climbing toward the gigabytes that crashed a real game. Half that on iOS
* and in the WebKit desktop apps (`memory-budget.ts`, #871).
*/
var RESIDENT_BUDGET_BYTES = artBudgetBytes();
/**
* The three card backs are requested constantly (every hidden card in every
* hand/deck/discard) and are cheap relative to the budget, so they are kept
* out of eviction accounting entirely rather than fought over with the LRU
* sweep on every redraw.
*/
var PINNED_KEYS = new Set(Object.values(CARD_BACKS).map((back) => back.key));
/**
* The share of the screen's height the biggest card on a table takes (the villain, an identity, the main scheme), which
* is the height a scan is decoded to for the table. A scan is 900 pixels tall; a table card on a laptop is 200 to 300.
* Decoding every scan at full size kept three to five times the pixels any table card shows, and in the WebKit apps
* (the Mac and Linux desktop builds) each kept scan also costs a decoded copy beside its texture: a long game climbed
* ~180 MB a round. A card drawn bigger than this (the hover preview, Inspect) gets the full scan, `upgrade` below.
*/
var TABLE_SHARE = .34;
/** Never decoded smaller than this, whatever the window: a phone or a small window still shows crisp cards. */
var MIN_TABLE_HEIGHT = 360;
/** A slot this much taller than the table copy is still drawn from it: a few percent of upscaling doesn't show. */
var UPGRADE_SLACK = 1.12;
/**
* The full copy's size: the scan's own (`bakedSizeOf` never scales up; a scan is 900 pixels tall), but never taller
* than this, so one oversized picture can't take a large share of the budget and evict its own table copy.
*/
var FULL_SLOT = {
	width: 1,
	height: 1400
};
var FULL_SUFFIX = "#full";
/** The full-size copy's texture key, beside the table copy (which keeps the source's own key). */
var fullKeyOf = (key) => `${key}${FULL_SUFFIX}`;
var tableKeyOf = (key) => key.endsWith(FULL_SUFFIX) ? key.slice(0, -5) : key;
/** Decodes running at once. A cold screen asks for dozens of scans; each decode holds the whole scan while it runs. */
var MAX_DECODES = 4;
function cardArt(scene) {
	const existing = caches.get(scene.game);
	if (existing) return existing;
	const created = new CardArt();
	caches.set(scene.game, created);
	onLanguageChange(() => created.redrawAll());
	onArtChange(() => created.redrawAll());
	return created;
}
/** How long arrivals are gathered before the screens showing them redraw. Short enough to read as "the art popped in". */
var ARRIVAL_WINDOW_MS = 120;
/**
* What this cache tracks is deliberately *not* "has this scan arrived" — the
* texture manager already knows that, and a second answer to the same question
* is a second answer that can be wrong. So the texture manager decides what can
* be drawn, and this class only remembers what it alone knows: what has already
* been asked for (don't ask twice), what came back 404 (don't ask again, ever),
* and which keys are table copies with a full-size copy to be had.
*
* Scans are decoded by `picture-bake-client.ts` (in the picture-bake worker where
* there is one) rather than by Phaser's loader: the decode is scaled to the size
* the table needs, and the main thread only uploads the result. Textures belong to
* the game, so a scan that lands after the scene that asked for it closed is kept
* like any other.
*/
var CardArt = class {
	/** Keys asked for and not yet answered (or answered and resident). One scan is fetched once. */
	#requested = /* @__PURE__ */ new Set();
	/** Keys the server has no scan for. The generated frame is the answer for these. */
	#missing = /* @__PURE__ */ new Set();
	#listeners = /* @__PURE__ */ new Set();
	/** The source behind each table copy, so `upgrade` can fetch its full-size copy. */
	#sources = /* @__PURE__ */ new Map();
	/** Decoded byte size of every non-pinned texture currently resident. */
	#resident = /* @__PURE__ */ new Map();
	/** Tick a key was last asked for, by *any* scene. Lower = colder = evicted first. */
	#lastUsed = /* @__PURE__ */ new Map();
	#tick = 0;
	#notifyTimer = null;
	/** Decodes waiting for a free slot, oldest first. */
	#queue = [];
	#decoding = 0;
	/** A scan's own height once a full copy has been decoded, by url: no full copy is asked for a table copy as tall. */
	#nativeHeight = /* @__PURE__ */ new Map();
	#decode;
	#budget;
	#renderScale;
	constructor(deps = {}) {
		this.#decode = deps.decode ?? ((url, slot) => decodedBakedPicture(url, slot, false));
		this.#budget = deps.budgetBytes ?? RESIDENT_BUDGET_BYTES;
		this.#renderScale = deps.renderScale ?? currentRenderScale;
	}
	/**
	* Called when art arrives, so the board can redraw with it. `why` is "arrival" for scans landing, and "all" when
	* every face may have a new source (a card language switch, a pack's pictures): a screen that fills tiles in place
	* (`art/art-slot.ts`) draws itself again for "all", since its tiles were drawn from the old sources.
	*/
	onArrived(listener) {
		this.#listeners.add(listener);
		return () => this.#listeners.delete(listener);
	}
	/**
	* The texture key if the scan is on hand, else null — and the scan is asked
	* for. Callers draw their frame either way and get a redraw later. The key is
	* the table copy's; `drawArt` swaps in the full-size copy for a slot that
	* needs it.
	*/
	request(scene, held) {
		if (!held) return null;
		const source = currentPackArt(held);
		if (!source) return null;
		this.#lastUsed.set(source.key, ++this.#tick);
		if (scene.textures.exists(source.key)) {
			this.#sources.set(source.key, source);
			return source.key;
		}
		const full = fullKeyOf(source.key);
		if (scene.textures.exists(full)) {
			this.#lastUsed.set(full, this.#tick);
			this.#sources.set(source.key, source);
			return full;
		}
		if (this.#missing.has(source.key)) return null;
		this.#sources.set(source.key, source);
		this.#load(scene.textures, source.key, source.url, this.#tableSlot(scene));
		return null;
	}
	/**
	* The key to draw `key` from in a slot `slotHeight` game units tall: the table
	* copy while it is big enough for the slot, else the full-size copy once it
	* has arrived (asked for here, and the screens redraw when it lands). Any key
	* this cache did not load is its own answer.
	*/
	upgrade(scene, key, slotHeight) {
		if (key.endsWith(FULL_SUFFIX)) return key;
		const held = this.#sources.get(key);
		if (!held || !scene.textures.exists(key)) return key;
		const source = currentPackArt(held);
		if (!source) return key;
		this.#sources.set(key, source);
		const height = scene.textures.get(key).getSourceImage().height;
		if (!height || slotHeight * this.#renderScale() <= height * UPGRADE_SLACK) return key;
		const native = this.#nativeHeight.get(source.url);
		if (native !== void 0 && native <= height) return key;
		const full = fullKeyOf(key);
		this.#lastUsed.set(full, ++this.#tick);
		this.#lastUsed.set(key, this.#tick);
		if (scene.textures.exists(full)) return full;
		this.#load(scene.textures, full, source.url, FULL_SLOT);
		return key;
	}
	/**
	* The full-size copy's key while it is on its way for a slot that `upgrade` found too big for the table copy `key`,
	* else null: a screen that draws only on arrivals it waits for (the hover preview) waits for this one too.
	*/
	fullOnTheWay(key) {
		const full = fullKeyOf(key);
		return this.#requested.has(full) && !this.#resident.has(full) ? full : null;
	}
	/** Tells every screen showing art to redraw, as an arrival does (a card language switch). */
	redrawAll() {
		this.#fireListeners("all");
	}
	/** True when the server has said it has no scan for this key. */
	isMissing(key) {
		return this.#missing.has(key);
	}
	/** Test/diagnostic hook: decoded bytes currently counted as resident. */
	residentBytes() {
		let total = 0;
		for (const bytes of this.#resident.values()) total += bytes;
		return total;
	}
	/** Test/diagnostic hook: decodes running now, and sources remembered. */
	get stats() {
		return {
			decoding: this.#decoding,
			queued: this.#queue.length,
			sources: this.#sources.size
		};
	}
	/** The table copy's size: a share of the screen's height in device pixels, never below a floor. */
	#tableSlot(scene) {
		const screen = (scene.scale?.height ?? 0) * this.#renderScale();
		return {
			width: 1,
			height: Math.max(MIN_TABLE_HEIGHT, Math.round(screen * TABLE_SHARE))
		};
	}
	/** Queues a decode; at most `MAX_DECODES` run at once, so a cold screen of new cards doesn't decode them all at once. */
	#load(textures, key, url, slot) {
		if (this.#requested.has(key)) return;
		this.#requested.add(key);
		this.#queue.push({
			textures,
			key,
			url,
			slot
		});
		this.#pump();
	}
	#pump() {
		while (this.#decoding < MAX_DECODES) {
			const job = this.#queue.shift();
			if (!job) return;
			const table = job.key.endsWith(FULL_SUFFIX) ? job.key.slice(0, -5) : job.key;
			if (currentPackArt({
				key: table,
				url: job.url
			})?.url !== job.url) {
				this.#requested.delete(job.key);
				continue;
			}
			this.#decoding++;
			const lease = leasePackUrl(table, {
				decode: true,
				takesTexture: table === job.key
			});
			this.#decode(job.url, job.slot).then((canvas) => this.#landed(job, canvas), () => this.#requested.delete(job.key)).finally(() => {
				this.#decoding--;
				lease?.release();
				this.#pump();
			});
		}
	}
	#landed(job, canvas) {
		const { textures, key } = job;
		const full = key.endsWith(FULL_SUFFIX);
		if (!canvas) {
			if (full) this.#requested.delete(key);
			else if (isPackArtKey(key) && currentPackArt({
				key: tableKeyOf(key),
				url: job.url
			})?.url !== job.url) this.#requested.delete(key);
			else this.#missing.add(key);
		} else if (full && this.#tableCovers(textures, key, canvas.height)) {
			this.#nativeHeight.set(job.url, canvas.height);
			this.#requested.delete(key);
			canvas.width = 0;
			canvas.height = 0;
		} else if (!this.#requested.has(key) || textures.exists(key)) {
			canvas.width = 0;
			canvas.height = 0;
		} else {
			if (full) this.#nativeHeight.set(job.url, canvas.height);
			textures.addImage(key, canvas);
			this.#track(textures, key);
		}
		this.#notify();
	}
	/** Whether the table copy of a full key is already as tall as the full scan turned out to be. */
	#tableCovers(textures, key, height) {
		const table = key.slice(0, -5);
		return textures.exists(table) && textures.get(table).getSourceImage().height >= height;
	}
	/**
	* Records a freshly-loaded texture's decoded size and sweeps the
	* least-recently-used ones out if that pushes residency over budget.
	*/
	#track(textures, key) {
		if (PINNED_KEYS.has(key)) return;
		if (!textures.exists(key)) return;
		const image = textures.get(key).getSourceImage();
		const bytes = (image.width ?? 0) * (image.height ?? 0) * 4;
		this.#resident.set(key, bytes);
		this.#evict(textures);
	}
	/**
	* Removes the coldest non-pinned textures until residency is back under
	* budget. A removed key is also dropped from `#requested` so asking for it
	* again (the ordinary thing to happen the next time it's drawn) reloads it
	* rather than silently returning null forever.
	*/
	#evict(textures) {
		if (this.residentBytes() <= this.#budget) return;
		const coldestFirst = [...this.#resident.keys()].sort((a, b) => (this.#lastUsed.get(a) ?? 0) - (this.#lastUsed.get(b) ?? 0));
		for (const key of coldestFirst) {
			if (this.residentBytes() <= this.#budget) break;
			this.#resident.delete(key);
			this.#lastUsed.delete(key);
			this.#requested.delete(key);
			if (textures.exists(key)) {
				const source = textures.get(key).getSourceImage();
				textures.remove(key);
				if (typeof HTMLCanvasElement !== "undefined" && source instanceof HTMLCanvasElement) {
					source.width = 0;
					source.height = 0;
				}
			}
			const table = key.endsWith(FULL_SUFFIX) ? key.slice(0, -5) : key;
			const url = this.#sources.get(table)?.url;
			if (!textures.exists(table) && !textures.exists(fullKeyOf(table)) && !this.#requested.has(table)) {
				this.#sources.delete(table);
				if (url !== void 0) this.#nativeHeight.delete(url);
			}
			if (key.endsWith(FULL_SUFFIX)) continue;
			if (url !== void 0) releasePackArt(key);
		}
	}
	/**
	* Coalesces a run of arrivals into one redraw, so eight cards cost one pass. Over a window rather than a frame:
	* scans stream in across many frames, every listener rebuilds its whole screen, and one rebuild per frame for the
	* length of a download is what made a list of thumbnails (Rules reference, the roster) stutter on a tablet.
	*/
	#notify() {
		if (this.#notifyTimer !== null) return;
		this.#notifyTimer = setTimeout(() => {
			this.#notifyTimer = null;
			this.#fireListeners();
		}, ARRIVAL_WINDOW_MS);
	}
	#fireListeners(why = "arrival") {
		for (const listener of [...this.#listeners]) listener(why);
	}
};
/**
* The texture key `drawArt` draws `given` from in `rect`: the table copy, or the full-size copy once it is in for a
* slot too big for the table copy (asked for here). Null when `given` is not a texture. A screen that keeps what it
* drew compares this key's texture with the one it drew from, so a full copy arriving, or evicted while the table copy
* stays, is noticed.
*/
function artKeyFor(scene, given, rect, options = {}) {
	if (!given || !scene.textures.exists(given)) return null;
	const table = scene.textures.get(given).getSourceImage();
	if (!table.width || !table.height) return null;
	const scale = (options.fit ?? "contain") === "cover" ? Math.max(rect.width / table.width, rect.height / table.height) : Math.min(rect.width / table.width, rect.height / table.height);
	return cardArt(scene).upgrade(scene, given, table.height * scale);
}
/**
* Draws a loaded scan into `rect`. Returns null when the key isn't a texture,
* so a caller can draw its own frame in the same pass without asking twice.
*
* `cover` crops in texture space and shifts the image back by the crop offset:
* Phaser keeps a cropped object's frame layout, so the visible piece would
* otherwise land one crop-origin to the right of where it belongs.
*
* A scan is kept at the size the table needs (`CardArt`); a slot bigger than
* that (the hover preview, Inspect) is drawn from the full-size scan once it
* arrives, and from the table copy until then.
*/
function drawArt(scene, given, rect, options = {}) {
	if (!given || !scene.textures.exists(given)) return null;
	const fit = options.fit ?? "contain";
	const fitScale = (width, height) => fit === "cover" ? Math.max(rect.width / width, rect.height / height) : Math.min(rect.width / width, rect.height / height);
	const key = artKeyFor(scene, given, rect, options);
	if (!key) return null;
	const size = scene.textures.get(key).getSourceImage();
	const sourceWidth = size.width;
	const sourceHeight = size.height;
	if (!sourceWidth || !sourceHeight) return null;
	const scale = fitScale(sourceWidth, sourceHeight);
	const image = scene.add.image(0, 0, key).setOrigin(0, 0).setScale(scale).setAlpha(options.alpha ?? 1);
	if (fit === "contain") {
		image.setPosition(rect.x + (rect.width - sourceWidth * scale) / 2, rect.y + (rect.height - sourceHeight * scale) / 2);
		return image;
	}
	const visibleWidth = Math.min(sourceWidth, rect.width / scale);
	const visibleHeight = Math.min(sourceHeight, rect.height / scale);
	const cropX = (sourceWidth - visibleWidth) / 2;
	const focus = options.focusY ?? .34;
	const cropY = Math.max(0, Math.min(sourceHeight - visibleHeight, (sourceHeight - visibleHeight) * focus));
	image.setCrop(cropX, cropY, visibleWidth, visibleHeight);
	image.setPosition(rect.x - cropX * scale, rect.y - cropY * scale);
	return image;
}
export { drawArt as n, cardArt as t };
