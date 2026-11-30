// ../sync-worker/src/protocol.ts
/**
* The save-transfer wire protocol, shared by the Worker and the client (`@mc/sync-worker/protocol`). Pure: no Worker
* or DOM APIs, so both sides import it.
*
* A transfer code is 12 characters: 8 that name the room (the Durable Object holding the upload) and 4 that only the
* two devices know (the key part). The sender's device encrypts the save with a key derived from the key part and
* uploads it with a proof also derived from it; the server hands the upload over only to a fetch that names the room
* and presents the same proof, then deletes it. The server learns the room and the proof, never the key part or the
* save. See `packages/client/src/save-data/transfer-crypto.ts` for the derivation and why ~59 bits are enough.
*
* Players read the code aloud or type it on a phone, so the alphabet leaves out every character that looks like
* another: 0/O, 1/I/L. That leaves 31 symbols (digits 2-9 and 23 letters), not 32: per character log2(31) ≈ 4.95
* bits, so the room is ≈ 39.6 bits and the key part ≈ 19.8.
*/
var CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
/** Carries the base64url proof on both the upload and the fetch. */
var PROOF_HEADER = "X-Transfer-Proof";
var CODE_CHAR = new RegExp(`^[${CODE_ALPHABET}]+$`);
function isRoomCode(value) {
	return value.length === 8 && CODE_CHAR.test(value);
}
function isKeyPart(value) {
	return value.length === 4 && CODE_CHAR.test(value);
}
/** What a player typed, uppercased, with spaces, dashes and dots taken out. */
function normalizeCodeInput(input) {
	return input.toUpperCase().replace(/[\s\-.]+/g, "");
}
/** A typed code in any case and grouping ("abcd efgh jkmn", "ABCD-EFGH-JKMN"); `null` unless 12 good characters. */
function parseTransferCode(input) {
	const code = normalizeCodeInput(input);
	if (code.length !== 12) return null;
	const room = code.slice(0, 8);
	const keyPart = code.slice(8);
	return isRoomCode(room) && isKeyPart(keyPart) ? {
		room,
		keyPart
	} : null;
}
/** How the code is shown and read aloud: "ABCD-EFGH-JKMN". */
function formatTransferCode(code) {
	const all = code.room + code.keyPart;
	return `${all.slice(0, 4)}-${all.slice(4, 8)}-${all.slice(8)}`;
}
/** The `#receive=ROOM.KEY` fragment a QR code's link carries. A fragment never reaches a server. */
function receiveFragmentOf(code) {
	return `receive=${code.room}.${code.keyPart}`;
}
/** Reads `#receive=ROOM.KEY` (with or without the `#`); `null` for any other hash. */
function parseReceiveFragment(hash) {
	const match = /^#?receive=([A-Za-z0-9]{8})\.([A-Za-z0-9]{4})$/.exec(hash.trim());
	if (!match) return null;
	return parseTransferCode(match[1] + match[2]);
}
// src/save-data/transfer-crypto.ts
/**
* The cryptography of a transfer room: the key part, the proof the server checks, and the sealed upload. The payload is
* a save file (`sealSaveFile`) or any bytes (`sealPayload`, used by the device-sync link in `sync/sync-link.ts`), and
* the key string can be the 4-character typed key part or a long random key; every function below takes any string.
* Pure WebCrypto and CompressionStream, so it runs the same in a browser, a webview and Node.
*
* A transfer code is an 8-character room (chosen by the server) plus a 4-character key part (chosen here, from
* `CODE_ALPHABET`). The save is gzipped, then encrypted with AES-256-GCM under a key derived from the key part, and
* only then uploaded, so the server never holds the key part or a readable save. The upload carries a proof, also
* derived from the key part, and the server hands the bytes to a fetch only if it presents the same proof.
*
* Why this is enough, and where it stops:
*  - A code is ~39.6 bits of room + ~19.8 bits of key part = ~59.5 bits. That is small for a password, so the design
*    never lets a guesser at the ciphertext: the server releases an upload only to a fetch with the matching proof.
*    Guessing the whole code online is hopeless: the Worker rate-limits failed fetches per address (per /64 for IPv6)
*    to about 100 tries per address per day, against a handful of live rooms out of 2^59.5 codes. If someone learns
*    the room (say by seeing 8 of the 12 characters), only the key part protects it, but a room deletes its upload
*    after 5 wrong proofs, so that is at most 5 tries against ~950k key parts before the save is destroyed. A wrong
*    guess returns no ciphertext, so there is nothing to attack offline. Uploads also live 15 minutes at most and
*    are deleted on the first successful read.
*  - The honest limit: the operator of the Worker sees the room, the proof and the ciphertext. The proof is a fast
*    function of the 20-bit key part, so the operator could brute-force the key part offline in moments and then
*    decrypt. This protects a save from everyone except whoever runs the Worker. A longer secret in the QR link would
*    close that gap; one scheme for typed and scanned codes was chosen for simplicity, since a save is game progress,
*    not anything sensitive.
*  - The proof does not use the room: the upload is encrypted (and the proof made) before the server picks the room.
*    Its fixed salt is fine, because the proof's only job is to be equal on both devices, and a per-upload salt
*    would not raise the bar against the operator, who has the whole 20-bit space to try either way.
*  - gzip comes before encryption because ciphertext does not compress. A save is repetitive JSON and shrinks a lot.
*  - The key's salt is random per upload, so two uploads with the same key part never share an AES key, and the
*    12-byte IV is random per upload. The 4-byte magic "MCT1" is the AES-GCM additional data, so the format tag
*    can't be swapped without failing the tag check.
*/
var MAGIC = new TextEncoder().encode("MCT1");
var SALT_BYTES = 16;
var IV_BYTES = 12;
var GCM_TAG_BYTES = 16;
var PROOF_SALT = "mc-save-transfer/v1/proof";
var PROOF_INFO = "proof";
var KEY_INFO = "mc-save-transfer/v1/aes-gcm";
var utf8 = new TextEncoder();
var platformRandom = (length) => crypto.getRandomValues(new Uint8Array(length));
/** A copy on a plain `ArrayBuffer`, which is what the WebCrypto types accept (they refuse `ArrayBufferLike`). */
function buf(bytes) {
	return new Uint8Array(bytes);
}
/**
* Four characters of `CODE_ALPHABET`, uniformly: bytes at or above the largest multiple of the alphabet size are
* rejected, so no character is likelier than another (256 is not a multiple of 31).
*/
function newKeyPart(random = platformRandom) {
	return randomCode(4, random);
}
/** `length` characters of `CODE_ALPHABET`, uniformly (rejection sampling, as `newKeyPart` describes). */
function randomCode(length, random = platformRandom) {
	const size = CODE_ALPHABET.length;
	const limit = 256 - 256 % size;
	let out = "";
	while (out.length < length) for (const byte of random(length * 2)) {
		if (byte >= limit) continue;
		out += CODE_ALPHABET[byte % size];
		if (out.length === length) break;
	}
	return out;
}
function hkdfMaterial(keyPart) {
	return crypto.subtle.importKey("raw", buf(utf8.encode(keyPart)), "HKDF", false, ["deriveBits", "deriveKey"]);
}
function hkdfParams(salt, info) {
	return {
		name: "HKDF",
		hash: "SHA-256",
		salt: buf(salt),
		info: buf(utf8.encode(info))
	};
}
async function aesKey(keyPart, salt) {
	return crypto.subtle.deriveKey(hkdfParams(salt, KEY_INFO), await hkdfMaterial(keyPart), {
		name: "AES-GCM",
		length: 256
	}, false, ["encrypt", "decrypt"]);
}
/** Unpadded base64url; the one helper the transfer proof, the sync credentials and the sync records share. */
function toBase64Url(bytes) {
	let binary = "";
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
/** Throws an `Error` when the text is not base64url. */
function fromBase64Url(text) {
	if (!/^[A-Za-z0-9_-]*$/.test(text)) throw new Error("Not base64url.");
	const padded = text.replace(/-/g, "+").replace(/_/g, "/");
	const binary = atob(padded + "=".repeat((4 - padded.length % 4) % 4));
	return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}
/** What the server stores and compares: 32 bytes of HKDF output in unpadded base64url. Deterministic per key part. */
async function proofOf(keyPart) {
	const bits = await crypto.subtle.deriveBits(hkdfParams(utf8.encode(PROOF_SALT), PROOF_INFO), await hkdfMaterial(keyPart), 256);
	return toBase64Url(new Uint8Array(bits));
}
async function pipe(bytes, stream) {
	const out = new Response(new Blob([buf(bytes)]).stream().pipeThrough(stream));
	return new Uint8Array(await out.arrayBuffer());
}
/** "MCT1" | salt(16) | iv(12) | AES-256-GCM ciphertext of the gzipped JSON. */
async function sealSaveFile(file, keyPart, random = platformRandom) {
	return await sealPayload(utf8.encode(JSON.stringify(file)), keyPart, random);
}
/** The same envelope around any bytes (a device-sync link is a small JSON, not a save): gzip, then AES-256-GCM. */
async function sealPayload(payload, keyPart, random = platformRandom) {
	const compressed = await pipe(payload, new CompressionStream("gzip"));
	const salt = random(SALT_BYTES);
	const iv = random(IV_BYTES);
	const key = await aesKey(keyPart, salt);
	const cipher = new Uint8Array(await crypto.subtle.encrypt({
		name: "AES-GCM",
		iv: buf(iv),
		additionalData: buf(MAGIC)
	}, key, buf(compressed)));
	const out = new Uint8Array(MAGIC.length + SALT_BYTES + IV_BYTES + cipher.length);
	out.set(MAGIC, 0);
	out.set(salt, MAGIC.length);
	out.set(iv, MAGIC.length + SALT_BYTES);
	out.set(cipher, MAGIC.length + SALT_BYTES + IV_BYTES);
	return out;
}
/** Reverses `sealSaveFile`, returning the JSON text. Throws an `Error` on a bad magic or a failed decrypt. */
async function openSealed(bytes, keyPart) {
	const header = MAGIC.length + SALT_BYTES + IV_BYTES;
	if (bytes.length < header + GCM_TAG_BYTES || !MAGIC.every((byte, i) => bytes[i] === byte)) throw new Error("This isn't a Marvel Champions save transfer.");
	const salt = bytes.subarray(MAGIC.length, MAGIC.length + SALT_BYTES);
	const iv = bytes.subarray(MAGIC.length + SALT_BYTES, header);
	const key = await aesKey(keyPart, salt);
	let compressed;
	try {
		compressed = new Uint8Array(await crypto.subtle.decrypt({
			name: "AES-GCM",
			iv: buf(iv),
			additionalData: buf(MAGIC)
		}, key, buf(bytes.subarray(header))));
	} catch {
		throw new Error("The save couldn't be decrypted: the code is wrong or the data was damaged.");
	}
	try {
		return new TextDecoder("utf-8", { fatal: true }).decode(await pipe(compressed, new DecompressionStream("gzip")));
	} catch {
		throw new Error("The save was decrypted but its contents are damaged.");
	}
}
export { randomCode as a, toBase64Url as c, formatTransferCode as d, isRoomCode as f, receiveFragmentOf as h, proofOf as i, CODE_ALPHABET as l, parseTransferCode as m, newKeyPart as n, sealPayload as o, parseReceiveFragment as p, openSealed as r, sealSaveFile as s, fromBase64Url as t, PROOF_HEADER as u };
