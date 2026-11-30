const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/core-iIW_76d8.js","assets/core-BmCth7or.js","assets/event-D2L406Y1.js","assets/event-B6i5xKse.js"])))=>i.map(i=>d[i]);
import { z as clampMusicVolume } from "./input-shortcuts-BDd0Axu9.js";
import { n as detectPlatform } from "./platform-gHsC5gzk.js";
import { t as __vitePreload } from "./preload-helper-BhofnfyO.js";
// src/platform/app-volume.ts
/**
* The game's own volume in the Windows volume mixer (#243), in the Windows desktop app: the music player's slider and
* Settings' Music volume row read and set it (`src-tauri/src/app_volume.rs`), so the game and the mixer always agree.
* It is the game's entry in the mixer, never the computer's master volume.
*
* Everywhere else (a browser, the macOS and Linux apps) there is no such mixer to follow, and the slider is the game's
* own music volume (`Settings.musicVolume`).
*/
/** True in the Windows desktop app, where the slider is the game's mixer volume. */
function followsWindowsMixer(platform = detectPlatform(), userAgent = globalThis.navigator?.userAgent ?? "") {
	return platform === "tauri" && /Windows/i.test(userAgent);
}
var known = null;
/** Bumped by every write and every mixer event: a read that began before one is older than it and must not overwrite `known`. */
var knownVersion = 0;
/** The mixer volume as last read or set, in percent; null before the first read, or when there is none to follow. */
function knownMixerVolume() {
	return followsWindowsMixer() ? known : null;
}
/**
* Reads the game's mixer volume, in percent. Null when there is none to follow: not the Windows app, or the game has
* made no sound yet (Windows makes the game's mixer entry with its first sound).
*/
async function readMixerVolume() {
	if (!followsWindowsMixer()) return null;
	const began = knownVersion;
	try {
		const { invoke } = await __vitePreload(async () => {
			const { invoke } = await import("./core-iIW_76d8.js");
			return { invoke };
		}, __vite__mapDeps([0,1]));
		const level = await invoke("app_volume");
		if (began === knownVersion) known = level === null ? null : clampMusicVolume(level * 100);
	} catch (error) {
		console.warn("mixer volume:", error);
	}
	return known;
}
var changeListeners = /* @__PURE__ */ new Set();
var listening = false;
var lastMuted = null;
/**
* Calls `listener` whenever the game's mixer volume or the master mute changes outside the game. The shell watches both
* on a thread of its own while the watcher runs (`startMixerWatch`) and sends an `app-volume` event only on a change
* (`src-tauri/src/app_volume.rs`), so the page does no polling. Nothing happens off the Windows app. Returns the way to stop.
*/
function onMixerChange(listener) {
	changeListeners.add(listener);
	if (followsWindowsMixer() && !listening) {
		listening = true;
		__vitePreload(async () => {
			const { listen } = await import("./event-D2L406Y1.js");
			return { listen };
		}, __vite__mapDeps([2,3,1])).then(({ listen }) => listen("app-volume", ({ payload }) => {
			knownVersion++;
			known = payload.volume === null ? null : clampMusicVolume(payload.volume * 100);
			lastMuted = payload.muted;
			for (const each of [...changeListeners]) each({
				volume: known,
				muted: lastMuted
			});
		})).catch((error) => console.warn("mixer volume:", error));
	}
	return () => changeListeners.delete(listener);
}
var watching = false;
async function shell(command) {
	try {
		const { invoke } = await __vitePreload(async () => {
			const { invoke } = await import("./core-iIW_76d8.js");
			return { invoke };
		}, __vite__mapDeps([0,1]));
		await invoke(command);
	} catch (error) {
		console.warn("mixer volume:", error);
	}
}
/**
* Starts the shell's watcher (`start_app_volume_watch`): while the music plays, or waits on a master mute. Its first
* event carries the mixer's volume as it is now, so a play picks it up. Nothing off the Windows app.
*/
function startMixerWatch() {
	if (!followsWindowsMixer() || watching) return;
	watching = true;
	shell("start_app_volume_watch");
}
/** Stops the shell's watcher, while the player has the music paused: nothing is left running. */
function stopMixerWatch() {
	if (!watching) return;
	watching = false;
	shell("stop_app_volume_watch");
}
var writing = null;
var queued = null;
/**
* Sets the game's mixer volume, in percent. A drag sends many: while one is on its way only the latest waits behind
* it, so the mixer ends where the slider stopped without a backlog.
*/
function writeMixerVolume(percent) {
	if (!followsWindowsMixer()) return;
	knownVersion++;
	known = clampMusicVolume(percent);
	queued = known;
	if (writing) return;
	const send = async () => {
		while (queued !== null) {
			const level = queued / 100;
			queued = null;
			try {
				const { invoke } = await __vitePreload(async () => {
					const { invoke } = await import("./core-iIW_76d8.js");
					return { invoke };
				}, __vite__mapDeps([0,1]));
				await invoke("set_app_volume", { level });
			} catch (error) {
				console.warn("mixer volume:", error);
			}
		}
		writing = null;
	};
	writing = send();
}
export { startMixerWatch as a, readMixerVolume as i, knownMixerVolume as n, stopMixerWatch as o, onMixerChange as r, writeMixerVolume as s, followsWindowsMixer as t };
