const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/window-BDVan9_o.js","assets/window-DmRFw-Zq.js","assets/core-BmCth7or.js","assets/event-B6i5xKse.js","assets/core-iIW_76d8.js"])))=>i.map(i=>d[i]);
import { K as resolutionPixelsOf } from "./input-shortcuts-BDd0Axu9.js";
import { n as detectPlatform } from "./platform-gHsC5gzk.js";
import { t as __vitePreload } from "./preload-helper-BhofnfyO.js";
// src/platform/desktop-window.ts
/**
* The desktop app's window mode and resolution (Settings > Display > Window). Tauri only: a browser tab and the phone
* apps never offer or apply them.
*
* A resolution is in the monitor's own (physical) pixels, the numbers a player knows. Only Fullscreen on Windows changes
* the OS's display mode (exclusive fullscreen, `src-tauri/src/display_mode.rs`), and the user's own mode comes back
* when the game leaves Fullscreen, loses focus, quits or crashes. Everywhere else the game draws at the resolution:
*  - Borderless fullscreen: the shell's own borderless fullscreen over the current monitor (taskbar too). Native draws at the monitor's own
*    resolution; any other draws at that size and is scaled to fit the screen (up from a lower one, down from a
*    higher one), with black bars where the shapes differ (`renderSizeOf`; `ui/render-resolution.ts` does the drawing).
*  - Fullscreen: on Windows, the monitor really switches to the chosen display mode (one it reports) and the game
*    fills it 1:1. On macOS it gets its own Space, and on Linux it matches Borderless; there the resolution is drawn
*    and scaled as in Borderless.
*  - Windowed: a normal window. A resolution is the window's own size, centred; Native is a window drawn 1:1 at
*    whatever size it is, opening at the 1440 x 900 `tauri.conf.json` gives it.
* The list offers resolutions from 480p up to 4K, none under the window's minimum, and in Windowed none larger than
* the current monitor.
*
* The pure half (which sizes to offer, what a saved one comes to, what the game draws at) is tested;
* `applyDesktopWindow` only drives the Tauri window API, and `src-tauri/capabilities/default.json` allows the setters
* it calls.
*/
/** The window `tauri.conf.json` opens at, and its minimum, in logical pixels. */
var DEFAULT_WINDOW_LOGICAL = {
	width: 1440,
	height: 900
};
var MIN_WINDOW_LOGICAL = {
	width: 640,
	height: 360
};
/** Common resolutions (4:3, 5:4, 16:9, 16:10, 21:9), smallest first. */
var RESOLUTION_CANDIDATES = [
	"854x480",
	"800x600",
	"1024x768",
	"1280x720",
	"1280x800",
	"1366x768",
	"1280x1024",
	"1440x900",
	"1600x900",
	"1680x1050",
	"1920x1080",
	"1920x1200",
	"2560x1080",
	"2560x1440",
	"2560x1600",
	"3440x1440",
	"3840x2160"
];
/** True when Fullscreen at `resolution` really switches the monitor's display mode rather than scaling the game. */
function switchesDisplayMode(mode, resolution, monitor) {
	return mode === "fullscreen" && monitor?.displayModes !== void 0 && effectiveResolution(resolution, monitor, mode) !== "native";
}
/**
* Whether a physical size is worth offering on this monitor in `mode`: not the screen's own size (that is Native), no
* smaller than the window's minimum, and in Windowed no larger than the screen. Borderless and Fullscreen also offer
* resolutions above native, drawn at that size and scaled down to fit.
*/
function offeredOn(width, height, monitor, mode) {
	const scale = monitor.scaleFactor > 0 ? monitor.scaleFactor : 1;
	if (width === monitor.width && height === monitor.height) return false;
	if (width / scale < MIN_WINDOW_LOGICAL.width || height / scale < MIN_WINDOW_LOGICAL.height) return false;
	return mode !== "windowed" || width <= monitor.width && height <= monitor.height;
}
/** The resolutions to offer on this monitor besides Native, smallest first. */
function resolutionOptionsFor(monitor, mode = "windowed") {
	return (mode === "fullscreen" && monitor.displayModes !== void 0 ? monitor.displayModes : RESOLUTION_CANDIDATES).filter((size) => {
		const px = resolutionPixelsOf(size);
		return offeredOn(px.width, px.height, monitor, mode);
	});
}
/** The resolution a saved choice comes to on this monitor in `mode`: itself when it is offered, otherwise "native". */
function effectiveResolution(size, monitor, mode = "windowed") {
	if (size === "native" || monitor === null) return size;
	return resolutionOptionsFor(monitor, mode).includes(size) ? size : "native";
}
/**
* The size the game draws at, in CSS pixels, when it is scaled to fit the screen: a fullscreen mode at a resolution
* other than native. The bars then follow the shapes: a 4:3 resolution on a 21:9 screen gets them left and right, a
* 21:9 one on a 16:9 screen top and bottom. Null means the game fills its window 1:1 (Windowed, Native, or no monitor read yet).
*/
function renderSizeOf(mode, resolution, monitor) {
	if (mode === "windowed" || monitor === null) return null;
	if (mode === "fullscreen" && monitor.displayModes !== void 0) return null;
	const px = resolutionPixelsOf(effectiveResolution(resolution, monitor, mode));
	if (px === null) return null;
	const scale = monitor.scaleFactor > 0 ? monitor.scaleFactor : 1;
	return {
		width: Math.round(px.width / scale),
		height: Math.round(px.height / scale)
	};
}
var renderSizeHandler = null;
/** `main.ts` registers the Phaser side (`ui/render-resolution.ts`) once the game exists. */
function setRenderSizeHandler(handler) {
	renderSizeHandler = handler;
}
/** True when this build can change its own window: the desktop app. */
function hasDesktopWindow() {
	return detectPlatform() === "tauri";
}
var monitor = null;
/** The current monitor as last read (`refreshDesktopMonitor`), or null before the first read and off desktop. */
function desktopMonitor() {
	return monitor;
}
/** Reads the monitor the window is on now. Resolves null off desktop or when the shell can't say. */
async function refreshDesktopMonitor() {
	if (!hasDesktopWindow()) return null;
	try {
		const { currentMonitor } = await __vitePreload(async () => {
			const { currentMonitor } = await import("./window-BDVan9_o.js");
			return { currentMonitor };
		}, __vite__mapDeps([0,1,2,3]));
		monitor = await monitorFrom(await currentMonitor());
	} catch {}
	return monitor;
}
/**
* The monitor as the game should see it. With a display mode the shell can switch (Windows), its size is the user's
* own mode (native) even while a lower one is in effect, so Native and the lists never shift under a switched mode.
*/
async function monitorFrom(current) {
	if (current === null) return null;
	let shell = null;
	try {
		const { invoke } = await __vitePreload(async () => {
			const { invoke } = await import("./core-iIW_76d8.js");
			return { invoke };
		}, __vite__mapDeps([4,2]));
		shell = await invoke("display_modes");
	} catch {
		shell = null;
	}
	if (shell === null || shell.modes.length === 0) return {
		width: current.size.width,
		height: current.size.height,
		scaleFactor: current.scaleFactor
	};
	return {
		width: shell.native.width,
		height: shell.native.height,
		scaleFactor: current.scaleFactor,
		displayModes: shell.modes.map((m) => `${m.width}x${m.height}`)
	};
}
var isMac = () => /Mac/.test(globalThis.navigator?.platform ?? globalThis.navigator?.userAgent ?? "");
/** True while this session has the monitor switched to another display mode. */
var displaySwitched = false;
/** Calls are chained so two quick changes (a click while the last one is still applying) land in order. */
var applying = Promise.resolve();
/** Puts the window into `mode` and draws the game at `size`. Does nothing off desktop. */
function applyDesktopWindow(mode, size) {
	if (!hasDesktopWindow()) return Promise.resolve();
	applying = applying.then(() => applyNow(mode, size)).catch((error) => console.warn("desktop window:", error)).then(() => renderSizeHandler?.(renderSizeOf(mode, size, monitor)));
	return applying;
}
async function applyNow(mode, size) {
	const { getCurrentWindow, currentMonitor, LogicalSize, PhysicalSize } = await __vitePreload(async () => {
		const { getCurrentWindow, currentMonitor, LogicalSize, PhysicalSize } = await import("./window-BDVan9_o.js");
		return {
			getCurrentWindow,
			currentMonitor,
			LogicalSize,
			PhysicalSize
		};
	}, __vite__mapDeps([0,1,2,3]));
	const { invoke } = await __vitePreload(async () => {
		const { invoke } = await import("./core-iIW_76d8.js");
		return { invoke };
	}, __vite__mapDeps([4,2]));
	const window = getCurrentWindow();
	monitor = await monitorFrom(await currentMonitor()) ?? monitor;
	if (switchesDisplayMode(mode, size, monitor)) {
		const px = resolutionPixelsOf(effectiveResolution(size, monitor, mode));
		if (!await window.isFullscreen()) await window.setFullscreen(true);
		await window.setFocus();
		await invoke("set_display_mode", {
			width: px.width,
			height: px.height
		});
		displaySwitched = true;
		return;
	}
	if (displaySwitched) {
		await invoke("restore_display_mode", { fit: mode !== "windowed" });
		displaySwitched = false;
	}
	if (mode === "borderless") {
		if (isMac()) {
			if (await window.isFullscreen()) await window.setFullscreen(false);
			await window.setSimpleFullscreen(true);
		} else await window.setFullscreen(true);
		await window.setFocus();
		return;
	}
	if (isMac()) await window.setSimpleFullscreen(false);
	if (mode === "fullscreen") {
		await window.setFullscreen(true);
		await window.setFocus();
		return;
	}
	if (await window.isFullscreen()) await window.setFullscreen(false);
	if (await window.isMaximized()) await window.unmaximize();
	await window.setDecorations(true);
	const pixels = resolutionPixelsOf(effectiveResolution(size, monitor));
	await window.setSize(pixels === null ? new LogicalSize(DEFAULT_WINDOW_LOGICAL.width, DEFAULT_WINDOW_LOGICAL.height) : new PhysicalSize(pixels.width, pixels.height));
	await window.center();
}
/** At launch: applies the saved choice, unless it is the window the app already opens as. */
function applyDesktopWindowOnLaunch(settings) {
	if (settings.displayMode === "windowed" && settings.resolution === "native") {
		refreshDesktopMonitor();
		return;
	}
	applyDesktopWindow(settings.displayMode, settings.resolution);
}
/** Closes the desktop app's one window, which ends the app. Does nothing off desktop. */
async function quitToDesktop() {
	if (!hasDesktopWindow()) return;
	const { getCurrentWindow } = await __vitePreload(async () => {
		const { getCurrentWindow } = await import("./window-BDVan9_o.js");
		return { getCurrentWindow };
	}, __vite__mapDeps([0,1,2,3]));
	await getCurrentWindow().close();
}
/** SteamOS (the Steam Deck) and Bazzite (handhelds and HTPCs), by their os-release `ID` / `ID_LIKE`. */
function isHandheldLinux(distroIds) {
	return distroIds.some((id) => id === "steamos" || id === "bazzite");
}
/** The display a Steam Deck starts with: Fullscreen at the screen's own resolution (1280 x 800 on the Deck). */
var HANDHELD_DISPLAY = {
	displayMode: "fullscreen",
	resolution: "native"
};
var handheld = false;
/** True once the launch check (`desktopLaunchSettings`) found SteamOS or Bazzite. */
function onHandheldLinux() {
	return handheld;
}
/**
* The settings to launch with: on SteamOS or Bazzite, Fullscreen at native until the player picks a window mode of
* their own (`displayModeSaved`); unchanged everywhere else.
*/
async function desktopLaunchSettings(settings, displayModeSaved) {
	if (!hasDesktopWindow()) return settings;
	try {
		const { invoke } = await __vitePreload(async () => {
			const { invoke } = await import("./core-iIW_76d8.js");
			return { invoke };
		}, __vite__mapDeps([4,2]));
		handheld = isHandheldLinux(await invoke("linux_distro"));
	} catch {
		handheld = false;
	}
	return handheld && !displayModeSaved ? {
		...settings,
		...HANDHELD_DISPLAY
	} : settings;
}
export { desktopMonitor as a, quitToDesktop as c, setRenderSizeHandler as d, desktopLaunchSettings as i, refreshDesktopMonitor as l, applyDesktopWindow as n, hasDesktopWindow as o, applyDesktopWindowOnLaunch as r, onHandheldLinux as s, HANDHELD_DISPLAY as t, resolutionOptionsFor as u };
