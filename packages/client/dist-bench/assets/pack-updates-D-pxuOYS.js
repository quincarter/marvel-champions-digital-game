import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { t as CLIENT_VERSION } from "./version-CV8y2rRT.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { a as sharedPackStore, c as packStateOf, o as SUPPORTED_DSL_FEATURES } from "./active-packs-BuO9aId4.js";
import { i as loadCatalog, n as cachedCatalog, o as saveCatalog, r as isNewerCatalog } from "./catalog-DN4T1J2s.js";
import { a as setShownReportButton, r as reportSlots } from "./primary-activation-WIr1W3fm.js";
import { n as reportButtonSlot } from "./report-button-Com-Qxhm.js";
// src/ui/chrome-state.ts
var HIDDEN = {
	rect: null,
	lit: false
};
var states = /* @__PURE__ */ new Map();
var listeners$1 = /* @__PURE__ */ new Set();
var sameRect = (a, b) => a === b || a !== null && b !== null && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
/** Publishes a button's state; a no-op when it is the state already published. */
function setChromeButton(key, state) {
	const was = chromeButton(key);
	if (sameRect(was.rect, state.rect) && was.lit === state.lit) return;
	states.set(key, state);
	for (const listener of [...listeners$1]) listener();
}
function chromeButton(key) {
	return states.get(key) ?? HIDDEN;
}
/** Calls `listener` whenever a button's state changes; returns the function that stops listening. */
function onChromeChange(listener) {
	listeners$1.add(listener);
	return () => listeners$1.delete(listener);
}
// src/ui/dom-chrome.ts
/**
* Screens that draw the top-bar chrome buttons themselves, in the DOM (the Title's icon row). The chrome scenes (Report,
* music, language, theme) still follow the screen's slot, so the pop-ups anchor to it and the focus route and the tap
* handlers keep working, but the chrome layer (`dom/chrome-layer.ts`) draws none of the four buttons while the screen
* under it draws its own.
*/
var screens = /* @__PURE__ */ new Set();
/** Says that the screen `sceneKey` draws the chrome buttons in its own DOM (or stops saying so). */
function setChromeDrawnByDom(sceneKey, on) {
	if (on) screens.add(sceneKey);
	else screens.delete(sceneKey);
}
/** Whether the screen that owns the chrome slot (`sceneKey`) draws the buttons itself. */
function chromeDrawnByDom(sceneKey) {
	return sceneKey !== void 0 && screens.has(sceneKey);
}
// src/scenes/report-button.ts
/**
* The Report button (#176): a bug icon in the top bar of the screen the player is on, which opens "Report an issue"
* (`scenes/report-issue.ts`). Where it is drawn, and when it hides, is `view/report-button.ts`.
*
* It runs for the whole session from Boot, kept above every other scene, so it stays usable under the in-game
* overlays that leave the Board's top bar showing. It is chrome, not an overlay: it never covers a search field
* (`ui/widgets.ts`'s `CHROME_SCENES` check) and never turns another scene's input off. It paints nothing and takes no
* press itself: it follows the slot and publishes where the button is (`ui/chrome-state.ts`); the Lit chrome layer
* (`dom/chrome-layer.ts`) draws it and calls `openReportIssue`.
*/
var ReportButtonScene = class extends __webpack_exports__default.Scene {
	#rect = null;
	constructor() {
		super(SCENES.reportButton);
	}
	create() {
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			setShownReportButton(null);
			setChromeButton("report", {
				rect: null,
				lit: false
			});
		});
		this.#place(null);
	}
	/**
	* Follows the slot every frame, since screens and overlays come and go without telling this scene, and stays on
	* top: a few screens bring their own overlay to the top of the scene list (Inspect over Set cards,
	* `scenes/board/searched-pick-sheet.ts` and `scenes/boot.ts`).
	*/
	update() {
		const manager = this.scene.manager;
		const last = manager.scenes.length - 1;
		const panelUp = manager.isActive(SCENES.reportIssue);
		if (panelUp && manager.getIndex(SCENES.reportIssue) !== last) manager.bringToTop(SCENES.reportIssue);
		else if (!panelUp && manager.getIndex(SCENES.reportButton) !== last) manager.bringToTop(SCENES.reportButton);
		const running = manager.getScenes(true).map((scene) => ({
			key: scene.scene.key,
			visible: scene.sys.settings.visible
		}));
		const slot = reportButtonSlot(running, reportSlots());
		this.#place(slot?.rect ?? null);
		setChromeButton("report", {
			rect: chromeDrawnByDom(slot?.key) || !this.sys.settings.visible ? null : this.#rect,
			lit: false
		});
	}
	/** Read by the debug snapshot (`ui/debug-dump.ts`). */
	debugState() {
		return { rect: this.#rect };
	}
	#place(rect) {
		if (rect === this.#rect || rect !== null && this.#rect !== null && rect.x === this.#rect.x && rect.y === this.#rect.y && rect.width === this.#rect.width && rect.height === this.#rect.height) return;
		this.#rect = rect;
		setShownReportButton(rect);
	}
};
/** Opens the report panel over whatever is on screen, once. */
function openReportIssue(scene) {
	if (scene.scene.isActive(SCENES.reportIssue)) return;
	scene.scene.launch(SCENES.reportIssue);
}
// src/packs/pack-updates.ts
/** How long a fetched catalog answers the Title before it is fetched again. */
var CHECK_INTERVAL_MS = 9e5;
var APP_CONTEXT = {
	appVersion: CLIENT_VERSION,
	supportedDslFeatures: SUPPORTED_DSL_FEATURES
};
/** The installed packs `index` offers an installable update for. Pure. */
function packUpdateCountOf(index, installed, context = APP_CONTEXT) {
	const byId = new Map(installed.map((pack) => [pack.id, pack]));
	let count = 0;
	for (const entry of index.packs) {
		const pack = byId.get(entry.id);
		if (!pack) continue;
		if (packStateOf({
			entry,
			installed: pack,
			...context
		}).state === "update") count += 1;
	}
	return count;
}
/** The badge's words: the count, capped at "9+" so it stays one small disc. */
function badgeTextOf(count) {
	return count > 9 ? "9+" : String(count);
}
var count = 0;
var lastIndex;
var lastFetched = Number.NEGATIVE_INFINITY;
var inFlight;
/** Bumped by each `notePackUpdates`: a check that started before it read an older installed list, and reads it again. */
var noted = 0;
var listeners = /* @__PURE__ */ new Set();
/** The last count worked out; 0 until a check has run. */
function packUpdateCount() {
	return count;
}
/** Calls `listener` whenever the count changes; returns the unsubscribe. */
function onPackUpdateCount(listener) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}
function setCount(next) {
	if (next === count) return;
	count = next;
	for (const listener of [...listeners]) listener(count);
}
/**
* The Mod Store's own catalog and installed list, after it loads or changes a pack. `offline` (the store showed its
* saved copy) keeps the next Title check reaching for the network.
*/
function notePackUpdates(index, installed, offline = false) {
	noted += 1;
	if (index && !(lastIndex && isNewerCatalog(lastIndex, index))) {
		lastIndex = index;
		lastFetched = offline ? Number.NEGATIVE_INFINITY : Date.now();
	}
	const known = lastIndex ?? index;
	if (known) setCount(packUpdateCountOf(known, installed));
}
/**
* Works the count out again and returns it. Never throws: with no network it uses the saved catalog, and with no
* catalog at all (or nothing installed) the count is 0. Concurrent calls share one check.
*/
function checkPackUpdates(deps = {}) {
	inFlight ??= runCheck(deps).finally(() => {
		inFlight = void 0;
	});
	return inFlight;
}
async function runCheck(deps) {
	const now = deps.now ?? Date.now;
	const started = noted;
	let installed;
	try {
		installed = await (deps.store ?? sharedPackStore()).list();
	} catch {
		return count;
	}
	if (installed.length === 0) {
		if (noted === started) setCount(0);
		return count;
	}
	let index = lastIndex;
	if (deps.force || !index || now() - lastFetched >= 9e5) {
		let fresh;
		try {
			let timer;
			const timeout = new Promise((_, reject) => {
				timer = setTimeout(() => reject(/* @__PURE__ */ new Error("The catalog took too long")), deps.timeoutMs ?? 2e4);
			});
			try {
				fresh = (await Promise.race([loadCatalog({
					...deps,
					storage: null
				}), timeout])).index;
			} finally {
				clearTimeout(timer);
			}
		} catch {
			const saved = cachedCatalog(deps.storage);
			if (saved && (!index || isNewerCatalog(saved, index))) index = saved;
		}
		if (fresh) {
			let newest = fresh;
			for (const other of [cachedCatalog(deps.storage), lastIndex]) if (other && isNewerCatalog(other, newest)) newest = other;
			index = newest;
			lastIndex = newest;
			lastFetched = now();
			saveCatalog(newest, deps.storage);
		}
	}
	let seen = started;
	for (let tries = 0; noted !== seen; tries += 1) {
		if (tries === 3) return count;
		seen = noted;
		try {
			installed = await (deps.store ?? sharedPackStore()).list();
		} catch {
			return count;
		}
		if (lastIndex && (!index || isNewerCatalog(lastIndex, index))) index = lastIndex;
	}
	if (index) setCount(packUpdateCountOf(index, installed));
	return count;
}
export { onPackUpdateCount as a, openReportIssue as c, chromeButton as d, onChromeChange as f, notePackUpdates as i, chromeDrawnByDom as l, badgeTextOf as n, packUpdateCount as o, setChromeButton as p, checkPackUpdates as r, ReportButtonScene as s, CHECK_INTERVAL_MS as t, setChromeDrawnByDom as u };
