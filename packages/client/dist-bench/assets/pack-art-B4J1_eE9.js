import { W as houseRuleMayRebuild } from "./pool-H7vPnMc2.js";
import "./src-CjKF1qqL.js";
import { _ as packIdOfCardCode, w as resolvePackCardImage, x as parsePackCardImagePath } from "./packs-Cx7JSjdH.js";
import { t as announceArtChange } from "./language-change-FOdj55m0.js";
import { v as setHouseRuleFaceSource, y as setPackArtResolver } from "./art-source-BkYxbMUr.js";
// src/art/pack-art.ts
/**
* Card pictures of installed custom packs (docs/custom-content-packs.md §7.4).
*
* A custom card (`x.<pack>.…`) has no scan under `assets/card-art/`: its picture is a file in the pack,
* `cards/<lang>/<code>.webp`, held in the `PackStore` and served as a same-origin `blob:` URL (WebGL takes no
* cross-origin texture). `art-source.ts`'s `artFor` asks `packArtFor` for it. The answer is synchronous, so the URL is
* resolved ahead of the ask: the first ask for a picture returns null (the card draws its generated frame, the
* designed fallback for a missing scan), starts the store read, and announces an art change when the URL is in, so the
* screens redraw and ask again. The texture key is `art:pack:<id>@<version>/<path>`: versioned, so an updated pack
* never draws the old version's texture, and a different language is a different path, hence a different key.
*
* `CardArt` calls `releasePackArt` when it evicts a texture: the blob URL is revoked through the store's own API and
* forgotten here, and the next ask for that picture (the usual thing after an eviction) resolves it afresh.
*
* No store import: the store is handed in (`setPackArt`), so this module is Vitest-testable without IndexedDB, and
* `card-art.ts` can import it without pulling the pack code into the board.
*/
var packs = /* @__PURE__ */ new Map();
var store;
/** Resolved blob URLs by texture key. */
var urls = /* @__PURE__ */ new Map();
/** Which pack file a texture key names, so an eviction can revoke exactly that file. */
var fileOfKey = /* @__PURE__ */ new Map();
/** Keys whose URL is being read from the store. */
var resolving = /* @__PURE__ */ new Set();
var announcedSignature = "";
var announceTimer;
/** The texture key of a pack picture. */
function packArtKey(id, version, path) {
	return `art:pack:${id}@${version}/${path}`;
}
/** Tells every screen showing art to ask again, once for a run of arrivals. */
function announceSoon() {
	if (announceTimer !== void 0) return;
	announceTimer = setTimeout(() => {
		announceTimer = void 0;
		announceArtChange();
	}, 80);
}
/**
* Replaces the set of packs whose pictures can be shown: the loaded packs' manifests and the store holding their
* files. Pictures of a pack that is gone or at another version are forgotten (the store has revoked their URLs on
* its own install and remove). Announces an art change when a pack is there to show, so a card drawn before the packs
* finished loading asks again.
*/
function setPackArt(manifests, from, unloaded = [], sources = /* @__PURE__ */ new Map()) {
	store = from;
	const previousSize = packs.size;
	packs = new Map([...unloaded.flatMap((manifest) => typeof manifest.cover === "string" && manifest.files.some((file) => file.path === manifest.cover) ? [[manifest.id, {
		id: manifest.id,
		version: manifest.version,
		languages: void 0,
		files: /* @__PURE__ */ new Set([manifest.cover]),
		pictures: void 0,
		houseRule: void 0
	}]] : []), ...manifests.map((manifest) => [manifest.id, {
		id: manifest.id,
		version: manifest.version,
		languages: manifest.languages,
		files: new Set(manifest.files.map((file) => file.path)),
		pictures: manifest.pictures,
		houseRule: manifest.houseRule,
		zipSha256: sources.get(manifest.id)
	}])]);
	for (const key of [...fileOfKey.keys()]) {
		const info = fileOfKey.get(key);
		const pack = packs.get(info.id);
		if (pack && key === packArtKey(pack.id, pack.version, info.path)) continue;
		urls.delete(key);
		fileOfKey.delete(key);
		resolving.delete(key);
	}
	for (const pack of packs.values()) {
		for (const path of pack.files) if (parsePackCardImagePath(path)) ensure(pack, path);
		for (const byCode of Object.values(pack.pictures ?? {})) for (const path of Object.values(byCode)) ensure(pack, path);
	}
	const signature = [...packs.values()].map((pack) => `${pack.id}@${pack.version}`).join(",");
	if (signature !== announcedSignature) {
		announcedSignature = signature;
		if (packs.size > 0 || previousSize > 0) announceSoon();
	}
}
/**
* The loaded packs' picture files, for Discord presence (issue #840): posted as they are (a `Set` survives the
* structured clone), so the main thread does no work for it. A pack held only for its Mod Store cover is listed too,
* harmlessly: no game uses its cards, and it has no card pictures.
*/
function presencePackTable() {
	return [...packs.values()].map(({ id, version, languages, files, zipSha256 }) => ({
		id,
		version,
		languages,
		files,
		zipSha256
	}));
}
/**
* The picture of custom card `code` in language `lang` (the player's, falling back to the pack's base language), or
* null when there is none yet: the pack is not loaded, has no picture for the card, or its URL is still being read
* (an art change is announced when it lands).
*/
function packArtFor(code, lang) {
	const id = packIdOfCardCode(code);
	const pack = id === void 0 ? void 0 : packs.get(id);
	if (!pack) return null;
	const path = resolvePackCardImage(pack.languages, code, lang, (candidate) => pack.files.has(candidate));
	if (path === void 0) return null;
	return sourceOf(pack, path);
}
/**
* A house-rule pack's rebuilt face of official face code `code` (`cards/<lang>/<code>.webp`), in `lang` or the pack's
* base language, or null when the pack is not a loaded house rule, has no such face, or its URL is still being read.
*/
function houseRuleFaceFor(packId, code, lang, version) {
	const pack = packs.get(packId);
	if (!pack?.houseRule) return null;
	if (version !== void 0 && pack.version !== version) return null;
	if (!houseRuleMayRebuild(pack.houseRule, code)) return null;
	const path = resolvePackCardImage(pack.languages, code, lang, (candidate) => pack.files.has(candidate));
	return path === void 0 ? null : sourceOf(pack, path);
}
/** The loaded house-rule pack that enables `mode`, by id. */
function packEnablingMode(mode) {
	for (const pack of packs.values()) if (pack.houseRule?.enablesMode === mode) return pack.id;
}
/**
* The full-bleed picture a pack gives `code` in `role` (`pack.json`'s `pictures`: `hero` for the hero select), or null
* when it has none or its URL is still being read. Same lifetime and key scheme as `packArtFor`.
*/
function packPictureFor(role, code) {
	const id = packIdOfCardCode(code);
	const pack = id === void 0 ? void 0 : packs.get(id);
	const path = pack?.pictures?.[role]?.[code];
	return pack && path !== void 0 && pack.files.has(path) ? sourceOf(pack, path) : null;
}
/**
* A file of pack `id` as a picture (a pack campaign's cover, `PackCampaign.art.cover`), or null when the pack is not
* loaded, does not list the file, or its URL is still being read (an art change is announced when it lands).
*/
function packFileArt(id, path) {
	const pack = packs.get(id);
	return pack?.files.has(path) ? sourceOf(pack, path) : null;
}
function sourceOf(pack, path) {
	const key = packArtKey(pack.id, pack.version, path);
	const url = urls.get(key);
	if (url !== void 0) return {
		key,
		url
	};
	ensure(pack, path);
	return null;
}
/** Starts reading one file's blob URL from the store, once; an art change is announced when it lands. */
function ensure(pack, path) {
	const key = packArtKey(pack.id, pack.version, path);
	if (store && !urls.has(key) && !resolving.has(key)) {
		resolving.add(key);
		fileOfKey.set(key, {
			id: pack.id,
			path
		});
		store.objectUrl(pack.id, path).then((resolved) => {
			if (!resolving.has(key)) return;
			if (resolved !== void 0) {
				urls.set(key, resolved);
				announceSoon();
			}
		}).catch(() => void 0).finally(() => resolving.delete(key));
	}
}
/** Whether `key` is a pack picture's texture key. */
var isPackArtKey = (key) => key.startsWith("art:pack:");
/**
* `CardArt` evicted this texture: revoke the blob URL it was loaded from and forget it. The next ask for the picture
* reads it from the store again. Any other key is none of this module's business.
*/
function releasePackArt(key) {
	const info = fileOfKey.get(key);
	if (!info) return;
	const held = urls.get(key);
	if (held !== void 0 && (leaseCounts.get(held) ?? 0) > 0) {
		revokeOnRelease.set(held, key);
		return;
	}
	store?.revoke(info.id, info.path);
	urls.delete(key);
}
/** How many consumers hold each blob URL (`leasePackUrl`). */
var leaseCounts = /* @__PURE__ */ new Map();
/** URLs whose eviction asked for a revoke while leased (url to its key): done when the last lease is released. */
var revokeOnRelease = /* @__PURE__ */ new Map();
/** Blob URLs `refreshPackArt` detached from the store while a decode read them: revoked when their last decode settles. */
var detachedUrls = /* @__PURE__ */ new Set();
/** How many `CardArt` decodes read each blob URL (a subset of `leaseCounts`). */
var decodeCounts = /* @__PURE__ */ new Map();
/**
* Holds the blob URL of pack picture `key` for a DOM consumer (a Lit panel's lazy `<img>`), so `releasePackArt`
* defers revoking it until every lease is released. Null when the URL is not resolved (an art change is announced
* when it arrives) or `key` is not a pack picture.
*/
function leasePackUrl(key, opts = {}) {
	const url = urls.get(key);
	if (url === void 0 || !isPackArtKey(key)) return null;
	leaseCounts.set(url, (leaseCounts.get(url) ?? 0) + 1);
	if (opts.decode) decodeCounts.set(url, (decodeCounts.get(url) ?? 0) + 1);
	if (opts.takesTexture) revokeOnRelease.delete(url);
	let released = false;
	return {
		url,
		release() {
			if (released) return;
			released = true;
			if (opts.decode) {
				const decodes = (decodeCounts.get(url) ?? 1) - 1;
				if (decodes > 0) decodeCounts.set(url, decodes);
				else {
					decodeCounts.delete(url);
					if (detachedUrls.delete(url)) URL.revokeObjectURL(url);
				}
			}
			const left = (leaseCounts.get(url) ?? 1) - 1;
			if (left > 0) {
				leaseCounts.set(url, left);
				return;
			}
			leaseCounts.delete(url);
			if (revokeOnRelease.get(url) === key) {
				revokeOnRelease.delete(url);
				if (urls.get(key) === url) releasePackArt(key);
			}
		}
	};
}
/**
* The leases one DOM screen holds, renewed on each redraw: `begin()`, then `image(source)` for every picture drawn,
* then `end()` once the new nodes are mounted (the old pass's leases are given back only then, so a picture never has
* a moment with no hold), and `dispose()` when the screen goes.
*/
var PackLeases = class {
	#held = [];
	#next = null;
	begin() {
		this.#next = [];
	}
	/** What to hand a DOM `<img>` for `source`: its URL (held while the screen shows it), and the key to re-resolve it by. */
	image(source) {
		if (!source) return { src: null };
		if (!isPackArtKey(source.key)) return { src: source.url };
		const lease = leasePackUrl(source.key);
		if (lease && this.#next) this.#next.push(lease);
		else lease?.release();
		return {
			src: lease?.url ?? source.url,
			retry: source.key
		};
	}
	end() {
		const old = this.#held;
		this.#held = this.#next ?? this.#held;
		this.#next = null;
		if (this.#held !== old) for (const lease of old) lease.release();
	}
	dispose() {
		for (const lease of [...this.#held, ...this.#next ?? []]) lease.release();
		this.#held = [];
		this.#next = null;
	}
};
/**
* A DOM picture failed to load `failedUrl` for `key`: the URL was revoked under it (or never good). Forgets it when it
* is still the current one and reads the file from the store afresh; an art change is announced when the new URL is
* in, so the screen asks again. A URL that is already newer just announces, so the screen redraws with it.
*/
function refreshPackArt(key, failedUrl) {
	const info = fileOfKey.get(key);
	if (!info) return;
	const current = urls.get(key);
	if (current !== void 0 && (failedUrl === void 0 || current === failedUrl)) {
		if ((decodeCounts.get(current) ?? 0) > 0) {
			const old = store?.detach?.(info.id, info.path);
			if (old === void 0) {
				revokeOnRelease.set(current, key);
				return;
			}
			detachedUrls.add(old);
			urls.delete(key);
			const pack = packs.get(info.id);
			if (pack && key === packArtKey(pack.id, pack.version, info.path)) ensure(pack, info.path);
			return;
		}
		store?.revoke(info.id, info.path);
		urls.delete(key);
		const pack = packs.get(info.id);
		if (pack && key === packArtKey(pack.id, pack.version, info.path)) ensure(pack, info.path);
	} else if (current !== void 0) announceSoon();
}
/**
* `source` as it stands now. A source held from before `releasePackArt` carries a revoked blob URL; asking for that
* would fail the load and mark the picture missing. This gives the fresh URL (reading it from the store again, and
* null until it arrives, when the change is announced). A pack source whose pack was removed or upgraded is null; any other source is returned as it is.
*/
function currentPackArt(source) {
	const info = fileOfKey.get(source.key);
	if (!info) return isPackArtKey(source.key) ? null : source;
	const url = urls.get(source.key);
	if (url !== void 0) return url === source.url ? source : {
		key: source.key,
		url
	};
	const pack = packs.get(info.id);
	if (pack && source.key === packArtKey(pack.id, pack.version, info.path)) ensure(pack, info.path);
	return null;
}
setPackArtResolver(packArtFor);
setHouseRuleFaceSource({
	face: houseRuleFaceFor,
	packEnabling: packEnablingMode
});
export { leasePackUrl as a, presencePackTable as c, setPackArt as d, isPackArtKey as i, refreshPackArt as l, currentPackArt as n, packFileArt as o, houseRuleFaceFor as r, packPictureFor as s, PackLeases as t, releasePackArt as u };
