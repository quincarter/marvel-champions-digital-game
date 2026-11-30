const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/dist-BlgxlieR.js","assets/dist-Bun68IPf.js"])))=>i.map(i=>d[i]);
import { a as shortcutsFor, s as INITIAL_INPUT_MODE, u as nextInputMode } from "./input-shortcuts-BDd0Axu9.js";
import { n as SCENES, t as CHROME_SCENES } from "./keys-cAzz-xfx.js";
import { n as detectPlatform } from "./platform-gHsC5gzk.js";
import { t as __vitePreload } from "./preload-helper-BhofnfyO.js";
// src/view/pad-filters.ts
var PadModeTracker = class {
	#active = false;
	/**
	* Feeds one input event; returns whether pad mode holds after it. A controller input starts it; a key press or a
	* touch ends it; the mouse (a trackpad, or coming to rest) changes nothing.
	*/
	note(kind) {
		if (kind === "pad") this.#active = true;
		else if (kind === "key" || kind === "touch") this.#active = false;
		return this.#active;
	}
	reset() {
		this.#active = false;
	}
	get active() {
		return this.#active;
	}
};
/** Pad mode given what the tracker saw and the "Show hints for" setting. */
function padModeFor(tracked, source) {
	return source === "pad" ? true : source === "keyboard" ? false : tracked;
}
// src/view/keyboard-intent.ts
var MOVES = {
	moveUp: "up",
	moveDown: "down",
	moveLeft: "left",
	moveRight: "right"
};
/** Keys that are not hand-aware: Tab walks the route, the page keys page. */
var FIXED = {
	PageDown: "pageNext",
	PageUp: "pagePrevious",
	Home: "home",
	End: "end"
};
/** The intent a key sends on every screen, or null. */
function navIntentOf(event, hand) {
	if (event.altKey === true) return null;
	const mod = event.ctrlKey || event.metaKey === true;
	if (event.code === "Tab") return mod ? null : event.shiftKey ? "previous" : "next";
	if (!mod && !event.shiftKey) {
		const fixed = FIXED[event.code];
		if (fixed) return fixed;
	}
	const ids = shortcutsFor(event, hand);
	for (const id of ids) {
		const move = MOVES[id];
		if (move) return move;
	}
	if (event.repeat === true) return null;
	if (ids.includes("activate")) return "activate";
	if (ids.includes("cancel")) return "cancel";
	if (ids.includes("inspect")) return "inspect";
	if (ids.includes("guide")) return "toggleGuide";
	return null;
}
var BOARD_IDS = {
	zoneUp: {
		kind: "zone",
		step: -1
	},
	zoneDown: {
		kind: "zone",
		step: 1
	},
	attack: {
		kind: "basic",
		action: "attack"
	},
	thwart: {
		kind: "basic",
		action: "thwart"
	},
	recover: {
		kind: "basic",
		action: "recover"
	},
	changeForm: {
		kind: "basic",
		action: "changeForm"
	},
	endTurn: { kind: "endTurn" },
	undo: { kind: "undo" },
	confirm: { kind: "confirm" },
	log: { kind: "log" },
	recap: { kind: "recap" },
	teamUp: { kind: "teamUp" },
	evidence: { kind: "evidence" },
	discard: { kind: "discard" },
	deckLeft: { kind: "deckLeft" },
	ability1: {
		kind: "ability",
		slot: 0
	},
	ability2: {
		kind: "ability",
		slot: 1
	},
	ability3: {
		kind: "ability",
		slot: 2
	},
	ability4: {
		kind: "ability",
		slot: 3
	},
	viewSeat1: {
		kind: "seatView",
		seat: 0
	},
	viewSeat2: {
		kind: "seatView",
		seat: 1
	},
	viewSeat3: {
		kind: "seatView",
		seat: 2
	},
	viewSeat4: {
		kind: "seatView",
		seat: 3
	},
	actSeat1: {
		kind: "seatAct",
		seat: 0
	},
	actSeat2: {
		kind: "seatAct",
		seat: 1
	},
	actSeat3: {
		kind: "seatAct",
		seat: 2
	},
	actSeat4: {
		kind: "seatAct",
		seat: 3
	}
};
/**
* What a key does on the Board beyond navigation, or null. A held key repeats and only the zone jumps are meant to
* (a held Shift+Enter would end the next turn too, a held Ctrl+Z undo the whole turn), so a repeat is null for the rest.
*/
function boardKeyActionOf(event, hand) {
	if (event.altKey === true) return null;
	for (const id of shortcutsFor(event, hand)) {
		const action = BOARD_IDS[id];
		if (!action) continue;
		if (event.repeat === true && action.kind !== "zone") return null;
		return action;
	}
	return null;
}
/**
* Which answer (0 to 2) a key gives a small choice bar ("Which one?", "Thwart with?", "Where does it go?"): the digits
* 1 to 3, and under the right hand also its own ability digits 7 to 9, so the bar answers from either hand.
*/
function choiceSlotOf(event, hand) {
	if (event.altKey === true || event.repeat === true) return null;
	const ids = shortcutsFor(event, hand);
	for (const [index, id] of [
		"ability1",
		"ability2",
		"ability3"
	].entries()) if (ids.includes(id)) return index;
	if (!event.shiftKey && !event.ctrlKey && event.metaKey !== true) {
		if (event.code === "Digit1") return 0;
		if (event.code === "Digit2") return 1;
		if (event.code === "Digit3") return 2;
	}
	return null;
}
/** The decision popup's two keys (View and R3's): Peek at table and Expand / Collapse. */
function peekExpandOf(event, hand) {
	if (event.altKey === true) return null;
	const ids = shortcutsFor(event, hand);
	if (ids.includes("peek")) return "peek";
	if (ids.includes("expand")) return "expand";
	return null;
}
/** True for an element that takes typed text, so a letter in it is a letter and never a shortcut. */
function isTextEntry(element) {
	if (!element) return false;
	const tag = element.tagName?.toUpperCase();
	return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || element.isContentEditable === true;
}
/** True while a DOM text field (`McTextInput`'s input) has focus, or is where the key event came from. */
function typingInTextField(event) {
	if (event?.target && isTextEntry(event.target)) return true;
	const doc = globalThis.document;
	return isTextEntry(doc?.activeElement);
}
// src/platform/back-gesture.ts
/**
* The platform's own Back: Android's back gesture and back button, a browser's Back (its button, Alt+Left, a phone
* browser's edge swipe) and a mouse's back button (#480). Each one is Escape: it steps back a screen, closes the sheet
* or popup on top, and in a game opens Pause, exactly as Escape and the pad's B already do on every screen, so no
* screen needs to know about it.
*
* On the first screen (Title with nothing open over it) Back leaves instead, as it does at any app's first screen:
* the Android app goes to the background, and a browser tab goes back to the page before the game.
*
* Android: the app's `BackGesture` plugin (`android/.../BackGesturePlugin.java`) takes the gesture from the OS and
* sends a `back` event. Browser and desktop app: the game keeps one history entry of its own on top of the page's, so
* Back lands on the page itself (`popstate`) instead of leaving it, and the entry goes back on at once. iOS has no
* system back gesture inside the app, so nothing listens there.
*
* A limit in Chrome: its own Back skips a history entry the page added before the player last tapped or pressed a key
* (its history-manipulation intervention). A tap or key takes that mark off, so in play, where every move is a tap, the
* entry holds; a Back before the first tap, or two in a row with nothing between, can leave the page. The Android app
* does not go through history and has no such limit.
*/
/** Running scenes that are no screen over Title: the loader and the music, under every screen, and Title itself. */
var UNDERNEATH = /* @__PURE__ */ new Set([
	SCENES.boot,
	SCENES.music,
	SCENES.title
]);
/**
* `activeScenes` are the running scenes' keys. Back leaves when no screen but Title is up: the top bar's buttons and
* toasts are chrome, not a screen, and the achievement popup's opened list is one while `listHeld` (Escape closes it).
*/
function backActionFor(activeScenes, listHeld) {
	if (listHeld) return "escape";
	return activeScenes.every((key) => CHROME_SCENES.has(key) || UNDERNEATH.has(key)) ? "leave" : "escape";
}
/** True for a Back that is a new press, false for the echo of the one just taken. */
function createBackGate(windowMs = 250) {
	let last = Number.NEGATIVE_INFINITY;
	return (now) => {
		if (now - last < windowMs) return false;
		last = now;
		return true;
	};
}
/** Marks the Escape a Back sends, so it is not taken for the keyboard coming into use (`platform/input-device.ts`). */
var FROM_BACK = Symbol.for("mc.platformBack");
/** True for the Escape that `pressEscape` sent for a Back, not one from a keyboard. */
function isPlatformBack(event) {
	return FROM_BACK in event;
}
/**
* Sends Escape (down, then up) to the page, where every screen's keyboard binding hears it as the player's own key. A
* text field in focus is let go first: there Escape is a typed key, never Back.
*/
function pressEscape(target = window, doc = document) {
	const active = doc.activeElement;
	if (isTextEntry(active)) active?.blur?.();
	for (const type of ["keydown", "keyup"]) {
		const event = new KeyboardEvent(type, {
			key: "Escape",
			code: "Escape",
			bubbles: true,
			cancelable: true
		});
		Object.defineProperty(event, "keyCode", { get: () => 27 });
		Object.defineProperty(event, "which", { get: () => 27 });
		Object.defineProperty(event, FROM_BACK, { value: true });
		target.dispatchEvent(event);
	}
}
/** Marks the game's own history entry. */
var TRAP = "mcBack";
function isTrap(state) {
	return typeof state === "object" && state !== null && state[TRAP] === true;
}
/**
* The browser's Back as a callback: one history entry of the game's own sits on top, so Back pops it (`popstate`) and
* the page stays. `back` answers what this Back did; on "leave" the entry stays off and the history steps back once
* more, out of the game. A tap or a key puts the entry back if a leave found nothing to leave to. Returns the way to stop.
*/
function trapHistoryBack(back, win = window) {
	let trapped = false;
	const arm = () => {
		if (trapped) return;
		trapped = true;
		if (!isTrap(win.history.state)) win.history.pushState({ [TRAP]: true }, "");
	};
	const onPop = () => {
		if (isTrap(win.history.state)) {
			trapped = true;
			return;
		}
		trapped = false;
		if (back() === "leave") {
			win.history.back();
			return;
		}
		arm();
	};
	win.addEventListener("popstate", onPop);
	win.addEventListener("pointerdown", arm, {
		capture: true,
		passive: true
	});
	win.addEventListener("keydown", arm, {
		capture: true,
		passive: true
	});
	arm();
	return () => {
		win.removeEventListener("popstate", onPop);
		win.removeEventListener("pointerdown", arm, { capture: true });
		win.removeEventListener("keydown", arm, { capture: true });
	};
}
/** Where Back comes from on this platform: the Android plugin, or the browser's history. */
function backSourceFor(platform, userAgent) {
	if (platform === "capacitor") return /android/i.test(userAgent) ? "android" : null;
	return "history";
}
/** Whether this app build has the `BackGesture` plugin: an older APK has none, and Back then closes the app as it did. */
function hasBackGesturePlugin(global = globalThis) {
	const headers = global.Capacitor?.PluginHeaders;
	return Array.isArray(headers) && headers.some((header) => header?.name === "BackGesture");
}
/** Starts listening for the platform's Back: once, at launch. */
function installBackGesture(game, platform = detectPlatform(), userAgent = globalThis.navigator?.userAgent ?? "") {
	const source = backSourceFor(platform, userAgent);
	if (source === null) return;
	const gate = createBackGate();
	const action = () => backActionFor(game.scene.getScenes(true).map((scene) => scene.sys.settings.key), game.scene.getScene(SCENES.achievementToast)?.listHeld === true);
	/** Escape for the screen on top; at the first screen, what `leave` says. A repeat of the same Back does nothing. */
	const take = (leave) => {
		if (!gate(globalThis.performance?.now() ?? Date.now())) return "escape";
		const next = action();
		if (next === "leave") leave();
		else pressEscape();
		return next;
	};
	if (source === "history") {
		trapHistoryBack(() => take(() => {}));
		window.addEventListener("mouseup", (event) => {
			if (event.button !== 3) return;
			event.preventDefault();
			globalThis.history.back();
		});
		return;
	}
	if (!hasBackGesturePlugin()) return;
	__vitePreload(async () => {
		const { registerPlugin } = await import("./dist-BlgxlieR.js");
		return { registerPlugin };
	}, __vite__mapDeps([0,1])).then(({ registerPlugin }) => ({ plugin: registerPlugin("BackGesture") })).then(({ plugin }) => plugin.addListener("back", () => take(() => void plugin.minimize().catch(() => {})))).catch(() => {});
}
// src/platform/input-device.ts
/**
* The app-wide "which input is in use" store behind the key and button glyphs (`view/input-mode.ts` holds the rules).
*
* The keyboard, mouse and touch are read from window events here; the controller is reported by the gamepad binding
* (`scenes/board/input.ts#bindGamepad`), which already sees every button and stick, through `notePadInput`.
*/
var state = INITIAL_INPUT_MODE;
var padTracker = new PadModeTracker();
var listeners = /* @__PURE__ */ new Set();
var restTimer = null;
var installed = false;
var lastMouse = null;
var notifyQueued = false;
function dispatch(event) {
	const next = nextInputMode(state, event);
	if (next === state) return;
	const changed = next.mode !== state.mode || next.pad !== state.pad || next.mouseMoving !== state.mouseMoving;
	state = next;
	padTracker.note(event.kind);
	if (changed) queueNotify();
}
/**
* Listeners hear about a change after the event that caused it has been handled, never from inside it. The window's
* capture listeners run before Phaser sees the same press, and a listener that redraws there (a glyph swap on the
* first touch after the mouse) destroyed the very zones the press was about to land on. Changes in one turn coalesce.
*/
function queueNotify() {
	if (notifyQueued) return;
	notifyQueued = true;
	setTimeout(() => {
		notifyQueued = false;
		for (const listener of [...listeners]) listener(state);
	}, 0);
}
function inputDevice() {
	return state;
}
/** Whether the last real input was the controller's (a mouse move does not end it; a key or a touch does). */
function padInputTracked() {
	return padTracker.active;
}
/** Called on every change of mode, pad or mouse movement. Returns the unsubscribe. */
function onInputDeviceChange(listener) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}
/** Any controller input: a button, the D-pad, or a stick moved past its deadzone. */
function notePadInput(pad) {
	dispatch({
		kind: "pad",
		pad
	});
}
/** A key an on-screen keyboard sent (an IME composition or a key it cannot name), not a keyboard coming into use. */
function isSoftKey(event) {
	return event.key === "Unidentified" || event.keyCode === 229;
}
/** Binds the window's keyboard and pointer events. Called once from `main.ts`; a second call is a no-op. */
function installInputDeviceTracking(target = window) {
	if (installed) return;
	installed = true;
	target.addEventListener("keydown", (event) => !isPlatformBack(event) && !isSoftKey(event) && dispatch({ kind: "key" }), { capture: true });
	target.addEventListener("pointermove", (event) => {
		if (event.pointerType !== "mouse") return;
		if (!(lastMouse === null || Math.hypot(event.clientX - lastMouse.x, event.clientY - lastMouse.y) >= 3)) return;
		lastMouse = {
			x: event.clientX,
			y: event.clientY
		};
		dispatch({ kind: "mouseMove" });
		if (restTimer !== null) clearTimeout(restTimer);
		restTimer = setTimeout(() => {
			restTimer = null;
			dispatch({ kind: "mouseRest" });
		}, 600);
	}, {
		capture: true,
		passive: true
	});
	target.addEventListener("pointerdown", (event) => {
		if (event.pointerType === "touch" || event.pointerType === "pen") dispatch({ kind: "touch" });
	}, {
		capture: true,
		passive: true
	});
}
/** True when a gamepad is connected right now, or one has been used this session. */
function padAvailable(nav = globalThis.navigator) {
	if (state.pad !== null) return true;
	try {
		return (nav?.getGamepads?.() ?? []).some((pad) => pad?.connected === true);
	} catch {
		return false;
	}
}
export { padAvailable as a, boardKeyActionOf as c, navIntentOf as d, peekExpandOf as f, onInputDeviceChange as i, choiceSlotOf as l, padModeFor as m, installInputDeviceTracking as n, padInputTracked as o, typingInTextField as p, notePadInput as r, installBackGesture as s, inputDevice as t, isTextEntry as u };
