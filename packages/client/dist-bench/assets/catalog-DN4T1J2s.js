const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/native-http-C0sqdUZj.js","assets/native-http-C5JmkUCi.js","assets/preload-helper-BhofnfyO.js"])))=>i.map(i=>d[i]);
import "./src-CjKF1qqL.js";
import { n as detectPlatform } from "./platform-gHsC5gzk.js";
import { t as __vitePreload } from "./preload-helper-BhofnfyO.js";
import { f as isPackId, r as PACK_KINDS } from "./packs-Cx7JSjdH.js";
// src/packs/pack-fetch.ts
/**
* How the Mod Store reaches the pack host. The web fetches `packs.<domain>` with CORS (the bucket's CORS policy allows
* the site). A packaged app goes through the native HTTP stack instead, as MarvelCDB requests do
* (`platform/native-http.ts`), so its `tauri.localhost` / `capacitor://` origin never needs a CORS entry.
*
* Every response is size-capped: the caller's `maxBytes` (an install passes the catalog's `zipBytes`), never above
* `HARD_CAP_BYTES`. An oversized `content-length` is refused before the body is read; on the web a body without a
* length is cut at the cap as it streams. The desktop app (Tauri) streams the same way, so an install shows download
* progress; Capacitor cannot stream, see `nativeGet`.
*/
/** No store download, catalog or preview is bigger than this, whatever a URL claims. */
var HARD_CAP_BYTES = 268435456;
var ResponseTooLargeError = class extends Error {
	constructor(maxBytes) {
		super(`The response is larger than ${maxBytes} bytes`);
		this.name = "ResponseTooLargeError";
	}
};
function capOf(maxBytes) {
	return Math.min(maxBytes ?? 268435456, HARD_CAP_BYTES);
}
/** The response with a body that errors once more than `max` bytes have passed through it. */
function capResponse(response, max) {
	if (Number(response.headers.get("content-length")) > max) {
		response.body?.cancel();
		throw new ResponseTooLargeError(max);
	}
	if (!response.body) return response;
	let seen = 0;
	const limiter = new TransformStream({ transform(chunk, controller) {
		seen += chunk.byteLength;
		if (seen > max) controller.error(new ResponseTooLargeError(max));
		else controller.enqueue(chunk);
	} });
	return new Response(response.body.pipeThrough(limiter), {
		status: response.status,
		statusText: response.statusText,
		headers: response.headers
	});
}
function packFetchFor(platform = detectPlatform()) {
	if (platform === "web") return async (url, init) => {
		const { maxBytes, ...rest } = init ?? {};
		return capResponse(await fetch(url, rest), capOf(maxBytes));
	};
	if (platform === "tauri") return async (url, init) => {
		const { tauriFetch } = await __vitePreload(async () => {
			const { tauriFetch } = await import("./native-http-C0sqdUZj.js");
			return { tauriFetch };
		}, __vite__mapDeps([0,1,2]));
		return capResponse(await tauriFetch(url), capOf(init?.maxBytes));
	};
	return async (url, init) => {
		const { nativeGet, NativeTooLargeError } = await __vitePreload(async () => {
			const { nativeGet, NativeTooLargeError } = await import("./native-http-C0sqdUZj.js");
			return {
				nativeGet,
				NativeTooLargeError
			};
		}, __vite__mapDeps([0,1,2]));
		const max = capOf(init?.maxBytes);
		let response;
		try {
			response = await nativeGet(platform, url, "bytes", max);
		} catch (error) {
			if (error instanceof NativeTooLargeError) throw new ResponseTooLargeError(max);
			throw error;
		}
		const body = response.body.buffer.slice(response.body.byteOffset, response.body.byteOffset + response.body.byteLength);
		const headers = { "content-length": String(response.body.byteLength) };
		if (response.contentType) headers["content-type"] = response.contentType;
		const noBody = response.status === 204 || response.status === 205 || response.status === 304;
		return new Response(noBody ? null : body, {
			status: response.status,
			headers
		});
	};
}
var CATALOG_CACHE_KEY = "mc-pack-catalog";
var cachedListeners = /* @__PURE__ */ new Set();
/** Calls `listener` each time a freshly fetched catalog is cached (Discord presence rereads it, issue #840). */
function onCatalogCached(listener) {
	cachedListeners.add(listener);
	return () => void cachedListeners.delete(listener);
}
var isRecord = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var isString = (v) => typeof v === "string";
var isStringArray = (v) => Array.isArray(v) && v.every(isString);
var SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
var SHA256 = /^[0-9a-f]{64}$/;
function validVersion(v) {
	return isRecord(v) && isString(v.manifest) && isString(v.base) && isString(v.zip) && (v.zipFallback === void 0 || isString(v.zipFallback)) && (v.preview === void 0 || isString(v.preview)) && typeof v.zipBytes === "number" && Number.isInteger(v.zipBytes) && v.zipBytes > 0 && isString(v.zipSha256) && SHA256.test(v.zipSha256) && isRecord(v.requires) && isString(v.requires.app) && (v.requires.dslFeatures === void 0 || isStringArray(v.requires.dslFeatures)) && (v.requires.packs === void 0 || isStringArray(v.requires.packs));
}
function validEntry(e) {
	return isRecord(e) && isString(e.id) && isPackId(e.id) && isString(e.kind) && PACK_KINDS.includes(e.kind) && isString(e.name) && isString(e.creator) && (e.authors === void 0 || isStringArray(e.authors)) && isString(e.summary) && isStringArray(e.tags) && (e.thumbnail === void 0 || isString(e.thumbnail)) && isString(e.approved) && isString(e.latest) && typeof e.withdrawn === "boolean" && isRecord(e.versions) && Object.keys(e.versions).every((key) => SEMVER.test(key)) && Object.values(e.versions).every(validVersion) && Object.prototype.hasOwnProperty.call(e.versions, e.latest);
}
/** The index when `data` has the catalog's shape. Entries that are malformed are dropped, not fatal. */
function parseCatalog(data) {
	if (!isRecord(data) || data.schema !== 2 || !isString(data.generated)) return void 0;
	if (!Array.isArray(data.packs)) return void 0;
	return {
		schema: 2,
		generated: data.generated,
		packs: data.packs.filter(validEntry)
	};
}
function defaultStorage() {
	try {
		return typeof localStorage === "undefined" ? null : localStorage;
	} catch {
		return null;
	}
}
/** The cached copy, if there is a valid one. */
function cachedCatalog(storage = defaultStorage()) {
	try {
		const raw = storage?.getItem(CATALOG_CACHE_KEY);
		return raw ? parseCatalog(JSON.parse(raw)) : void 0;
	} catch {
		return;
	}
}
/** How far ahead of this device's clock a catalog's `generated` time may be before it is not believed. */
var FUTURE_SLACK_MS = 864e5;
/** A catalog's `generated` instant, or undefined when it is not a date or is implausibly far in the future. */
function generatedAt(index, now) {
	const at = Date.parse(index.generated);
	return Number.isFinite(at) && at <= now + FUTURE_SLACK_MS ? at : void 0;
}
/**
* True when `a` is a strictly newer catalog than `b`, by their `generated` instants (parsed, so offsets and fractions
* compare correctly). A copy whose time is missing, malformed or far in the future never counts as newer, so a bad
* saved copy can't pin the store; against such a copy any good one is newer.
*/
function isNewerCatalog(a, b, now = Date.now()) {
	const at = generatedAt(a, now);
	if (at === void 0) return false;
	const bt = generatedAt(b, now);
	return bt === void 0 || at > bt;
}
/**
* Keeps `index` as the last good copy and tells the `onCatalogCached` listeners. A copy older than the saved one (two
* requests that cross, a stale CDN answer) never replaces it (`isNewerCatalog`).
*/
function saveCatalog(index, storage = defaultStorage()) {
	if (!storage) return;
	const saved = cachedCatalog(storage);
	if (saved && isNewerCatalog(saved, index)) return;
	try {
		storage.setItem(CATALOG_CACHE_KEY, JSON.stringify(index));
	} catch {
		return;
	}
	for (const listener of [...cachedListeners]) try {
		listener();
	} catch {}
}
/** Fetches the catalog; on any failure falls back to the cached copy, and throws only when there is neither. */
async function loadCatalog(deps = {}) {
	const storage = deps.storage === void 0 ? defaultStorage() : deps.storage;
	const doFetch = deps.fetch ?? packFetchFor();
	try {
		const response = await doFetch(deps.url ?? "/packs/index.json", { cache: "no-cache" });
		if (!response.ok) throw new Error(`Catalog request failed (${response.status})`);
		const index = parseCatalog(await response.json());
		if (!index) throw new Error("The pack catalog has an unexpected shape");
		saveCatalog(index, storage);
		const saved = cachedCatalog(storage);
		return {
			index: saved && isNewerCatalog(saved, index) ? saved : index,
			offline: false
		};
	} catch (error) {
		const cached = cachedCatalog(storage);
		if (cached) return {
			index: cached,
			offline: true
		};
		throw error;
	}
}
export { onCatalogCached as a, loadCatalog as i, cachedCatalog as n, saveCatalog as o, isNewerCatalog as r, packFetchFor as s, CATALOG_CACHE_KEY as t };
