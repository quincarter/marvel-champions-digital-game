import { t as GAME_URL } from "./site-urls-DNRKsixW.js";
// src/view/sync-info-link.ts
/**
* Where the "More information" control on device sync's screens goes (#276): the player guide `public/sync-info.html`,
* served at `/sync-info.html`. In a browser it is resolved against the page, so a deploy preview opens its own copy; in
* the Capacitor and Tauri apps there is no site to resolve against (the page is a local origin), so it is the
* production site. `src-tauri/capabilities/default.json` lists that site for Tauri's opener.
*/
var SYNC_INFO_PATH = "sync-info.html";
var SYNC_INFO_SITE_URL = `${GAME_URL}${SYNC_INFO_PATH}`;
var SYNC_INFO_LABEL = "More information ↗";
/** `pageUrl` is `location.href`; `native` is `isNativeShell()`. */
function syncInfoUrl(pageUrl, native) {
	if (native) return SYNC_INFO_SITE_URL;
	try {
		return new URL(SYNC_INFO_PATH, pageUrl).href;
	} catch {
		return SYNC_INFO_SITE_URL;
	}
}
export { syncInfoUrl as n, SYNC_INFO_LABEL as t };
