import { a as tPlural, i as t } from "./translate-7QrPtBxA.js";
import { t as syncServiceUrl } from "./transfer-config-C9eU-U5f.js";
import { r as parseSaveFile } from "./save-file-DTKmYj8o.js";
import { a as randomCode, f as isRoomCode, i as proofOf, l as CODE_ALPHABET, n as newKeyPart, o as sealPayload, r as openSealed, u as PROOF_HEADER } from "./transfer-crypto-CDXswlv2.js";
/** A record key is 32 bytes in unpadded base64url. */
var RECORD_KEY_PATTERN = /^[A-Za-z0-9_-]{43}$/;
var MAX_RECORD_BYTES = 524288;
var MAX_BATCH_BYTES = 2097152;
var RECOVERY_CHAR = new RegExp(`^[${CODE_ALPHABET}]{25}$`);
/** A typed recovery code in any case and grouping; `null` unless it is 25 good characters. */
function parseRecoveryCode(input) {
	const code = input.toUpperCase().replace(/[\s\-.]+/g, "");
	return RECOVERY_CHAR.test(code) ? code : null;
}
/** "ABCDE-FGHJK-MNPQR-STUVW-XYZ23" */
function formatRecoveryCode(code) {
	return code.match(/.{1,5}/g).join("-");
}
// src/save-data/transfer-client.ts
/**
* Sending a save to another device and receiving one, over the sync Worker (`@mc/sync-worker/protocol`). What the
* save becomes on the wire is made in `transfer-crypto.ts`; this file is the two requests and one plain answer for
* every way they can go wrong, so a screen shows a sentence per failure and never inspects a status code.
*/
/** How long a request may take before it counts as the service being unavailable. */
var TRANSFER_TIMEOUT_MS = 2e4;
function defaultDeps() {
	return {
		baseUrl: syncServiceUrl(),
		fetch: (...args) => globalThis.fetch(...args)
	};
}
async function reasonOf(response) {
	try {
		const body = await response.json();
		return typeof body.reason === "string" ? body.reason : null;
	} catch {
		return null;
	}
}
async function failureOf(response) {
	const { status } = response;
	const reason = await reasonOf(response);
	if (status === 404 || reason === "not-found") return { kind: "not-found" };
	if (status === 413 || reason === "too-large") return { kind: "too-large" };
	if (status === 429) return { kind: reason === "blocked" ? "blocked" : "rate-limited" };
	return { kind: "unavailable" };
}
async function request(deps, path, init) {
	if (!deps.baseUrl) return { failure: { kind: "unavailable" } };
	try {
		const signal = AbortSignal.timeout(TRANSFER_TIMEOUT_MS);
		return { response: await deps.fetch(`${deps.baseUrl}${path}`, {
			...init,
			signal
		}) };
	} catch {
		return { failure: { kind: "unavailable" } };
	}
}
async function sendSaveFile(file, deps = defaultDeps()) {
	return await sendPayload(new TextEncoder().encode(JSON.stringify(file)), deps);
}
/**
* Seals any bytes and uploads them to a new room; `sendSaveFile` and the sync link share it. The key defaults to a
* fresh 4-character key part (the typed transfer); the sync link passes a long one, which rides only in a QR fragment.
*/
async function sendPayload(payload, deps = defaultDeps(), key) {
	let keyPart;
	let body;
	let proof;
	try {
		keyPart = key ?? newKeyPart();
		body = await sealPayload(payload, keyPart);
		proof = await proofOf(keyPart);
	} catch {
		return {
			ok: false,
			failure: { kind: "unsupported" }
		};
	}
	const sent = await request(deps, "/transfer", {
		method: "POST",
		headers: {
			"Content-Type": "application/octet-stream",
			[PROOF_HEADER]: proof
		},
		body: new Uint8Array(body)
	});
	if ("failure" in sent) return {
		ok: false,
		failure: sent.failure
	};
	if (sent.response.status !== 201) return {
		ok: false,
		failure: await failureOf(sent.response)
	};
	try {
		const created = await sent.response.json();
		if (!isRoomCode(created.code) || !Number.isFinite(created.expiresAt)) return {
			ok: false,
			failure: { kind: "unavailable" }
		};
		return {
			ok: true,
			code: {
				room: created.code,
				keyPart
			},
			expiresAt: created.expiresAt
		};
	} catch {
		return {
			ok: false,
			failure: { kind: "unavailable" }
		};
	}
}
async function receiveSaveFile(code, deps = defaultDeps()) {
	const got = await receivePayload(code, deps);
	if (!got.ok) return got;
	if (isSyncLinkText(got.text)) return {
		ok: false,
		failure: {
			kind: "damaged",
			detail: "This is a device-sync link, not a save: use Link a device."
		}
	};
	const parsed = parseSaveFile(got.text);
	if (!parsed.ok) return {
		ok: false,
		failure: {
			kind: "damaged",
			detail: parsed.error
		}
	};
	return {
		ok: true,
		file: parsed.file
	};
}
/**
* True for the small JSON a sync link sends, so a save screen can say what it was given. The kind is spelled out here
* because `sync/sync-link.ts` imports this file; importing it back would be a cycle.
*/
function isSyncLinkText(text) {
	try {
		return JSON.parse(text)?.kind === "mc-sync-link";
	} catch {
		return false;
	}
}
/** Fetches and opens a room's upload, returning the decrypted text; the caller decides what it must parse as. */
async function receivePayload(code, deps = defaultDeps()) {
	let proof;
	try {
		proof = await proofOf(code.keyPart);
	} catch {
		return {
			ok: false,
			failure: { kind: "unsupported" }
		};
	}
	const got = await request(deps, `/transfer/${encodeURIComponent(code.room)}`, {
		method: "GET",
		headers: { [PROOF_HEADER]: proof }
	});
	if ("failure" in got) return {
		ok: false,
		failure: got.failure
	};
	if (!got.response.ok) return {
		ok: false,
		failure: await failureOf(got.response)
	};
	let bytes;
	try {
		bytes = new Uint8Array(await got.response.arrayBuffer());
	} catch {
		return {
			ok: false,
			failure: { kind: "unavailable" }
		};
	}
	let text;
	try {
		text = await openSealed(bytes, code.keyPart);
	} catch (error) {
		return {
			ok: false,
			failure: {
				kind: "damaged",
				detail: error instanceof Error ? error.message : String(error)
			}
		};
	}
	return {
		ok: true,
		text
	};
}
// src/sync/sync-link.ts
/**
* Linking a new device to a sync space (issue #276, step 2): the recovery code travels once, encrypted, through a
* save-transfer room (`save-data/transfer-client.ts`). The room protocol and the failure kinds are the transfer ones;
* only the payload (a tiny JSON, not a save file) and the key differ.
*
* Threat model, and why the key is long: the typed save transfer seals under a 4-character key part (~20 bits), which
* is fine for a save because the server never releases the upload to a wrong proof, but the Worker's operator sees the
* proof and the ciphertext and could brute-force 20 bits offline in moments. For a save that is accepted; for the
* recovery code it would hand the operator the space for good. So a link is sealed under a 22-character random key
* (log2(31) x 22 = ~109 bits) that is never typed and never sent to the server: it travels only in a QR code's link
* fragment (`#link=<ROOM>.<KEY>`, and a fragment never reaches a server). The proof and the AES key are derived from it
* by the same HKDF steps as a key part, but 2^109 guesses are out of reach, so the operator sees nothing that yields the
* recovery code from the QR link. A player without a camera can type a short link code (below) or the 25-character recovery code
* itself on the second device.
*
* The typed link code (accepted tradeoff, owner decision 2026-10-22): next to the QR link, `sendSyncLink` also uploads
* the same payload to a second room sealed under 8 random decimal digits, shown as "ABCD-EFGH 1234-5678" (room, then
* digits), for a player who cannot scan. Two rooms, not one, because a room holds one proof and one ciphertext. The
* digits are ~27 bits (10^8). Proof and seal come from them with the same HKDF construction as the typed transfer key
* part (save-data/transfer-crypto.ts); stretching with PBKDF2 would not help, because an operator holding the proof
* and ciphertext can still try every digit string offline. So: whoever runs the Worker holds the proof and the
* ciphertext of that room during its 15-minute window and could brute-force the digits offline. That yields the
* recovery code, and so lasting access to that player's space. The owner accepted this for game saves. The QR link
* (~109 bits) and the recovery code itself are unaffected. Outsiders get at most 5 guesses per code: the room deletes
* its upload after 5 wrong proofs, and the Worker blocks an address after repeated failed fetches; this file relies
* on that and adds nothing.
*/
var SYNC_LINK_KIND = "mc-sync-link";
var KEY_CHARS = new RegExp(`^[${CODE_ALPHABET}]{22}$`);
/** The `#link=ROOM.KEY` fragment a link's QR code carries. */
function linkFragmentOf(link) {
	return `link=${link.room}.${link.key}`;
}
/** Reads `#link=ROOM.KEY` (with or without the `#`, any case); `null` for any other hash. */
function parseLinkFragment(hash) {
	const match = /^#?link=([A-Za-z0-9]{8})\.([A-Za-z0-9]{22})$/.exec(hash.trim());
	if (!match) return null;
	const room = match[1].toUpperCase();
	const key = match[2].toUpperCase();
	return isRoomCode(room) && KEY_CHARS.test(key) ? {
		room,
		key
	} : null;
}
/** "ABCD-EFGH 1234-5678": the room, then the digits, in groups of four. */
function formatLinkCode(code) {
	return `${code.room.slice(0, 4)}-${code.room.slice(4)} ${code.digits.slice(0, 4)}-${code.digits.slice(4)}`;
}
/** A typed link code in any case and grouping; `null` unless 8 characters of the alphabet then 8 digits. */
function parseLinkCode(input) {
	const text = input.toUpperCase().replace(/[\s\-.]+/g, "");
	if (text.length !== 16) return null;
	const room = text.slice(0, 8);
	const digits = text.slice(8);
	return isRoomCode(room) && /^[0-9]{8}$/.test(digits) ? {
		room,
		digits
	} : null;
}
/** Eight decimal digits, uniformly: bytes of 250 and above are rejected (256 is not a multiple of 10). */
function newLinkDigits(random = (n) => crypto.getRandomValues(new Uint8Array(n))) {
	let out = "";
	while (out.length < 8) for (const byte of random(16)) {
		if (byte >= 250) continue;
		out += String(byte % 10);
		if (out.length === 8) break;
	}
	return out;
}
/** A fresh long link key. */
function newLinkKey(random) {
	return randomCode(22, random);
}
var damaged = (detail) => ({
	ok: false,
	failure: {
		kind: "damaged",
		detail
	}
});
/**
* Puts the recovery code in two new transfer rooms: one under a long key (show `linkFragmentOf(link)` as a QR code)
* and one under 8 digits (show `formatLinkCode(typed)`). If the second upload fails the whole send fails.
*/
async function sendSyncLink(recoveryCode, deps) {
	const code = parseRecoveryCode(recoveryCode);
	if (!code) throw new Error("sendSyncLink needs a valid recovery code.");
	const payload = {
		kind: SYNC_LINK_KIND,
		v: 1,
		recoveryCode: code
	};
	const bytes = new TextEncoder().encode(JSON.stringify(payload));
	const key = newLinkKey();
	const digits = newLinkDigits();
	const sent = await sendPayload(bytes, deps, key);
	if (!sent.ok) return sent;
	const typed = await sendPayload(bytes, deps, digits);
	if (!typed.ok) return typed;
	return {
		ok: true,
		link: {
			room: sent.code.room,
			key
		},
		typed: {
			room: typed.code.room,
			digits
		},
		expiresAt: Math.min(sent.expiresAt, typed.expiresAt)
	};
}
/** Claims the digit-key room from a typed code; the result is the same as `receiveSyncLink`'s. */
function receiveSyncLinkCode(typed, deps) {
	return receiveFrom(typed.room, typed.digits, deps);
}
/** Claims a room and returns the recovery code inside; a save file in the room is `damaged`, not a link. */
function receiveSyncLink(link, deps) {
	return receiveFrom(link.room, link.key, deps);
}
async function receiveFrom(room, key, deps) {
	const got = await receivePayload({
		room,
		keyPart: key
	}, deps);
	if (!got.ok) return got;
	let body;
	try {
		body = JSON.parse(got.text);
	} catch {
		return damaged("The transfer isn't a device-sync link.");
	}
	const record = typeof body === "object" && body !== null ? body : {};
	if (record.format === "mc-save-data") return damaged("This code holds a save file, not a device-sync link: use Receive a save.");
	if (record.kind !== "mc-sync-link") return damaged("The transfer isn't a device-sync link.");
	if (record.v !== 1) return damaged("This link was made by a different version of the game: update both devices and try again.");
	const recoveryCode = typeof record.recoveryCode === "string" ? parseRecoveryCode(record.recoveryCode) : null;
	if (!recoveryCode) return damaged("The link's recovery code is damaged.");
	return {
		ok: true,
		recoveryCode
	};
}
// src/sync/sync-status.ts
/**
* What the player sees of device sync: a small observable status and the one line that says it ("Synced 2 min ago").
* Plain data and plain functions; the scheduler writes it, a screen subscribes.
*/
var newerElsewhereText = () => t("sync.status.newerElsewhereText");
var OFF_STATUS = {
	state: "off",
	lastSyncedAt: null
};
var SyncStatusStore = class {
	#status;
	#listeners = /* @__PURE__ */ new Set();
	constructor(initial = OFF_STATUS) {
		this.#status = initial;
	}
	get() {
		return this.#status;
	}
	/** Merges `patch` over the current status and tells subscribers; an unchanged status tells nobody. */
	set(patch) {
		const next = {
			lastSyncedAt: this.#status.lastSyncedAt,
			...patch
		};
		const same = next.state === this.#status.state && next.lastSyncedAt === this.#status.lastSyncedAt && next.conflicts === this.#status.conflicts && next.newerElsewhere === this.#status.newerElsewhere && JSON.stringify(next.failure) === JSON.stringify(this.#status.failure);
		this.#status = next;
		if (!same) for (const listener of [...this.#listeners]) listener(next);
	}
	/** Subscribes (called at once with the current status); returns the unsubscribe function. */
	subscribe(listener) {
		this.#listeners.add(listener);
		listener(this.#status);
		return () => this.#listeners.delete(listener);
	}
};
/** "just now", "2 min ago", "3 h ago", "5 days ago". */
function agoText(then, now) {
	const seconds = Math.max(0, Math.floor((now - then) / 1e3));
	if (seconds < 45) return t("sync.ago.now");
	const minutes = Math.round(seconds / 60);
	if (minutes < 60) return t("sync.ago.min", { count: Math.max(1, minutes) });
	const hours = Math.round(minutes / 60);
	if (hours < 24) return t("sync.ago.hours", { count: hours });
	const days = Math.round(hours / 24);
	return tPlural("sync.ago.days", days);
}
function failureText(failure) {
	switch (failure?.kind) {
		case "space-full": return t("sync.status.full");
		case "not-found": return t("sync.status.notFound");
		case "rate-limited": return t("sync.status.rate");
		case "blocked": return t("sync.status.blocked");
		case "unsupported": return t("sync.status.unsupported");
		case "too-large": return t("sync.status.tooLarge");
		case "retry-later": return t("sync.status.retry");
		case "unavailable": return t("sync.status.unavailable");
		case "error": return t("sync.status.error");
		default: return t("sync.status.failed");
	}
}
/** The line with the newer-build note after it ("Synced 2 min ago · Another device has a newer version of the game"). */
function withNote(line, status) {
	return status.newerElsewhere ? `${line} · ${newerElsewhereText()}` : line;
}
function statusLine(status, now) {
	switch (status.state) {
		case "off": return t("sync.status.off");
		case "syncing": return t("sync.status.syncing");
		case "synced": return withNote(status.lastSyncedAt === null ? t("sync.status.synced") : t("sync.status.syncedAgo", { ago: agoText(status.lastSyncedAt, now) }), status);
		case "pending": return withNote(t("sync.status.pending"), status);
		case "offline": return t("sync.status.offline");
		case "error": return failureText(status.failure);
	}
}
export { formatRecoveryCode as _, formatLinkCode as a, parseLinkFragment as c, sendSyncLink as d, receiveSaveFile as f, RECORD_KEY_PATTERN as g, MAX_RECORD_BYTES as h, statusLine as i, receiveSyncLink as l, MAX_BATCH_BYTES as m, SyncStatusStore as n, linkFragmentOf as o, sendSaveFile as p, agoText as r, parseLinkCode as s, OFF_STATUS as t, receiveSyncLinkCode as u, parseRecoveryCode as v };
