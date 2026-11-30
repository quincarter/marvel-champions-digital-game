import { n as detectPlatform } from "./platform-gHsC5gzk.js";
import { w as currentPlayPlatform } from "./log-lines-BpMwm75_.js";
/**
* The native desktop shells are always desktops, whatever size their window is. A phone or tablet platform is one or the
* other by its screen. A browser is a desktop unless its main pointer is a finger, and then by its screen.
*/
function deviceFormOf(platform, screen) {
	if (platform === "windows" || platform === "macos" || platform === "linux") return "desktop";
	const handheld = screen.shortSide < 600 ? "phone" : "tablet";
	if (platform === "android" || platform === "ios") return handheld;
	return screen.coarsePointer ? handheld : "desktop";
}
/** The device for a platform and screen, or undefined when the shell's OS cannot be told (nothing is sent then). */
function roomDeviceOf(platform, screen) {
	return platform === null ? void 0 : {
		platform,
		form: deviceFormOf(platform, screen)
	};
}
function screenFacts() {
	const s = globalThis.screen;
	const sides = [s?.width, s?.height].filter((n) => typeof n === "number" && n > 0);
	const win = globalThis;
	const fallback = Math.min(win.innerWidth ?? Infinity, win.innerHeight ?? Infinity);
	return {
		shortSide: sides.length > 0 ? Math.min(...sides) : fallback,
		coarsePointer: globalThis.matchMedia?.("(pointer: coarse)").matches === true
	};
}
/** This device, for a room's `hello`. Main thread only. */
function currentRoomDevice(shell = detectPlatform()) {
	return roomDeviceOf(currentPlayPlatform(shell), screenFacts());
}
// src/live/live-publisher.ts
var LIVE_HEADER_FORMAT = "mc-live";
var NO_LIVE_STATUS = {
	watchUrl: null,
	watchers: 0,
	connected: false
};
new TextEncoder();
export { NO_LIVE_STATUS as n, currentRoomDevice as r, LIVE_HEADER_FORMAT as t };
