const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/dist-js-CJakSFU2.js","assets/core-BmCth7or.js","assets/event-B6i5xKse.js","assets/esm-BvUcl1at.js","assets/dist-Bun68IPf.js","assets/preload-helper-BhofnfyO.js"])))=>i.map(i=>d[i]);
import { n as detectPlatform } from "./platform-gHsC5gzk.js";
import { y as buildChannel } from "./summary-backfill-CYIi3Kq0.js";
import { t as GAME_URL } from "./site-urls-DNRKsixW.js";
import { t as __vitePreload } from "./preload-helper-BhofnfyO.js";
// src/platform/app-links.ts
/**
* Game links opening the installed app (issue #862). The desktop app registers `marvelchampions://` links
* (`marvelchampions://replay/<id>` and `watch/<id>`, Tauri's deep-link plugin, `src-tauri/`); the Android app claims
* the game's own address through App Links (`https://marvel.champions-digital-game.com/#replay=<id>`,
* `public/.well-known/`). Either way the link is turned into the game's own fragment (`#replay=`, `#watch=`,
* `#receive=`, `#link=`), which Boot and Title already read once at startup (`replay/replay-link.ts`, `save-data/receive-link.ts`).
*
* A link the app was started with is put on the address before the game starts (`takeLaunchLink`, `main.ts`). A link
* that arrives while it runs (the desktop's single instance forwards it, Android hands it to the open app) reloads the
* page with it: games in progress are saved as they go, and Boot is the one place that knows how to open a link.
*/
/** The desktop app's link scheme (`src-tauri/tauri.conf.json`, `plugins.deep-link`). */
var APP_LINK_SCHEME = "marvelchampions";
var FRAGMENT = /^#(replay|watch|join|receive|link)=[^#\s]+$/;
var GAME_HOST = new URL(GAME_URL).host;
/**
* The game fragment a link carries (`#replay=<id>`), or null for a link that names nothing the game opens:
*  - `marvelchampions://replay/<id>` (and `watch`, `receive`, `link`), or `marvelchampions://open#replay=<id>`;
*  - the game's own address with a game fragment (`https://marvel.champions-digital-game.com/#replay=<id>`).
*/
function gameFragmentOf(link) {
	let url;
	try {
		url = new URL(link.trim());
	} catch {
		return null;
	}
	if (url.protocol === `marvelchampions:`) {
		if (FRAGMENT.test(url.hash)) return url.hash;
		const kind = url.host;
		const value = url.pathname.replace(/^\/+/, "").split("/")[0] ?? "";
		const fragment = `#${kind}=${value}`;
		return value && FRAGMENT.test(fragment) ? fragment : null;
	}
	if (url.protocol === "https:" && url.host === GAME_HOST && FRAGMENT.test(url.hash)) return url.hash;
	return null;
}
/** The desktop app's link for a live game (issue #876). */
function appWatchLinkOf(roomId) {
	return `${APP_LINK_SCHEME}://watch/${encodeURIComponent(roomId)}`;
}
/** The desktop app's link for a room (#880). */
function appJoinLinkOf(code) {
	return `${APP_LINK_SCHEME}://join/${encodeURIComponent(code)}`;
}
/** The desktop app's link for a shared replay, for the web version's "Open in the desktop app". */
function appReplayLinkOf(id) {
	return `${APP_LINK_SCHEME}://replay/${encodeURIComponent(id)}`;
}
/**
* Hands `link` to the system from the web version without leaving the page: through a hidden frame, so a browser with
* no app for the scheme (Firefox shows an error page for one) leaves the game, and the replay loading in it, alone.
*/
function launchAppLink(link, doc = document) {
	const frame = doc.createElement("iframe");
	frame.style.display = "none";
	frame.src = link;
	doc.body.append(frame);
	setTimeout(() => frame.remove(), 3e3);
}
/**
* Whether to offer "Open in the desktop app": the web version on a desktop browser. Not in an app (it is the app), and
* not on a phone or tablet, which has no desktop app to open. Nor on the beta site (`build-channel.ts`): the desktop
* app is a release, so a beta room, live game or replay would only meet a build mismatch there.
*/
function offersDesktopApp(platform = detectPlatform(), userAgent = globalThis.navigator?.userAgent ?? "", touchPoints = globalThis.navigator?.maxTouchPoints ?? 0, channel = buildChannel()) {
	if (channel === "beta") return false;
	if (platform !== "web" || /Android|iPhone|iPad|iPod|Mobile/i.test(userAgent)) return false;
	if (/Macintosh/i.test(userAgent) && touchPoints > 1) return false;
	return true;
}
/**
* Screens where starting the page again would lose something the player has not saved yet: a deck being built, a
* game or campaign being set up, save data being moved. A link that arrives on one waits until the player leaves it.
*/
var RELOAD_UNSAFE_SCENES = [
	"DeckBuilder",
	"DeckCheck",
	"Decks",
	"ScenarioSelect",
	"Seats",
	"Online",
	"RoomLobby",
	"Setup",
	"SetupDeal",
	"CampaignRoster",
	"CampaignMarket",
	"CampaignDeckEdit",
	"CampaignFrozenDeck",
	"CivilWarBuilder",
	"SaveDataOverlay",
	"SyncDataOverlay"
];
/** Whether none of `activeKeys` is a screen that a reload would lose work on. */
function reloadIsSafe(activeKeys) {
	return !activeKeys.some((key) => RELOAD_UNSAFE_SCENES.includes(key));
}
async function tauriSource() {
	const { getCurrent, onOpenUrl } = await __vitePreload(async () => {
		const { getCurrent, onOpenUrl } = await import("./dist-js-CJakSFU2.js");
		return {
			getCurrent,
			onOpenUrl
		};
	}, __vite__mapDeps([0,1,2]));
	return {
		launchLinks: async () => await getCurrent() ?? [],
		listen: (onLink) => void onOpenUrl((urls) => urls.forEach(onLink))
	};
}
async function capacitorSource() {
	const { App } = await __vitePreload(async () => {
		const { App } = await import("./esm-BvUcl1at.js");
		return { App };
	}, __vite__mapDeps([3,4,5]));
	return {
		launchLinks: async () => {
			const launch = await App.getLaunchUrl();
			return launch?.url ? [launch.url] : [];
		},
		listen: (onLink) => void App.addListener("appUrlOpen", (event) => onLink(event.url))
	};
}
/**
* Whether the Android or iOS app build has the App plugin (`@capacitor/app`): the native bridge lists its plugins
* (`Capacitor.PluginHeaders`) before any page script runs. An APK built before it has none, and then `@capacitor/core`
* is not loaded at launch for it (as `platform/power-saving.ts` does for its plugin).
*/
function hasAppPlugin(global = globalThis) {
	return (global.Capacitor?.PluginHeaders)?.some((header) => header.name === "App") ?? false;
}
function sourceFor(platform) {
	if (platform === "tauri") return tauriSource();
	if (platform === "capacitor" && hasAppPlugin()) return capacitorSource();
	return null;
}
var LAUNCH_LINK_KEY = "mc-app-launch-link";
var sessionMemory = {
	get: () => {
		try {
			return globalThis.sessionStorage?.getItem(LAUNCH_LINK_KEY) ?? null;
		} catch {
			return null;
		}
	},
	set: (link) => {
		try {
			globalThis.sessionStorage?.setItem(LAUNCH_LINK_KEY, link);
		} catch {}
	}
};
/** Puts `fragment` on the address, where Boot and Title read it. */
function putOnAddress(fragment, location, history) {
	history.replaceState(history.state, "", `${location.pathname}${location.search}${fragment}`);
}
/**
* The installed app's link handling, started before the game (`main.ts`): resolves once a link the app was started
* with is on the address (or at once, on the web or with none), never later than `maxWaitMs`, so a slow shell never
* holds the game back (a launch link that comes later still opens). Later links reload the page with theirs, once the
* screen is one that loses nothing by it (`canReload`). The shells keep answering the launch link for as long
* as the app runs, so it is opened once (`memory`), not again on every reload.
*/
async function startAppLinks(source = sourceFor(detectPlatform()), location = globalThis.location, history = globalThis.history, maxWaitMs = 600, memory = sessionMemory, canReload = () => true) {
	if (!source) return;
	let started = false;
	let placed = false;
	let waiting = null;
	const reloadWhenSafe = () => {
		if (canReload()) return location.reload();
		if (waiting !== null) return;
		waiting = setInterval(() => {
			if (!canReload()) return;
			if (waiting !== null) clearInterval(waiting);
			location.reload();
		}, 1e3);
	};
	const open = (fragment) => {
		putOnAddress(fragment, location, history);
		placed = true;
		if (started) reloadWhenSafe();
	};
	const atLaunch = (async () => {
		const shell = await source;
		shell.listen((link) => {
			const fragment = gameFragmentOf(link);
			if (fragment) open(fragment);
		});
		const launch = (await shell.launchLinks()).find((link) => gameFragmentOf(link) !== null);
		if (!launch || memory.get() === launch) return;
		memory.set(launch);
		if (placed) return;
		open(gameFragmentOf(launch));
	})().catch(() => void 0);
	await Promise.race([atLaunch, new Promise((resolve) => setTimeout(resolve, maxWaitMs))]);
	started = true;
}
export { launchAppLink as a, startAppLinks as c, hasAppPlugin as i, appReplayLinkOf as n, offersDesktopApp as o, appWatchLinkOf as r, reloadIsSafe as s, appJoinLinkOf as t };
