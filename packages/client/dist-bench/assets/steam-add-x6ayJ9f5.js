const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/core-iIW_76d8.js","assets/core-BmCth7or.js"])))=>i.map(i=>d[i]);
import { n as detectPlatform } from "./platform-gHsC5gzk.js";
import { t as __vitePreload } from "./preload-helper-BhofnfyO.js";
// src/platform/steam-install.ts
/**
* The Install for Steam script's record of this install (`src-tauri/src/steam_install.rs`): whether the script put this
* game here, and running the script's saved copy to update it. Only the desktop app has either.
*/
var known$1 = null;
var answer$1 = null;
/** Read once per launch, from Title. Never rejects: anything that goes wrong means no record. */
function steamInstall() {
	if (known$1 !== null) return known$1;
	if (detectPlatform() !== "tauri") return known$1 = Promise.resolve(null);
	known$1 = invokeShell$1("steam_install_info").catch(() => null).then((install) => answer$1 = install);
	return known$1;
}
/** The record if it has been read: for screens drawn after Title, which can't wait on it. */
var knownSteamInstall = () => answer$1;
var listeners = /* @__PURE__ */ new Set();
/** Calls `listener` whenever the record is read again (`readSteamInstallAgain`); returns the unsubscribe. */
function onSteamInstallChange(listener) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}
/**
* Reads the record again, as Add to Steam (`steam-add.ts`) does once the script has written one: the Title and
* Settings then offer the script's update right away, rather than after the next launch.
*/
function readSteamInstallAgain() {
	known$1 = null;
	answer$1 = null;
	return steamInstall().then((install) => {
		for (const listener of listeners) listener(install);
		return install;
	});
}
async function invokeShell$1(command, args) {
	const { invoke } = await __vitePreload(async () => {
		const { invoke } = await import("./core-iIW_76d8.js");
		return { invoke };
	}, __vite__mapDeps([0,1]));
	return invoke(command, args);
}
/** Starts the script, or carries on with the one already running. */
function startSteamUpdate(language) {
	return invokeShell$1("steam_update_start", { language });
}
function steamUpdateStatus() {
	return invokeShell$1("steam_update_status");
}
/** Quits the game, which is what the waiting script needs to finish. */
function quitForSteamUpdate() {
	return invokeShell$1("steam_update_quit");
}
// src/platform/steam-add.ts
/**
* Add to Steam from the game (issue #844, `src-tauri/src/steam_add.rs`): runs the Install for Steam script this build
* carries to add the running game to the player's Steam library, with its art. Offered only on the desktop app, where
* Steam is installed and the game isn't in its library yet (nor started by Steam). It runs like the script's update, so
* the same panel (`scenes/steam-update.ts`) and status call follow it.
*/
var known = null;
var answer = null;
async function invokeShell(command, args) {
	const { invoke } = await __vitePreload(async () => {
		const { invoke } = await import("./core-iIW_76d8.js");
		return { invoke };
	}, __vite__mapDeps([0,1]));
	return invoke(command, args);
}
/** Read once per launch, from Title. Never rejects: anything that goes wrong means nothing to offer. */
function steamAdd() {
	if (known !== null) return known;
	if (detectPlatform() !== "tauri") return known = Promise.resolve(null);
	known = invokeShell("steam_add_info").catch(() => null).then((info) => answer = info);
	return known;
}
/** The answer if it has been read: for Settings, which is drawn after Title and can't wait on it. */
var knownSteamAdd = () => answer;
/**
* Once the game is in Steam there is nothing more to offer this launch; and the script's install record now names this
* game, so the Steam script's update takes over from here (`steam-install.ts`). Once per add, however often it's called.
*/
function steamAddDone() {
	if (answer === null && known !== null) return;
	answer = null;
	known = Promise.resolve(null);
	readSteamInstallAgain();
}
/** Starts adding the game to Steam in `language`'s cards, or carries on with the run already going. */
function startSteamAdd(language) {
	return invokeShell("steam_add_start", { language });
}
export { knownSteamInstall as a, startSteamUpdate as c, steamAddDone as i, steamInstall as l, startSteamAdd as n, onSteamInstallChange as o, steamAdd as r, quitForSteamUpdate as s, knownSteamAdd as t, steamUpdateStatus as u };
