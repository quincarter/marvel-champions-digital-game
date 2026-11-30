import { c as resolvePadFamily, i as padFamilyName, n as detectPad } from "./pad-family-D_HkGtTP.js";
import { _ as padDisplayName } from "./controls-rows-CWwK1_D1.js";
// src/view/pad-toast.ts
/**
* The "Controller connected" toast's pure parts (`docs/controller-support.md`, On-screen hints): what it says, the
* once-per-pad rule, where it sits and how it fades. `scenes/pad-toast.ts` draws it; `scenes/pad-toast-watch.ts`
* feeds it from the browser's gamepad events.
*/
/** How long each notice stays up. */
var PAD_CONNECTED_MS = 4e3;
var PAD_DISCONNECTED_MS = 3e3;
/** "Xbox layout · Wireless Controller": the family the player's setting names (else the detected one) and the pad. */
function padConnectedMessage(id, setting) {
	const family = resolvePadFamily(setting, detectPad(id));
	return {
		kind: "connected",
		heading: "Controller connected",
		detail: `${padFamilyName(family)} layout · ${padDisplayName(id)}`,
		holdMs: PAD_CONNECTED_MS,
		controlsButton: true
	};
}
function padDisconnectedMessage() {
	return {
		kind: "disconnected",
		heading: "Controller disconnected",
		detail: null,
		holdMs: PAD_DISCONNECTED_MS,
		controlsButton: false
	};
}
/** Remembers the pads announced this session: a connect is announced once per pad id. */
var PadAnnounced = class {
	#seen = /* @__PURE__ */ new Set();
	/** True the first time `id` is claimed (announce it), false after (stay quiet). */
	claim(id) {
		if (this.#seen.has(id)) return false;
		this.#seen.add(id);
		return true;
	}
};
/** Top centre, under the title bar (where the achievement popup's "top" place sits), clear of the action bar below. */
function padToastRect(width, height, controlsButton) {
	const phone = width < 600;
	const w = Math.min(controlsButton ? 520 : 380, width - 2 * (phone ? 8 : 16));
	const h = phone && controlsButton ? 96 : 64;
	return {
		x: Math.round((width - w) / 2),
		y: Math.min(phone ? 64 : 76, Math.max(0, height - h)),
		width: w,
		height: h
	};
}
/** One moment of the toast: its alpha, how far it has dropped into place (px above rest), and whether it is over. */
function padToastFrameAt(elapsedMs, totalMs, reducedMotion) {
	if (elapsedMs >= totalMs) return {
		alpha: 0,
		lift: 0,
		done: true
	};
	if (reducedMotion) return {
		alpha: 1,
		lift: 0,
		done: false
	};
	if (elapsedMs < 180) {
		const t = elapsedMs / 180;
		return {
			alpha: t,
			lift: (1 - t) * 12,
			done: false
		};
	}
	const left = totalMs - elapsedMs;
	if (left < 260) return {
		alpha: left / 260,
		lift: 0,
		done: false
	};
	return {
		alpha: 1,
		lift: 0,
		done: false
	};
}
export { padToastRect as a, padToastFrameAt as i, padConnectedMessage as n, padDisconnectedMessage as r, PadAnnounced as t };
