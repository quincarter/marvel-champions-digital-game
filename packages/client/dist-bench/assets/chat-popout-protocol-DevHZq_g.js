// src/live/chat-popout-protocol.ts
/** The pop-out beats this often while open; the room side beats back at the same pace so the window notices a dead tab. */
var POPOUT_BEAT_MS = 2e3;
/** No beat for this long and the other side is gone (a window that crashed or lost its tab says no `bye`). */
var POPOUT_TIMEOUT_MS = 6500;
/** One channel per pop-out: the room, and the token of the tab that opened it. */
var popoutChannelName = (roomId, token) => `mc-room-chat:${roomId}:${token}`;
var TOKEN_BYTES = 16;
var TOKEN_FORMAT = /^[0-9a-f]{32}$/;
/** A random ownership token (hex, so it is safe in a URL and in a window label). */
function mintPopoutToken(random = (b) => crypto.getRandomValues(b)) {
	return [...random(new Uint8Array(TOKEN_BYTES))].map((b) => b.toString(16).padStart(2, "0")).join("");
}
/** Whether `value` looks like a token `mintPopoutToken` makes; anything else never names a channel. */
var isPopoutToken = (value) => typeof value === "string" && TOKEN_FORMAT.test(value);
var isObject = (value) => typeof value === "object" && value !== null;
/** A snapshot as the window may render it: every field the right type, or null (a stray or newer message is dropped). */
function parsePopoutSnapshot(value) {
	if (!isObject(value) || !Array.isArray(value.lines)) return null;
	if (typeof value.code !== "string" || typeof value.live !== "number") return null;
	if (typeof value.chatOn !== "boolean" || typeof value.ended !== "boolean") return null;
	const lines = [];
	for (const line of value.lines) {
		if (!isObject(line) || typeof line.name !== "string" || typeof line.text !== "string") return null;
		if (typeof line.mine !== "boolean") return null;
		lines.push({
			name: line.name,
			text: line.text,
			mine: line.mine
		});
	}
	return {
		code: value.code,
		lines,
		live: value.live,
		chatOn: value.chatOn,
		ended: value.ended
	};
}
/** A message from the room to the window, checked before it is rendered or obeyed. */
function parseRoomToPopout(value) {
	if (!isObject(value)) return null;
	switch (value.kind) {
		case "beat":
		case "recall":
		case "left": return { kind: value.kind };
		case "snapshot": {
			const snapshot = parsePopoutSnapshot(value.snapshot);
			return snapshot ? {
				kind: "snapshot",
				snapshot
			} : null;
		}
		default: return null;
	}
}
/** Whether the other side is still there: it must beat within `timeoutMs` of the last sign. */
var Heartbeat = class {
	#timeoutMs;
	#last = null;
	constructor(timeoutMs = POPOUT_TIMEOUT_MS) {
		this.#timeoutMs = timeoutMs;
	}
	beat(now) {
		this.#last = now;
	}
	stop() {
		this.#last = null;
	}
	/** False before the first beat, after `stop`, and once `timeoutMs` has passed without one. */
	alive(now) {
		return this.#last !== null && now - this.#last <= this.#timeoutMs;
	}
};
export { parseRoomToPopout as a, mintPopoutToken as i, POPOUT_BEAT_MS as n, popoutChannelName as o, isPopoutToken as r, Heartbeat as t };
