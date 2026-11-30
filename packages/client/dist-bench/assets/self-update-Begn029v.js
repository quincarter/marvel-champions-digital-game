const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/core-iIW_76d8.js","assets/core-BmCth7or.js"])))=>i.map(i=>d[i]);
import { n as detectPlatform } from "./platform-gHsC5gzk.js";
import { u as steamUpdateStatus } from "./steam-add-x6ayJ9f5.js";
import { m as readyVersionOf, v as updateFailedAfterQuit } from "./summary-backfill-CYIi3Kq0.js";
import { t as __vitePreload } from "./preload-helper-BhofnfyO.js";
// src/platform/self-update.ts
/**
* The game's own updater (issue #843, `src-tauri/src/self_update.rs`), for a desktop install from the release's
* installers rather than the Install for Steam script: it downloads this install's installer in the new release, then
* the game restarts to install it. It runs and reports like the Steam script's update (`steam-install.ts`), so the
* same panel (`scenes/steam-update.ts`) and status call follow it.
*
* Only the desktop app has it, and not every install there: a .deb or .rpm is the system's package to replace, an app in
* a folder the player can't write to can't replace itself, and the Android app's update is the system installer's.
* Those keep the update banner's download link.
*/
var known = null;
async function invokeShell(command, args) {
	const { invoke } = await __vitePreload(async () => {
		const { invoke } = await import("./core-iIW_76d8.js");
		return { invoke };
	}, __vite__mapDeps([0,1]));
	return invoke(command, args);
}
/** Whether this install can update itself. Asked once per launch; never rejects. */
function selfUpdateInfo() {
	if (known !== null) return known;
	if (detectPlatform() !== "tauri") return known = Promise.resolve(null);
	known = invokeShell("self_update_info").catch(() => null);
	return known;
}
/**
* Starts downloading `url` (this install's installer in release `version`, whose checksum the release lists as
* `digest`), or carries on with the one running. A download that doesn't match `digest` is never installed.
*/
function startSelfUpdate(url, version, digest) {
	return invokeShell("self_update_start", {
		url,
		version,
		digest
	});
}
/**
* The version a finished download is waiting to install, from either updater, or null. The Title asks on each visit,
* so its "The game has been updated" banner shows once the panel is closed. Never rejects.
*/
function readyUpdateVersion() {
	if (detectPlatform() !== "tauri") return Promise.resolve(null);
	return steamUpdateStatus().then(readyVersionOf, () => null);
}
/** Whether the last update was installing when it failed, after the game quit for it. Never rejects. */
function lastUpdateFailed() {
	if (detectPlatform() !== "tauri") return Promise.resolve(false);
	return steamUpdateStatus().then(updateFailedAfterQuit, () => false);
}
export { startSelfUpdate as i, readyUpdateVersion as n, selfUpdateInfo as r, lastUpdateFailed as t };
