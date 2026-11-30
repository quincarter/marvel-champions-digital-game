const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/dist-js-BEOecO9G.js","assets/core-BmCth7or.js","assets/dist-BlgxlieR.js","assets/dist-Bun68IPf.js"])))=>i.map(i=>d[i]);
import { t as __vitePreload } from "./preload-helper-BhofnfyO.js";
// src/platform/native-http.ts
/** Thrown when a response is larger than the caller's `maxBytes`. */
var NativeTooLargeError = class extends Error {
	maxBytes;
	constructor(maxBytes) {
		super(`The response is larger than ${maxBytes} bytes`);
		this.maxBytes = maxBytes;
		this.name = "NativeTooLargeError";
	}
};
/**
* `maxBytes` refuses an oversized response. Tauri's fetch streams: a declared `content-length` over the cap is refused
* before any body is read, and a body (or one with no length) is read in chunks and cancelled past the cap.
* CapacitorHttp does not stream (the plugin hands the whole body across the bridge as one value), so there the cap is
* enforced only once the response is back, before it is decoded or copied: the remaining gap is that the native layer
* and the bridge have already buffered it.
*/
async function nativeGet(platform, url, as = "bytes", maxBytes = Infinity) {
	return platform === "tauri" ? tauriGet(url, maxBytes) : capacitorGet(url, as, maxBytes);
}
/**
* A GET through Tauri's HTTP plugin, with its body still streaming (the Mod Store reads it chunk by chunk to show
* download progress). Scoped to MarvelCDB and the Mod Store pack hosts by src-tauri/capabilities/default.json.
*/
async function tauriFetch(url) {
	const { fetch } = await __vitePreload(async () => {
		const { fetch } = await import("./dist-js-BEOecO9G.js");
		return { fetch };
	}, __vite__mapDeps([0,1]));
	return fetch(url);
}
async function tauriGet(url, maxBytes) {
	const response = await tauriFetch(url);
	if (Number(response.headers.get("content-length")) > maxBytes) {
		response.body?.cancel();
		throw new NativeTooLargeError(maxBytes);
	}
	return {
		status: response.status,
		contentType: (response.headers.get("content-type") ?? "").toLowerCase(),
		body: await readCapped(response, maxBytes)
	};
}
/** Reads a body in chunks, cancelling it and throwing once it passes `maxBytes`. */
async function readCapped(response, maxBytes) {
	const reader = response.body?.getReader();
	if (!reader) {
		const bytes = new Uint8Array(await response.arrayBuffer());
		if (bytes.byteLength > maxBytes) throw new NativeTooLargeError(maxBytes);
		return bytes;
	}
	const chunks = [];
	let received = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		received += value.byteLength;
		if (received > maxBytes) {
			reader.cancel();
			throw new NativeTooLargeError(maxBytes);
		}
		chunks.push(value);
	}
	const out = new Uint8Array(received);
	let at = 0;
	for (const chunk of chunks) {
		out.set(chunk, at);
		at += chunk.byteLength;
	}
	return out;
}
async function capacitorGet(url, as, maxBytes) {
	const { CapacitorHttp } = await __vitePreload(async () => {
		const { CapacitorHttp } = await import("./dist-BlgxlieR.js");
		return { CapacitorHttp };
	}, __vite__mapDeps([2,3]));
	const response = await CapacitorHttp.get({
		url,
		responseType: as === "bytes" ? "arraybuffer" : "text"
	});
	const header = (wanted) => Object.entries(response.headers).find(([name]) => name.toLowerCase() === wanted)?.[1] ?? "";
	if (Number(header("content-length")) > maxBytes || typeof response.data === "string" && as === "bytes" && base64DecodedLength(response.data) > maxBytes || response.data instanceof ArrayBuffer && response.data.byteLength > maxBytes) throw new NativeTooLargeError(maxBytes);
	return {
		status: response.status,
		contentType: header("content-type").toLowerCase(),
		body: capacitorBody(response.data, as)
	};
}
/**
* How many bytes a base64 string decodes to. Android's CapacitorHttp encodes with `Base64.DEFAULT`, which breaks the
* text with a newline every 76 characters: counted as data, those made every pack about 1% larger than its catalog
* size, and every Mod Store install on Android was refused as oversized. Whitespace is skipped, as `atob` does.
*/
function base64DecodedLength(data) {
	let chars = 0;
	let padding = 0;
	for (let i = 0; i < data.length; i++) {
		const code = data.charCodeAt(i);
		if (code === 10 || code === 13 || code === 32 || code === 9 || code === 12) continue;
		chars++;
		padding = code === 61 ? padding + 1 : 0;
	}
	return Math.floor(chars * 3 / 4) - Math.min(padding, 2);
}
/**
* CapacitorHttp's `data`: base64 for a binary responseType; for text, a string
* — or already-parsed JSON when the response said `application/json`.
*/
function capacitorBody(data, as) {
	if (data instanceof ArrayBuffer) return new Uint8Array(data);
	if (typeof data === "string") return as === "bytes" ? Uint8Array.from(atob(data), (c) => c.charCodeAt(0)) : new TextEncoder().encode(data);
	return new TextEncoder().encode(data == null ? "" : JSON.stringify(data));
}
export { readCapped as a, nativeGet as i, base64DecodedLength as n, tauriFetch as o, capacitorBody as r, NativeTooLargeError as t };
