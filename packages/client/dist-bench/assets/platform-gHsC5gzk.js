const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/dist-js-_NZGh4F-.js","assets/core-BmCth7or.js","assets/dist-BlgxlieR.js","assets/dist-Bun68IPf.js"])))=>i.map(i=>d[i]);
import { t as __vitePreload } from "./preload-helper-BhofnfyO.js";
// src/platform/platform.ts
function detectPlatform(global = globalThis) {
	const shell = global;
	if (shell.__TAURI_INTERNALS__ !== void 0) return "tauri";
	if (shell.Capacitor?.isNativePlatform?.() === true) return "capacitor";
	return "web";
}
/** True when there is no dev/preview middleware to lean on. */
function isNativeShell(platform = detectPlatform()) {
	return platform !== "web";
}
/**
* Whether the page should draw under the notch and gesture bar (`viewport-fit=cover`) and inset itself by the safe
* area. Only when nothing else keeps the page clear of them: a native shell, or an app installed to the home screen.
* In a browser tab the browser's own toolbars already do, and Android 15+ Chrome-based browsers still report the
* gesture bar as `safe-area-inset-bottom` under a bottom address bar, which left a VOID strip above that bar.
*/
function drawsEdgeToEdge(platform, installed) {
	return isNativeShell(platform) || installed;
}
/** `drawsEdgeToEdge` for this page: the running shell, and whether it was installed to the home screen. */
function runsEdgeToEdge() {
	const installed = globalThis.matchMedia?.("(display-mode: standalone)").matches === true || globalThis.navigator?.standalone === true;
	return drawsEdgeToEdge(detectPlatform(), installed);
}
/** Opts the page into `viewport-fit=cover` when `drawsEdgeToEdge` says so; index.html ships without it. */
function applyViewportFit(doc = document) {
	if (!runsEdgeToEdge()) return;
	const meta = doc.querySelector("meta[name=\"viewport\"]");
	if (meta !== null && !meta.content.includes("viewport-fit")) meta.content += ", viewport-fit=cover";
}
function externalOpenerFor(platform, userAgent) {
	if (platform === "tauri") return "tauri-opener";
	if (platform === "capacitor" && /android/i.test(userAgent)) return "android-browser";
	return "window";
}
var externalBrowser = null;
/**
* Opens `url` outside the game: a new browser tab on the web, and on iOS, where Capacitor hands a navigation away
* from the app's own origin to Safari. A Tauri webview ignores `window.open`, so there the opener plugin asks the OS
* for the default browser; `src-tauri/capabilities/default.json` lists the sites it may open. On Android Capacitor's
* own hand-off is a plain intent that the GitHub app answers for github.com, opening release downloads in its in-app
* tab where they stall; the app's `ExternalBrowser` plugin (`android/.../ExternalBrowserPlugin.java`) sends the link
* to the browser instead, and the plain hand-off is the fallback.
*/
function openExternal(url) {
	const viaWindow = () => void globalThis.open?.(url, "_blank", "noopener,noreferrer");
	switch (externalOpenerFor(detectPlatform(), globalThis.navigator?.userAgent ?? "")) {
		case "tauri-opener":
			__vitePreload(async () => {
				const { openUrl } = await import("./dist-js-_NZGh4F-.js");
				return { openUrl };
			}, __vite__mapDeps([0,1])).then(({ openUrl }) => openUrl(url)).catch(() => {});
			return;
		case "android-browser":
			externalBrowser ??= __vitePreload(async () => {
				const { registerPlugin } = await import("./dist-BlgxlieR.js");
				return { registerPlugin };
			}, __vite__mapDeps([2,3])).then(({ registerPlugin }) => ({ plugin: registerPlugin("ExternalBrowser") }));
			externalBrowser.then(({ plugin }) => plugin.open({ url })).catch(viaWindow);
			return;
		case "window": viaWindow();
	}
}
export { runsEdgeToEdge as a, openExternal as i, detectPlatform as n, isNativeShell as r, applyViewportFit as t };
