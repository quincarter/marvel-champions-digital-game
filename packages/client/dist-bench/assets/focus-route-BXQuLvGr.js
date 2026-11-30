import { i as onInputDeviceChange, t as inputDevice } from "./input-device-Dd1CTaHi.js";
import { o as shownReportButton, t as activationTarget } from "./primary-activation-WIr1W3fm.js";
import { i as McSelectionRing } from "./widgets-BW_6LTr4.js";
import { s as stepKey, t as spatialStep } from "./spatial-nav-roYtT_8u.js";
import { b as claimTab, n as bindKeyboard, t as bindGamepad } from "./input-DMPENlYx.js";
import { t as bindExtraInput } from "./extra-input-DVu6WJ6l.js";
import { n as SCENES, t as CHROME_SCENES } from "./keys-cAzz-xfx.js";
// src/ui/music-slot.ts
var slots$1 = /* @__PURE__ */ new Map();
var shown$1 = null;
function setMusicSlot(sceneKey, rect) {
	if (rect) slots$1.set(sceneKey, rect);
	else slots$1.delete(sceneKey);
}
function musicSlots() {
	return slots$1;
}
/** Where the music button is drawn now, or null while it is hidden: the music player opens from it. */
function shownMusicButton() {
	return shown$1;
}
function setShownMusicButton(rect) {
	shown$1 = rect;
}
var shownLanguage = null;
/** Where the card language button, which follows these slots too, is drawn now, or null while it is hidden. */
function shownLanguageButton() {
	return shownLanguage;
}
function setShownLanguageButton(rect) {
	shownLanguage = rect;
}
// src/ui/theme-slot.ts
var slots = /* @__PURE__ */ new Map();
/**
* A screen whose top edge is its own panel's header (Settings) leaves the toggle a slot there, by scene key, rather
* than have it float over the panel's border. Null clears it.
*/
function setThemeSlot(sceneKey, rect) {
	if (rect) slots.set(sceneKey, rect);
	else slots.delete(sceneKey);
}
function themeSlots() {
	return slots;
}
var shown = null;
/** Where the toggle is drawn now, or null while it is hidden. */
function shownThemeButton() {
	return shown;
}
function setShownThemeButton(rect) {
	shown = rect;
}
// src/view/chrome-stops.ts
var NONE = {
	music: null,
	report: null,
	language: null,
	theme: null
};
var overlaps = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
function chromeStopsOf(input) {
	if (input.excluded || !input.isTop) return NONE;
	const free = (rect) => rect && !input.own.some((own) => overlaps(own, rect)) ? rect : null;
	return {
		music: free(input.music),
		report: free(input.report),
		language: input.music ? free(input.language) : null,
		theme: input.music ? free(input.theme) : null
	};
}
/**
* The dark mode button where it floats alone at the top centre of a screen (#735): no stop on the route (it would join
* Tab's walk and every narrowed route, a sheet's or a tooltip's), but the place Up goes from a stop with nothing above
* it. Null while the row is shown (the row's own stops have it then), for a screen not on top, or where the screen's
* own stop already sits over it.
*/
function floatingThemeStopOf(input) {
	if (input.excluded || !input.isTop || input.music || !input.theme) return null;
	const theme = input.theme;
	return input.own.some((own) => overlaps(own, theme)) ? null : theme;
}
// src/scenes/focus-route.ts
/** The focus keys of the two top-bar chrome buttons, added to every route while they are on screen. */
var CHROME_MUSIC_STOP = "chrome:music";
var CHROME_REPORT_STOP = "chrome:report";
/** The language button, on a route with `topRow`. */
var CHROME_LANGUAGE_STOP = "chrome:language";
/**
* The dark mode button: on a route with `topRow`; elsewhere, where it floats alone, Up from the top reaches it off the
* route (#735).
*/
var CHROME_THEME_STOP = "chrome:theme";
var CHROME_STOPS = /* @__PURE__ */ new Set([
	CHROME_MUSIC_STOP,
	CHROME_REPORT_STOP,
	CHROME_LANGUAGE_STOP,
	CHROME_THEME_STOP
]);
/** Whether `rect` overlaps the stop's `view` at all (no view: always). */
function inView(rect, view) {
	if (!view) return true;
	const v = typeof view === "function" ? view() : view;
	return rect.y < v.y + v.height && rect.y + rect.height > v.y && rect.x < v.x + v.width && rect.x + rect.width > v.x;
}
var FocusRoute = class {
	#scene;
	#onCancel;
	#onPage;
	#onHomeEnd;
	#onFocusChange;
	#onPause;
	#notBelowChrome;
	#barAboveChrome;
	#onView;
	#onLog;
	#onExpand;
	#primary;
	#onTab;
	#onToggle;
	#onInspect;
	#reachAcross;
	#topRow;
	/** The ring is hidden after the mouse takes over, until the next pad or keyboard input. */
	#ringHidden = false;
	#chromeFrame = -1;
	#chromeStops = /* @__PURE__ */ new Map();
	/** The dark mode button floating alone at the top centre: off the route, reached by Up from the top (#735). */
	#floatingTheme = null;
	/** The stop Up left for the floating dark mode button: Down from the button goes back there. */
	#themeFrom = null;
	#ownOrder = [];
	#ownStops = /* @__PURE__ */ new Map();
	#focus = null;
	#ring = null;
	#makeRing;
	#ringColor;
	/** Where the ring was drawn last, to notice a stop that moved under it. */
	#ringRect = null;
	/**
	* Binds the scene's keyboard and pad. Both listeners live on the scene's own
	* input plugins, which drop them when the scene shuts down, so there is
	* nothing to unbind.
	*/
	constructor(scene, options = {}) {
		this.#scene = scene;
		this.#onCancel = options.onCancel;
		this.#onPage = options.onPage;
		this.#onHomeEnd = options.onHomeEnd;
		this.#onFocusChange = options.onFocusChange;
		const blocked = options.blocked;
		claimTab(scene, () => this.#order.length > 0 && !(blocked?.() ?? false));
		this.#onPause = options.onPause;
		this.#onView = options.onView;
		this.#notBelowChrome = new Set(options.notBelowChrome ?? []);
		this.#barAboveChrome = options.barAboveChrome;
		this.#onLog = options.onLog;
		this.#onExpand = options.onExpand;
		this.#primary = options.primary;
		this.#onTab = options.onTab;
		this.#onToggle = options.onToggle;
		this.#onInspect = options.onInspect;
		const reachAcross = options.reachAcross ?? false;
		this.#reachAcross = typeof reachAcross === "function" ? reachAcross : () => reachAcross;
		this.#topRow = options.topRow ?? false;
		this.#makeRing = options.ring ?? ((ringScene, color) => new McSelectionRing(ringScene, color, true));
		let touching = inputDevice().mode === "touch";
		const unsubscribe = onInputDeviceChange((state) => {
			if (state.mode === "touch" !== touching) {
				touching = state.mode === "touch";
				this.#drawRing();
			}
			if (!state.mouseMoving || this.#ringHidden) return;
			this.#ringHidden = true;
			this.#drawRing();
		});
		const follow = () => {
			if (!this.#ring || this.#focus === null) return;
			if (CHROME_STOPS.has(this.#focus) && !this.#ownStops.has(this.#focus)) {
				const hidden = (this.#focus === "chrome:report" ? shownReportButton() : this.#focus === "chrome:theme" ? shownThemeButton() : shownMusicButton()) === null;
				const rect = this.#stopOf(this.#focus)?.rect;
				const ring = this.#ringRect;
				const moved = rect !== void 0 && (rect.x !== ring?.x || rect.y !== ring.y || rect.width !== ring.width || rect.height !== ring.height);
				if (hidden || moved) this.#drawRing();
				return;
			}
			const stop = this.#ownStops.get(this.#focus);
			if (!stop || typeof stop.rect !== "function") return;
			const rect = stop.rect();
			const last = this.#ringRect;
			if (last && last.x === rect.x && last.y === rect.y && last.width === rect.width && last.height === rect.height) return;
			this.#ringRect = rect;
			if (inView(rect, stop.view)) this.#ring.show(rect, "static", true, stop.element ?? null);
			else this.#ring.hide();
		};
		scene.events.on("update", follow);
		const release = () => {
			unsubscribe();
			this.#ring?.destroy();
			this.#ring = null;
			scene.events.off("update", follow);
			scene.events.off("shutdown", release);
			scene.events.off("destroy", release);
		};
		scene.events.once("shutdown", release);
		scene.events.once("destroy", release);
		const onTrigger = options.onTrigger;
		const binding = {
			...options.onInspectZoom ? { onInspectZoom: options.onInspectZoom } : {},
			...options.zoomEnabled ? { zoomEnabled: options.zoomEnabled } : {},
			...onTrigger || options.picks ? { onLayer: (layer) => {
				options.picks?.onLayer(layer);
				if (layer !== null) onTrigger?.(layer);
			} } : {},
			...options.picks ? {
				onLayerPress: (layer, index) => {
					if (!options.picks.active()) return false;
					options.picks.onLayerPress(layer, index);
					return true;
				},
				pickModifiers: () => options.picks.active(),
				onBumper: (bumper) => options.picks.onBumper(bumper),
				onBumperPick: (bumper, index) => options.picks.onBumperPick(bumper, index)
			} : {},
			...options.onLog && options.onView ? { onViewTap: options.onView } : {},
			blocked: options.blocked ?? (() => false),
			onIntent: (intent, source) => this.#onIntent(intent, source),
			onScroll: (dx, dy, dtMs) => {
				if ((this.#focus === null ? void 0 : this.#stopOf(this.#focus))?.scroll?.(dx, dy, dtMs)) return;
				options.onScroll?.(dx, dy, dtMs);
			}
		};
		bindKeyboard(scene, binding);
		bindGamepad(scene, binding);
		if (options.onTab) {
			const onTab = options.onTab;
			bindExtraInput(scene, {
				blocked: binding.blocked,
				zones: {
					previous: () => this.#tab(onTab, -1),
					next: () => this.#tab(onTab, 1)
				}
			});
		}
		if (options.onLog) bindExtraInput(scene, {
			blocked: binding.blocked,
			log: options.onLog
		});
		if (options.onView || options.onExpand) bindExtraInput(scene, {
			blocked: binding.blocked,
			peekExpand: {
				...options.onView ? { peek: options.onView } : {},
				...options.onExpand ? { expand: options.onExpand } : {}
			}
		});
	}
	/** Inspect on the focused stop, as Y would (View does it on screens where Y is taken). */
	inspectFocused() {
		if (this.#focus) this.#stopOf(this.#focus)?.inspect?.();
	}
	get focused() {
		return this.#focus;
	}
	/** Moves focus to `key` as a pad step would (stop scrolls into view, ring drawn, onFocusChange hears it). A non-stop key drops focus. */
	focusKey(key) {
		this.#ringHidden = false;
		this.#moveTo(key !== null && this.#order.includes(key) ? key : null);
	}
	/**
	* This rebuild's route and controls. Call it last in a rebuild, after the
	* scene has cleared and redrawn its display list, so the ring sits over the
	* control it frames. Focus survives by key; a key that left the route is dropped.
	*
	* `ringColor` is for a ground the red ring would vanish into — Game Over's
	* Hero Red loss screen.
	*/
	set(order, stops, ringColor) {
		this.#ownOrder = order.filter((key) => stops.has(key));
		this.#ownStops = stops;
		this.#chromeFrame = -1;
		this.#ringColor = ringColor;
		this.#drawRing();
		this.#publishForE2e();
	}
	/**
	* Dev-only e2e hooks (never referenced by product code): `window.__mcFocusState[sceneKey]()` is the focused key and
	* whether the ring is drawn; `window.__mcFocusRoutes[sceneKey]()` lists this scene's current stops — key and
	* on-screen rect, in route order — so a Playwright run can click a control by what it is rather than by pixel
	* guesses, and read which controls exist right now (a disabled button has no stop, or one marked `disabled`).
	*/
	#publishForE2e() {
		const w = window;
		w.__mcFocusRoutes ??= {};
		const state = window;
		state.__mcFocusState ??= {};
		state.__mcFocusState[this.#scene.sys.settings.key] = () => ({
			focus: this.#focus,
			ringShown: this.#ring !== null && this.#ring.graphics.visible,
			ringRect: this.#ringRect
		});
		w.__mcFocusRoutes[this.#scene.sys.settings.key] = () => this.#order.map((key) => {
			const stop = this.#stopOf(key);
			const rect = typeof stop.rect === "function" ? stop.rect() : stop.rect;
			return stop.disabled ? {
				key,
				rect,
				disabled: true
			} : {
				key,
				rect
			};
		});
		const reveal = window;
		reveal.__mcFocusReveal ??= {};
		reveal.__mcFocusReveal[this.#scene.sys.settings.key] = (key) => this.#stopOf(key)?.ensureVisible?.();
	}
	/**
	* The music note and the bug in the top bar (and the language and theme buttons, with `topRow`), as focus stops, while
	* they are drawn and this is the screen on top: pressing up or right from the top row reaches them on every screen. A
	* screen that already has a stop over one of them keeps its own. Also finds the floating theme button (#735).
	*/
	#chrome() {
		const frame = this.#scene.game.loop.frame;
		if (this.#chromeFrame === frame) return this.#chromeStops;
		const manager = this.#scene.scene.manager;
		const key = this.#scene.sys.settings.key;
		const top = manager.getScenes(true).filter((one) => !CHROME_SCENES.has(one.scene.key) && one.scene.key !== SCENES.music).at(-1);
		const found = chromeStopsOf({
			isTop: top === this.#scene,
			excluded: key === SCENES.reportIssue || key === SCENES.musicButton || key === SCENES.reportButton,
			music: shownMusicButton(),
			report: shownReportButton(),
			...this.#topRow ? {
				language: shownLanguageButton(),
				theme: shownThemeButton()
			} : {},
			own: this.#ownOrder.flatMap((own) => this.#rectOfOwn(own) ?? [])
		});
		const floating = floatingThemeStopOf({
			isTop: top === this.#scene,
			excluded: key === SCENES.reportIssue || key === SCENES.musicButton || key === SCENES.reportButton,
			music: shownMusicButton(),
			report: null,
			theme: shownThemeButton(),
			own: this.#ownOrder.flatMap((own) => this.#rectOfOwn(own) ?? [])
		});
		this.#floatingTheme = floating ? {
			rect: floating,
			activate: () => manager.getScene(SCENES.themeButton)?.toggle()
		} : null;
		const out = /* @__PURE__ */ new Map();
		if (found.theme) out.set(CHROME_THEME_STOP, {
			rect: found.theme,
			activate: () => manager.getScene(SCENES.themeButton)?.toggle()
		});
		if (found.language) out.set(CHROME_LANGUAGE_STOP, {
			rect: found.language,
			activate: () => manager.getScene(SCENES.languageButton)?.toggle(true)
		});
		if (found.music) out.set(CHROME_MUSIC_STOP, {
			rect: found.music,
			activate: () => manager.getScene(SCENES.musicButton)?.togglePlayer()
		});
		if (found.report) out.set(CHROME_REPORT_STOP, {
			rect: found.report,
			activate: () => {
				if (!this.#scene.scene.isActive(SCENES.reportIssue)) this.#scene.scene.launch(SCENES.reportIssue);
			}
		});
		this.#chromeFrame = frame;
		this.#chromeStops = out;
		return out;
	}
	get #order() {
		return [...this.#ownOrder, ...this.#chrome().keys()];
	}
	/** Presses the screen's primary stop (the Start gate, Continue) as Start does; false when it has none right now. */
	pressPrimary() {
		const key = activationTarget(null, this.#primary?.() ?? null, true);
		const stop = key === null ? void 0 : this.#stopOf(key);
		stop?.activate();
		return stop !== void 0;
	}
	/** Presses the stop `key` as a tap on it would (a screen's second answer, on X); false when it is not on screen. */
	pressStop(key) {
		const stop = this.#ownStops.get(key);
		stop?.activate();
		return stop !== void 0;
	}
	/** On the route, or the floating dark mode button while it is drawn (off the route, reached by Up, #735). */
	#reachable(key) {
		if (this.#order.includes(key)) return true;
		return key === "chrome:theme" && this.#floatingTheme !== null;
	}
	#stopOf(key) {
		const stop = this.#ownStops.get(key) ?? this.#chrome().get(key);
		if (stop || key !== "chrome:theme") return stop;
		return this.#floatingTheme ?? void 0;
	}
	#rectOfOwn(key) {
		const rect = this.#ownStops.get(key)?.rect;
		if (!rect) return null;
		return typeof rect === "function" ? rect() : rect;
	}
	#tab(onTab, direction) {
		this.#ringHidden = false;
		onTab(direction);
		this.#drawRing();
	}
	#onIntent(intent, source) {
		if (this.#ringHidden) {
			const reveals = intent === "up" || intent === "down" || intent === "left" || intent === "right" || intent === "next" || intent === "previous" || intent === "inspect";
			this.#ringHidden = false;
			this.#drawRing();
			if (this.#focus !== null && (intent === "activate" || reveals)) return;
		}
		switch (intent) {
			case "next":
			case "previous":
				this.#moveTo(stepKey(this.#order, this.#focus, intent === "next" ? 1 : -1));
				break;
			case "up":
			case "down":
			case "left":
			case "right": {
				const adjust = this.#focus !== null && (intent === "left" || intent === "right") ? this.#stopOf(this.#focus)?.adjust : void 0;
				if (adjust) {
					adjust(intent === "left" ? -1 : 1);
					break;
				}
				if (this.#focus !== null && this.#stopOf(this.#focus)?.steer?.(intent)) {
					this.#drawRing();
					break;
				}
				const fromChrome = this.#focus !== null && CHROME_STOPS.has(this.#focus);
				this.#chrome();
				const floating = this.#floatingTheme !== null && !this.#order.includes("chrome:theme");
				const route = floating && this.#focus === "chrome:theme" ? [...this.#order, CHROME_THEME_STOP] : this.#order;
				const next = spatialStep(intent === "down" && this.#focus?.startsWith("chrome:") && this.#notBelowChrome.size > 0 ? route.filter((key) => !this.#notBelowChrome.has(key)) : route, (key) => this.#rectOf(key), this.#focus, intent, this.#reachAcross() || fromChrome);
				if (intent === "up" && floating && this.#focus !== null && this.#focus !== "chrome:theme" && next === this.#focus) {
					this.#themeFrom = this.#focus;
					this.#moveTo(CHROME_THEME_STOP);
					break;
				}
				if (intent === "up" && this.#barAboveChrome !== void 0 && next === this.#barAboveChrome) {
					const above = this.#chromeAbove();
					if (above !== null) {
						this.#moveTo(above);
						break;
					}
				}
				const back = this.#themeFrom;
				if (intent === "down" && this.#focus === "chrome:theme" && back !== null && this.#order.includes(back)) {
					this.#themeFrom = null;
					this.#moveTo(back);
					break;
				}
				this.#moveTo(next);
				break;
			}
			case "activate":
				{
					const key = activationTarget(this.#focus, this.#primary?.() ?? null, true);
					if (key !== null) this.#stopOf(key)?.activate();
				}
				break;
			case "inspect":
				if (this.#onInspect?.(source)) break;
				if (this.#focus) this.#stopOf(this.#focus)?.inspect?.();
				break;
			case "pageNext":
			case "pagePrevious":
				if (this.#onTab && source !== "key") this.#onTab(intent === "pageNext" ? 1 : -1);
				else this.#onPage?.(intent === "pageNext" ? 1 : -1);
				this.#drawRing();
				break;
			case "home":
			case "end":
				this.#onHomeEnd?.(intent);
				this.#drawRing();
				break;
			case "pause":
				if (this.#onPause) this.#onPause();
				else {
					const key = activationTarget(null, this.#primary?.() ?? null, true);
					if (key !== null) this.#stopOf(key)?.activate();
				}
				break;
			case "toggleGuide":
				this.#onToggle?.();
				break;
			case "view":
				(this.#onLog ?? this.#onView)?.();
				break;
			case "expand":
				this.#onExpand?.();
				break;
			case "cancel": if (this.#onCancel) this.#onCancel();
			else this.#moveTo(null);
		}
	}
	/** The top row's button nearest (across) the focused stop and wholly above it, or null. */
	#chromeAbove() {
		const from = this.#focus === null ? null : this.#rectOf(this.#focus);
		if (!from || this.#focus === null || this.#focus.startsWith("chrome:")) return null;
		const centre = from.x + from.width / 2;
		let best = null;
		for (const key of this.#order) {
			if (!key.startsWith("chrome:")) continue;
			const rect = this.#rectOf(key);
			if (!rect || rect.y + rect.height > from.y) continue;
			const distance = Math.abs(rect.x + rect.width / 2 - centre);
			if (!best || distance < best.distance) best = {
				key,
				distance
			};
		}
		return best?.key ?? null;
	}
	#moveTo(key) {
		this.#focus = key;
		if (this.#focus) {
			const stop = this.#stopOf(this.#focus);
			stop?.ensureVisible?.();
			stop?.focusDom?.();
		}
		this.#drawRing();
		this.#onFocusChange?.(this.#focus);
	}
	#rectOf(key) {
		const rect = this.#stopOf(key)?.rect;
		if (!rect) return null;
		return typeof rect === "function" ? rect() : rect;
	}
	#drawRing() {
		this.#ring?.destroy();
		this.#ring = null;
		this.#ringRect = null;
		if (this.#focus !== null && !this.#reachable(this.#focus)) {
			this.#focus = null;
			this.#onFocusChange?.(null);
		}
		const stop = this.#focus === null ? void 0 : this.#stopOf(this.#focus);
		if (!stop || this.#ringHidden || inputDevice().mode === "touch") return;
		const rect = typeof stop.rect === "function" ? stop.rect() : stop.rect;
		this.#ringRect = rect;
		this.#ring = this.#makeRing(this.#scene, this.#ringColor);
		if (inView(rect, stop.view)) this.#ring.show(rect, "static", true, stop.element ?? null);
		else this.#ring.hide();
	}
};
export { FocusRoute as a, shownThemeButton as c, setMusicSlot as d, setShownLanguageButton as f, CHROME_THEME_STOP as i, themeSlots as l, shownMusicButton as m, CHROME_MUSIC_STOP as n, setShownThemeButton as o, setShownMusicButton as p, CHROME_REPORT_STOP as r, setThemeSlot as s, CHROME_LANGUAGE_STOP as t, musicSlots as u };
