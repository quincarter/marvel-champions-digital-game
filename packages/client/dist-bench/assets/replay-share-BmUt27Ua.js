import { t as syncServiceUrl } from "./transfer-config-C9eU-U5f.js";
import { n as WEB_VERSION_URL } from "./language-button-DwFagrJs.js";
// ../sync-worker/src/replay-protocol.ts
var REPLAY_ID_PATTERN = /^[A-Za-z0-9_-]{12}$/;
// src/replay/replay-link.ts
/**
* Sharing a replay by link (issue #693): the replay file goes up to the sync Worker (`POST /replay`, stored in R2) and
* comes back as a short id; the link is the game's web address with `#replay=<id>`. Opening such a link (Boot
* reads it once, like `#receive=`) fetches the file (`GET /replay/:id`) and plays it. A fragment never reaches a server.
*
* In the desktop and phone apps the page's own address is the webview's, which nobody else can open, so their links
* point at the web version instead.
*/
var REPLAY_LINK_TIMEOUT_MS = 2e4;
var defaultDeps = () => ({
	baseUrl: syncServiceUrl(),
	fetch: (...args) => globalThis.fetch(...args)
});
async function failureOf(response) {
	let reason = null;
	try {
		const body = await response.json();
		reason = typeof body.reason === "string" ? body.reason : null;
	} catch {
		reason = null;
	}
	if (response.status === 404 || reason === "not-found") return "not-found";
	if (response.status === 413 || reason === "too-large") return "too-large";
	if (response.status === 429 || reason === "rate-limited") return "rate-limited";
	if (reason === "full") return "full";
	return "unavailable";
}
async function call(deps, path, init) {
	if (!deps.baseUrl) return null;
	try {
		return await deps.fetch(`${deps.baseUrl}${path}`, {
			...init,
			signal: AbortSignal.timeout(REPLAY_LINK_TIMEOUT_MS)
		});
	} catch {
		return null;
	}
}
/** Uploads a replay file's bytes (`encodeReplay`'s text) and answers its id. */
async function uploadReplay(bytes, deps = defaultDeps()) {
	const response = await call(deps, "/replay", {
		method: "POST",
		headers: { "Content-Type": "text/plain; charset=utf-8" },
		body: new TextDecoder().decode(bytes)
	});
	if (!response) return {
		ok: false,
		failure: "unavailable"
	};
	if (!response.ok) return {
		ok: false,
		failure: await failureOf(response)
	};
	try {
		const { id } = await response.json();
		return REPLAY_ID_PATTERN.test(id) ? {
			ok: true,
			value: id
		} : {
			ok: false,
			failure: "unavailable"
		};
	} catch {
		return {
			ok: false,
			failure: "unavailable"
		};
	}
}
/** Fetches a shared replay's bytes by id. */
async function fetchReplay(id, deps = defaultDeps()) {
	if (!REPLAY_ID_PATTERN.test(id)) return {
		ok: false,
		failure: "not-found"
	};
	const response = await call(deps, `/replay/${id}`, { method: "GET" });
	if (!response) return {
		ok: false,
		failure: "unavailable"
	};
	if (!response.ok) return {
		ok: false,
		failure: await failureOf(response)
	};
	try {
		return {
			ok: true,
			value: new Uint8Array(await response.arrayBuffer())
		};
	} catch {
		return {
			ok: false,
			failure: "unavailable"
		};
	}
}
/**
* The link that opens replay `id`. `native` is true in the desktop and phone apps, whose own address no one else can
* open: their links go to the web version.
*/
function replayLinkOf(id, native, location = globalThis.location) {
	return `${native ? WEB_VERSION_URL : `${location.origin}${location.pathname}`}#replay=${id}`;
}
/**
* What a `#replay=` hash holds: the id, `"invalid"` for a link that names no replay, or null when there is no such hash.
* Any `#replay=` hash is removed from the address, so a reload doesn't reopen it.
*/
function takeReplayLink(location = globalThis.location, history = globalThis.history) {
	const match = /^#?replay=(.*)$/.exec(location.hash);
	if (!match) return null;
	history.replaceState(history.state, "", `${location.pathname}${location.search}`);
	let id;
	try {
		id = decodeURIComponent(match[1] ?? "");
	} catch {
		return "invalid";
	}
	return REPLAY_ID_PATTERN.test(id) ? id : "invalid";
}
// src/replay/replay-share.ts
/** Whether `cause` is the player closing a dialog or a share sheet: never a failure to report. */
function isAbort(cause) {
	return typeof cause === "object" && cause !== null && cause.name === "AbortError";
}
/** The message that says why a share made no link. */
function shareFailureKey(failure) {
	switch (failure) {
		case "full": return "replay.link.full";
		case "rate-limited": return "replay.link.rateLimited";
		case "too-large": return "replay.link.tooLarge";
		case "not-found": return "replay.link.gone";
		case "unavailable": return "replay.link.offline";
	}
}
/**
* Uploads a replay file's bytes and answers the link that opens it. `native`: the desktop and phone apps, whose links
* go to the web version.
*/
async function shareLinkOf(bytes, native, deps) {
	const uploaded = await uploadReplay(bytes, deps);
	if (!uploaded.ok) return uploaded;
	return {
		ok: true,
		url: replayLinkOf(uploaded.value, native)
	};
}
var browserOutlets = () => ({
	...typeof navigator.share === "function" ? { share: (data) => navigator.share(data) } : {},
	copy: (text) => navigator.clipboard.writeText(text)
});
/**
* Hands a link out: the share sheet where there is one (closing it counts as handled), else the clipboard. A browser
* that refuses both (iOS, once the press is too old after the upload) answers "manual": the screen shows the link to
* read, and pressing Share again tries again with it.
*/
async function deliverReplayLink(url, title, outlets = browserOutlets()) {
	if (outlets.share) try {
		await outlets.share({
			url,
			title
		});
		return "shared";
	} catch (cause) {
		if (isAbort(cause)) return "shared";
	}
	try {
		await outlets.copy(url);
		return "copied";
	} catch {
		return "manual";
	}
}
export { fetchReplay as a, uploadReplay as c, shareLinkOf as i, isAbort as n, replayLinkOf as o, shareFailureKey as r, takeReplayLink as s, deliverReplayLink as t };
