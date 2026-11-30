const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/dist-BlgxlieR.js","assets/dist-Bun68IPf.js"])))=>i.map(i=>d[i]);
import { V as couchModeFactor, W as fpsLimitOf } from "./input-shortcuts-BDd0Axu9.js";
import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { n as couchFactorFor, r as couchSizeOf } from "./couch-mode-B8EU434h.js";
import { s as setTextResolution } from "./theme-Cwdm7LOU.js";
import { C as currentRenderScale, E as setRenderScale } from "./widgets-BW_6LTr4.js";
import { _ as screenEnvironment, c as deviceTierOf, d as tierLabelOf, f as knownHardware, g as renderScaleFor, h as drawsAtScreenDensity, l as hardwareSummaryOf, t as appSession, v as textResolutionFor } from "./session-DZB5jeGQ.js";
import { t as __vitePreload } from "./preload-helper-BhofnfyO.js";
// src/ui/render-resolution.ts
/**
* Draws the game at a fixed resolution scaled up to fill the window, black bars where the shapes differ: the desktop
* app's Borderless and Fullscreen modes at a resolution below native (`platform/desktop-window.ts#renderSizeOf`).
*
* The game normally runs in Phaser's RESIZE mode, where the canvas is its parent's size in CSS pixels (`main.ts`). A
* fixed resolution switches it to FIT: the canvas's drawing buffer is the chosen size, Phaser scales it to fit #game
* and centres it, and maps pointer input and the DOM text fields through that same scale. Scenes see the chosen size
* as `scale.gameSize` and get the usual `resize` event, so they lay out for it as they would for a window that size.
*
* Couch mode (`applyCouchMode`) uses the same FIT path at a smaller game size. Under `?renderer=canvas` the render scale
* (`ui/render-scale.ts`) never installs, so the scaled-up game is soft there.
*/
/** The letterbox colour: the bars read as the screen's edge, not as part of the table. */
var BARS = "#000";
/** The desktop app's fixed resolution (`applyRenderSize`), or null for the window's own size. */
var fixed = null;
/** Couch mode's factor (`applyCouchMode`): 1 is off. */
var couch = 1;
/** The factor couch mode really uses now (`couchFactorFor` on this window), and who to tell when it moves. */
var used = 1;
var usedHandler = null;
var watching = null;
/** Draws the game at a fixed resolution scaled to fit the window (null: back to the window's own size). */
function applyRenderSize(game, size) {
	fixed = size;
	refit(game);
}
/** The factor couch mode really uses now: the choice, lowered where the window is too small for it (1 when off). */
function couchFactorInUse() {
	return used;
}
/** Called once; the handler runs after a refit changed the factor in use (a resize can), to redraw at scale. */
function setCouchFactorHandler(handler) {
	usedHandler = handler;
}
/** The size couch mode divides: the fixed resolution, else #game's own size; null before #game has one. */
function couchBaseSize(game) {
	const parent = game.scale.parent;
	if (fixed !== null) return fixed;
	if (parent === null || parent.clientWidth <= 0 || parent.clientHeight <= 0) return null;
	return {
		width: parent.clientWidth,
		height: parent.clientHeight
	};
}
/**
* Couch mode: the game lays out at the window's size divided by `factor` and Phaser scales it up to fill, so
* everything is `factor` times bigger with no bars (the aspect is the window's). On top of a fixed resolution it
* divides that instead. Follows the window: a resize, a rotation, and the visible-area trim
* (`platform/visible-area.ts`) all resize #game, which a ResizeObserver reports. 1 returns to RESIZE exactly as
* without it.
*/
function applyCouchMode(game, factor) {
	couch = Math.max(1, factor);
	refit(game);
}
function targetOf(game) {
	const base = couchBaseSize(game);
	if (base === null || couch <= 1 && fixed === null) return null;
	const factor = couchFactorFor(couch, base);
	return {
		size: couchSizeOf(base, factor),
		factor
	};
}
function refit(game) {
	const scale = game.scale;
	const parent = scale.parent;
	watchParent(game, fixed === null && couch > 1 ? parent : null);
	const target = targetOf(game);
	const size = target?.size ?? null;
	const factor = target?.factor ?? 1;
	if (size === null) {
		if (scale.scaleMode === __webpack_exports__default.Scale.RESIZE) {
			publish(factor);
			return;
		}
		scale.scaleMode = __webpack_exports__default.Scale.RESIZE;
		scale.autoCenter = __webpack_exports__default.Scale.NO_CENTER;
		scale.displaySize.setAspectMode(__webpack_exports__default.Structs.Size.NONE);
		game.canvas.style.marginLeft = "";
		game.canvas.style.marginTop = "";
		game.canvas.style.width = "";
		game.canvas.style.height = "";
		if (parent !== null) parent.style.background = "";
		scale.refresh();
		publish(factor);
		return;
	}
	scale.scaleMode = __webpack_exports__default.Scale.FIT;
	scale.autoCenter = __webpack_exports__default.Scale.CENTER_BOTH;
	scale.displaySize.setAspectMode(__webpack_exports__default.Structs.Size.FIT);
	scale.displaySize.setParent(scale.parentSize);
	if (parent !== null) parent.style.background = BARS;
	scale.setGameSize(size.width, size.height);
	scale.refresh();
	publish(factor);
}
function publish(factor) {
	if (factor === used) return;
	used = factor;
	usedHandler?.();
}
/** While couch mode follows the window, re-fits whenever #game changes size; stops otherwise. */
function watchParent(game, parent) {
	if (watching?.parent === parent) return;
	watching?.observer.disconnect();
	watching = null;
	if (parent === null || typeof ResizeObserver === "undefined") return;
	const observer = new ResizeObserver(() => {
		const size = targetOf(game)?.size;
		const now = game.scale.gameSize;
		if (size !== void 0 && (size.width !== now.width || size.height !== now.height)) refit(game);
	});
	observer.observe(parent);
	watching = {
		parent,
		observer
	};
}
// src/platform/screen-settings.ts
var refresh = null;
/** The screen's refresh rates, once the app has answered (`readRefreshInfo`). */
function knownRefreshInfo() {
	return refresh;
}
/** Whether this app build has the `DisplayRate` plugin (an older APK has not), as `hasPowerSavingPlugin` reads it. */
function hasDisplayRatePlugin(global = globalThis) {
	const headers = global.Capacitor?.PluginHeaders;
	return Array.isArray(headers) && headers.some((header) => header?.name === "DisplayRate");
}
var plugin = null;
function displayRate() {
	if (plugin !== null) return plugin;
	const env = screenEnvironment();
	if (env.platform !== "capacitor" || !/android/i.test(env.userAgent) || !hasDisplayRatePlugin()) {
		plugin = Promise.resolve(null);
		return plugin;
	}
	plugin = __vitePreload(async () => {
		const { registerPlugin } = await import("./dist-BlgxlieR.js");
		return { registerPlugin };
	}, __vite__mapDeps([0,1])).then(({ registerPlugin }) => ({ plugin: registerPlugin("DisplayRate") })).catch(() => null);
	return plugin;
}
/** Reads the screen's refresh rates from the Android app; resolves null anywhere else. */
async function readRefreshInfo() {
	const boxed = await displayRate();
	if (boxed === null) return null;
	try {
		refresh = await boxed.plugin.getInfo();
	} catch {}
	return refresh;
}
var requestedFps = null;
function requestRefreshRate(rate) {
	const fps = fpsLimitOf(rate);
	if (fps === requestedFps) return;
	requestedFps = fps;
	displayRate().then((boxed) => boxed?.plugin.setFrameRate({ fps }).catch(() => {}));
}
/** The render scale and the sharp text to match, for the settings and couch factor in effect now. */
function followRenderScale(settings) {
	const scale = renderScaleFor(settings, screenEnvironment(), couchFactorInUse());
	if (scale !== currentRenderScale()) setRenderScale(scale);
	applyTextResolution(settings);
}
/** Sets the text resolution for `settings` at the density the game draws at now (couch mode's scale-up included). */
function applyTextResolution(settings) {
	const env = screenEnvironment();
	setTextResolution(textResolutionFor(settings, currentRenderScale(), drawsAtScreenDensity(env.search)));
}
/**
* The density Sharper text aims for: the screen's own pixel ratio or the render scale the game draws at, whichever is
* higher. At a pixel ratio of 1 under couch mode the game draws at 2x, so text has to as well.
*/
function drawnDensity() {
	return Math.max(globalThis.devicePixelRatio || 1, currentRenderScale());
}
var followingCouch = false;
/** Puts the screen settings into effect on a running game: the render scale, sharp text to match, and the frame rate. */
function applyScreenSettings(game, settings) {
	if (!followingCouch) {
		followingCouch = true;
		setCouchFactorHandler(() => followRenderScale(appSession().settings));
	}
	applyCouchMode(game, couchModeFactor(settings.couchMode));
	followRenderScale(settings);
	game.loop.setFPSLimit(fpsLimitOf(settings.frameRate));
	requestRefreshRate(settings.frameRate);
}
/**
* The issue report's "Display" line where the game draws past 1x: the buffer it draws, the choices in effect, and the
* hardware check behind them. Empty elsewhere, so the report reads as it always did there.
*/
function displayLineOf(width, height) {
	const env = screenEnvironment();
	if (!drawsAtScreenDensity(env.search)) return {};
	const scale = currentRenderScale();
	const { renderScale, frameRate } = appSession().settings;
	const hardware = knownHardware();
	const tier = tierLabelOf(deviceTierOf(hardware));
	const summary = hardwareSummaryOf(hardware);
	const refresh = knownRefreshInfo();
	return { display: `${Math.round(width * scale)}x${Math.round(height * scale)} at ${scale}x (devicePixelRatio ${env.devicePixelRatio}), resolution ${renderScale}, frame rate ${frameRate}${refresh ? ` (screen up to ${refresh.maxRefreshRate} Hz)` : ""} · ${tier}${summary ? ` (${summary})` : ""}` };
}
export { knownRefreshInfo as a, couchBaseSize as c, drawnDensity as i, applyTextResolution as n, readRefreshInfo as o, displayLineOf as r, applyRenderSize as s, applyScreenSettings as t };
