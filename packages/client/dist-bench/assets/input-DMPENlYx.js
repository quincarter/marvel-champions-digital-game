import { d as navIntentOf, p as typingInTextField, r as notePadInput } from "./input-device-Dd1CTaHi.js";
import { c as GAMEPAD_AXIS, f as gamepadIntentFor, l as GAMEPAD_BUTTON, n as LAYER_TRIGGER_INDEX, s as pickBumperOf } from "./pad-layer-bindings-CBUsQovO.js";
import { n as padLayoutUsableHere, r as rightStickReadable } from "./pad-mapping-dbUknEPe.js";
import { c as resolvePadFamily, l as usesNintendoSwap, o as padIdentityOf, s as physicalIndexOf } from "./pad-family-D_HkGtTP.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { n as SCENES, t as CHROME_SCENES } from "./keys-cAzz-xfx.js";
import { _ as signal, a as accent, b as surface, y as status } from "./tokens-73oS1jOt.js";
import { i as onColorSchemeChange, t as colorScheme } from "./color-scheme-CdFQ4fsx.js";
import "./aspect-stamp-CfxuPBrd.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { i as sceneLoader } from "./scene-loader-THBwn5d4.js";
/**
* Whether the point is inside `rect`. A box with no size (a host drawn as `display: contents`, or no layout at all) can't
* be hit-tested, so it doesn't refuse the release: the other checks still decide.
*/
function contains(rect, x, y) {
	if (rect.width === 0 && rect.height === 0) return true;
	return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}
/** The clipping ancestors (scroll viewports) among a press's path: a point outside one is not on the control. */
function clippingAncestors(path, element) {
	return path.filter((node) => {
		if (node === element) return false;
		const { overflowX, overflowY } = getComputedStyle(node);
		return [overflowX, overflowY].some((value) => value !== "visible" && value !== "");
	});
}
/**
* Whether the point is on `element` and inside every clipping ancestor, by their boxes now. Touch pointers are
* captured at the press, so a release (or a timer) can see a finger that has left the element with no pointerleave:
* this checks where it actually is.
*/
function pointOnControl(element, clips, x, y) {
	return [element, ...clips].every((node) => contains(node.getBoundingClientRect(), x, y));
}
/** Armed-press cancels of every element with an `onTap` listener. */
var tapCancels = /* @__PURE__ */ new Map();
/** The elements up the composed tree (through shadow roots) from `node`, itself included. */
function composedAncestors(node) {
	const chain = [];
	let at = node;
	while (at) {
		chain.push(at);
		const root = at.getRootNode();
		at = at.parentNode ?? (root instanceof ShadowRoot ? root.host : null);
	}
	return chain;
}
/**
* Disarms every press (a tap waiting for its release, a hold being timed) on an element inside `host`, shadow roots
* included: the panel lost input to a modal above it, so a finger already down on it must not press anything when it lifts.
*/
function cancelPressesWithin(host) {
	for (const [element, cancel] of [...tapCancels, ...holdCancels]) if (composedAncestors(element).includes(host)) cancel();
}
/** Calls `handler` on each tap on `element`; returns the function that stops listening. */
function onTap(element, handler, options = {}) {
	let press = null;
	const onScroll = () => {
		if (press) press.scrolled = true;
	};
	const end = () => {
		press = null;
		window.removeEventListener("scroll", onScroll, true);
	};
	const down = (event) => {
		if (event.button !== 0 || options.enabled?.() === false) return;
		const offsets = event.composedPath().filter((node) => node instanceof Element).map((node) => [
			node,
			node.scrollTop,
			node.scrollLeft
		]);
		const clips = clippingAncestors(offsets.map(([node]) => node), element);
		press = {
			id: event.pointerId,
			x: event.clientX,
			y: event.clientY,
			scrolled: false,
			offsets,
			clips
		};
		window.addEventListener("scroll", onScroll, true);
	};
	const up = (event) => {
		const held = press;
		end();
		if (!held || held.id !== event.pointerId || held.scrolled) return;
		if (options.enabled?.() === false) return;
		if (held.offsets.some(([node, top, left]) => node.scrollTop !== top || node.scrollLeft !== left)) return;
		if (Math.hypot(event.clientX - held.x, event.clientY - held.y) > 10) return;
		if (!pointOnControl(element, held.clips, event.clientX, event.clientY)) return;
		handler(event);
	};
	const move = (event) => {
		if (press && press.id === event.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 10) end();
	};
	tapCancels.set(element, end);
	element.addEventListener("pointerdown", down);
	element.addEventListener("pointerup", up);
	element.addEventListener("pointermove", move);
	element.addEventListener("pointercancel", end);
	element.addEventListener("pointerleave", end);
	element.addEventListener("lostpointercapture", end);
	return () => {
		end();
		tapCancels.delete(element);
		element.removeEventListener("pointerdown", down);
		element.removeEventListener("pointerup", up);
		element.removeEventListener("pointermove", move);
		element.removeEventListener("pointercancel", end);
		element.removeEventListener("pointerleave", end);
		element.removeEventListener("lostpointercapture", end);
	};
}
/**
* Calls `handler` for a press-and-hold (the mouse or a finger kept down on `element` for `HOLD_MS`, and within
* `HOLD_SLOP_PX` of where it began when the timer fires, as the client's `view/hold-gesture.ts` decides: a rolling
* fingertip still holds) and for a right-click: the gesture a card shares for "look at this" (Inspect). The release
* that ends a hold that fired never also taps, however long the press lasted after it fired. Returns the function that
* stops listening. A `handler` that returns false delivered nothing (it was disabled by then): the release is then left
* to whoever it belongs to, and is consumed only after an Inspect actually went out.
*/
var holdCancels = /* @__PURE__ */ new Map();
function onHold(element, handler, gate = {}) {
	let press = null;
	/** The pointer whose hold fired and whose release is still to come; cleared by that release or the next press. */
	let fired = null;
	const end = () => {
		if (press) clearTimeout(press.timer);
		press = null;
	};
	const down = (event) => {
		if (event.button !== 0) return;
		end();
		fired = null;
		if (gate.arm && !gate.arm(event)) return;
		const held = {
			id: event.pointerId,
			x: event.clientX,
			y: event.clientY
		};
		const offsets = event.composedPath().filter((node) => node instanceof Element).map((node) => [
			node,
			node.scrollTop,
			node.scrollLeft
		]);
		const clips = clippingAncestors(offsets.map(([node]) => node), element);
		const timer = setTimeout(() => {
			const now = press;
			if (now?.id !== held.id) return;
			press = null;
			if (Math.hypot(now.lastX - now.x, now.lastY - now.y) > 12) return;
			if (now.offsets.some(([node, top, left]) => node.scrollTop !== top || node.scrollLeft !== left)) return;
			if (!pointOnControl(element, now.clips, now.lastX, now.lastY)) return;
			if (handler(event) !== false) fired = held.id;
		}, 420);
		press = {
			...held,
			lastX: held.x,
			lastY: held.y,
			timer,
			offsets,
			clips
		};
	};
	const move = (event) => {
		if (press?.id !== event.pointerId) return;
		press.lastX = event.clientX;
		press.lastY = event.clientY;
	};
	const leave = (event) => {
		if (press?.id === event.pointerId) end();
	};
	const up = (event) => {
		end();
		if (fired === event.pointerId && event.button === 0) {
			fired = null;
			event.stopImmediatePropagation();
		}
	};
	const menu = (event) => {
		if (gate.menu && !gate.menu(event)) return;
		event.preventDefault();
		if (fired !== null) return;
		handler(event);
	};
	holdCancels.set(element, () => {
		end();
		fired = null;
	});
	element.addEventListener("pointerdown", down);
	element.addEventListener("pointermove", move);
	element.addEventListener("pointerup", up, { capture: true });
	element.addEventListener("pointercancel", end);
	element.addEventListener("lostpointercapture", leave);
	element.addEventListener("pointerleave", leave);
	element.addEventListener("contextmenu", menu);
	return () => {
		end();
		holdCancels.delete(element);
		element.removeEventListener("pointerdown", down);
		element.removeEventListener("pointermove", move);
		element.removeEventListener("pointerup", up, { capture: true });
		element.removeEventListener("pointercancel", end);
		element.removeEventListener("lostpointercapture", leave);
		element.removeEventListener("pointerleave", leave);
		element.removeEventListener("contextmenu", menu);
	};
}
// src/view/event-once.ts
/**
* Phaser's keyboard plugin re-runs its whole per-frame queue on every DOM key event (`MANAGER_PROCESS` is emitted by
* each keydown and keyup), and only drops a repeat when it is the same key, timestamp and type as the last one it
* delivered. A chord that lands inside one frame (Shift+Tab: Shift down, Tab down, Tab up, Shift up) therefore reaches
* a scene's `keydown` listener three times over, and a single Shift+Tab moved focus three stops back.
*
* `once()` answers true the first time it sees a given event object and false for every redelivery of that same object.
*/
function eventOnce() {
	const seen = /* @__PURE__ */ new WeakSet();
	return (event) => {
		if (seen.has(event)) return false;
		seen.add(event);
		return true;
	};
}
// src/view/pad-layer-hold.ts
/**
* Which hold layer a pad is in, from its two trigger values (`docs/controller-support.md` decision 9).
*
* A trigger engages past `TRIGGER_ENGAGE` and lets go below `TRIGGER_RELEASE`, so a trigger resting near the threshold
* does not flicker the layer. The first trigger pulled owns the layer until it is released: pulling the other one
* meanwhile changes nothing (if both arrive in the same frame, LT). Pure: `scenes/board/input.ts` feeds it each pad's
* trigger values.
*/
var TRIGGER_ENGAGE = .5;
var TRIGGER_RELEASE = .35;
var NO_TRIGGERS = {
	lt: false,
	rt: false,
	owner: null
};
var step = (held, value) => held ? value > TRIGGER_RELEASE : value >= TRIGGER_ENGAGE;
/**
* A trigger's pull, 0 to 1, from the browser's button: its analog `value`, or a full pull when it says `pressed` with
* no value (a pad whose trigger is a plain button, or a bridge message that carries the press but not the pull). The
* Controls screen's input test reads `pressed`, so a trigger that shows there must engage a layer here too.
*/
function triggerPull(button) {
	const value = button?.value ?? 0;
	return button?.pressed === true && value === 0 ? 1 : value;
}
/** The triggers held after reading `ltValue` and `rtValue`, given what was held before. */
function triggerHoldAfter(previous, ltValue, rtValue) {
	const lt = step(previous.lt, ltValue);
	const rt = step(previous.rt, rtValue);
	const owner = (previous.owner !== null && (previous.owner === "lt" ? lt : rt) ? previous.owner : null) ?? (lt ? "lt" : rt ? "rt" : null);
	return lt === previous.lt && rt === previous.rt && owner === previous.owner ? previous : {
		lt,
		rt,
		owner
	};
}
/**
* The layer across every pad: `current` while some pad still holds it (the first pulled wins until released, whichever
* pad it was), else the first pad's owned layer.
*/
function layerOfHolds(holds, current = null) {
	let first = null;
	for (const hold of holds) {
		if (current !== null && hold.owner === current) return current;
		first ??= hold.owner;
	}
	return first;
}
/** The standard-layout indices a layer's presses are read from (faces 0-3, LB 4, RB 5). */
function isLayerButton(meaningIndex) {
	return meaningIndex >= 0 && meaningIndex <= 5;
}
var TRIGGER_BUTTONS = LAYER_TRIGGER_INDEX;
/** The next ability page for a bumper press: wraps both ways, one page when there is nothing to page. */
function nextAbilityPage(page, count, step) {
	if (count <= 1) return 0;
	return ((Math.min(page, count - 1) + step) % count + count) % count;
}
function createHoldTap(holdMs = 400) {
	let downAt = null;
	let fired = false;
	return {
		press(now) {
			downAt = now;
			fired = false;
		},
		poll(now) {
			if (downAt === null || fired || now - downAt < holdMs) return null;
			fired = true;
			return "hold";
		},
		release(now) {
			const tap = downAt !== null && !fired && now - downAt < holdMs;
			downAt = null;
			fired = false;
			return tap ? "tap" : null;
		},
		cancel() {
			downAt = null;
			fired = false;
		}
	};
}
// src/view/pick-bumper.ts
function createBumperHold(tapMs = 400) {
	let hold = null;
	return {
		held: () => hold?.bumper ?? null,
		press(pad, meaning, bumper, now) {
			if (hold) return "swallowed";
			hold = {
				pad,
				meaning,
				bumper,
				at: now,
				used: false
			};
			return "held";
		},
		face() {
			if (!hold) return null;
			hold.used = true;
			return hold.bumper;
		},
		markUsed() {
			if (hold) hold.used = true;
		},
		release(pad, meaning, now, pickOpen) {
			if (!hold || hold.pad !== pad || hold.meaning !== meaning) return {
				released: false,
				tap: false
			};
			const done = hold;
			hold = null;
			return {
				released: true,
				tap: !done.used && (pickOpen || now - done.at < tapMs)
			};
		},
		cancel() {
			const was = hold !== null;
			hold = null;
			return was;
		}
	};
}
function createInspectHold(holdMs = 300) {
	const timing = createHoldTap(holdMs);
	let holder = null;
	let zooming = false;
	return {
		press(source, now) {
			if (holder !== null) return false;
			holder = source;
			zooming = false;
			timing.press(now);
			return true;
		},
		poll(now) {
			if (holder === null || zooming) return null;
			if (timing.poll(now) !== "hold") return null;
			zooming = true;
			return "zoom";
		},
		release(source, now) {
			if (holder !== source) return null;
			holder = null;
			const wasZooming = zooming;
			zooming = false;
			if (timing.release(now) === "tap") return "inspect";
			return wasZooming ? "close" : null;
		},
		cancel() {
			const wasZooming = zooming;
			holder = null;
			zooming = false;
			timing.cancel();
			return wasZooming ? "close" : null;
		},
		get zooming() {
			return zooming;
		}
	};
}
/**
* Where the pinned popover's top-left goes: beside the focused card (its right, or its left when the enlarged card
* would run off the area), centred on it vertically, clamped inside the area.
*/
function zoomPlacement(card, size, area, gap = 22, margin = 8) {
	const left = area.x + margin;
	const right = area.x + area.width - margin;
	const top = area.y + margin;
	const bottom = area.y + area.height - margin;
	const beside = card.x + card.width + gap;
	let x = beside + size.width <= right ? beside : card.x - gap - size.width;
	let y = card.y + card.height / 2 - size.height / 2;
	x = Math.max(left, Math.min(x, Math.max(left, right - size.width)));
	y = Math.max(top, Math.min(y, Math.max(top, bottom - size.height)));
	return {
		x,
		y
	};
}
/** The card the zoom shows: the focused card while the zoom is open, else nothing. */
function zoomCardOf(zooming, focus, logFocused) {
	return zooming && !logFocused && focus?.kind === "card" ? focus : null;
}
function createPressGuard() {
	let lastHeld = Number.NEGATIVE_INFINITY;
	let downThen = /* @__PURE__ */ new Set();
	return {
		noteHeld: (frame, pressed) => {
			if (frame < lastHeld) return;
			lastHeld = frame;
			downThen = new Set(pressed);
		},
		allows: (frame, button) => frame - lastHeld > 2 || !downThen.has(button)
	};
}
/** The right stick is a scroll, not a press: it starts moving the view past this radial deadzone (worn sticks drift, and drift must not scroll forever or force pad mode). */
var SCROLL_DEADZONE = .25;
/**
* The direction a left-stick vector means, or null for centre. `previous` is what it meant last frame: it lowers the
* bar to stay engaged (hysteresis), and a diagonal only flips to the other axis once that axis clearly leads, so a
* stick pushed up-right doesn't alternate between up and right every frame.
*/
function stickDirection(x, y, previous) {
	const ax = Math.abs(x);
	const ay = Math.abs(y);
	if (Math.max(ax, ay) < (previous === null ? .5 : .35)) return null;
	const horizontal = (direction) => direction === "left" || direction === "right";
	let useX = ax >= ay;
	if (previous !== null) {
		const held = horizontal(previous) ? ax : ay;
		const other = horizontal(previous) ? ay : ax;
		useX = horizontal(previous) ? !(other > held + .15) : other > held + .15;
	}
	return useX ? x < 0 ? "left" : "right" : y < 0 ? "up" : "down";
}
/** The right stick as a scroll velocity in -1..1 per axis, rescaled so it ramps up from the deadzone edge; null at rest. */
function scrollVector(x, y) {
	const magnitude = Math.hypot(x, y);
	if (magnitude < .25) return null;
	const scaled = Math.min(1, (magnitude - SCROLL_DEADZONE) / .75);
	return {
		x: x / magnitude * scaled,
		y: y / magnitude * scaled
	};
}
/** Pixels to scroll this frame for a stick vector and the frame's time, or null when the stick is at rest. */
function scrollDelta(x, y, dtMs) {
	const vector = scrollVector(x, y);
	if (vector === null) return null;
	const seconds = dtMs / 1e3;
	return {
		dx: vector.x * 900 * seconds,
		dy: vector.y * 900 * seconds
	};
}
function createPadRepeater() {
	let current = null;
	let nextAt = 0;
	let suppressed = null;
	let first = true;
	return { update(held, nowMs, enabled) {
		if (first) {
			first = false;
			suppressed = held;
		}
		if (!enabled) {
			suppressed = held;
			current = null;
			return null;
		}
		if (held === null || held !== suppressed) suppressed = null;
		if (held === null || held === suppressed) {
			current = null;
			return null;
		}
		if (held !== current) {
			current = held;
			nextAt = nowMs + 400;
			return held;
		}
		if (nowMs < nextAt) return null;
		nextAt += 110;
		if (nextAt <= nowMs) nextAt = nowMs + 110;
		return held;
	} };
}
// src/dom/scene-open.ts
/**
* What "the scene is up" means to a panel, in one place. Phaser's `sys.isActive()` is true only while a scene is `RUNNING`,
* but a scene that draws its page from `create()` is `CREATING` at that moment, and its panel must already show and take
* its stops then: read as hidden, `focusStopsOf` drops every stop and the route stays empty until the next redraw.
*/
/** Phaser's `Scenes.CREATING`, `RUNNING` and `SHUTDOWN` (`sys.settings.status`); named here so this file imports no Phaser. */
var CREATING = 4;
var SHUTDOWN = 8;
/** Running, or still in `create()`: the scene draws and takes input, so its panel is shown and its stops are readable. */
function sceneRunning(scene) {
	return scene.sys.isActive() || scene.sys.settings?.status === CREATING;
}
/** Created and not shut down (running, creating, or paused under something): the guard a render turn is current by. */
function sceneOpen(scene) {
	const status = scene.sys.settings?.status;
	return status === void 0 ? scene.sys.isActive() : status >= CREATING && status < SHUTDOWN;
}
// src/dom/activation-gate.ts
/**
* Guards a panel's `mc-activate` at the point it is dispatched. A region's `pointer-events` is only updated in the
* scene's `postupdate`, so it is no synchronous guard: a tap that lands between a scene turning its input off or being
* told to stop and the next frame would still run the action (a second Send, Concede, Confirm). The scene's own state
* is read at the dispatch instead.
*/
/** Whether the scene takes a press right now: running, with its input on (an exit that turns it off is playing). */
function sceneTakesPresses(scene) {
	return sceneRunning(scene) && scene.input?.enabled !== false;
}
/**
* Lets one activation through until the scene's next frame, and none while it isn't taking presses. A scene told to
* stop (or one that starts closing) does not step again, so the gate stays shut for a tap that arrives before the
* stop is processed; a scene that stays up (a Send that redraws) opens it again with the next frame.
*/
var ActivationGate = class {
	#scene;
	#taken = false;
	#reopen = () => {
		this.#taken = false;
	};
	constructor(scene) {
		this.#scene = scene;
		scene.events.on("postupdate", this.#reopen);
	}
	/** True once per frame, and only while the scene takes presses; the caller runs its action on true. */
	take() {
		if (this.#taken || !sceneTakesPresses(this.#scene)) return false;
		this.#taken = true;
		return true;
	}
	destroy() {
		this.#scene.events.off?.("postupdate", this.#reopen);
	}
};
/** How much of the layout viewport's bottom is covered by something (a keyboard); 0 when nothing is. */
function coveredBottom(view) {
	const covered = view.layoutHeight - (view.visibleHeight + view.offsetTop);
	return covered >= 120 ? Math.round(covered) : 0;
}
/**
* The covered strip, from whichever source knows. The Android app drops the keyboard's insets so the WebView never
* shrinks (KeyboardOverlay.java, #537): the visual viewport then reports nothing, and the app tells the page the
* keyboard's height itself (native, CSS px; null when not the native shell or no report yet). A native report wins
* when there is one.
*
* Chrome on Android honours `interactive-widget=overlays-content` (index.html), which leaves both viewports at full
* height, so the visual viewport reports nothing there either: the keyboard's height comes from the VirtualKeyboard API
* (`virtual`: `navigator.virtualKeyboard.boundingRect.height`, null where the browser has none). iOS Safari ignores the
* meta and shrinks the visual viewport instead. Where both speak, the larger strip is the one that hides something.
*/
function coveredHeight(sources) {
	const { native, viewport, virtual = null } = sources;
	if (native !== null) return native >= 120 ? Math.round(native) : 0;
	const fromViewport = viewport ? coveredBottom(viewport) : 0;
	return Math.max(fromViewport, virtual !== null && virtual >= 120 ? Math.round(virtual) : 0);
}
// src/platform/native-keyboard.ts
var height = null;
var listeners = /* @__PURE__ */ new Set();
globalThis["__mcKeyboard"] = (cssPx) => {
	height = Number.isFinite(cssPx) ? Math.max(0, cssPx) : 0;
	for (const listener of [...listeners]) listener(height);
};
/** The last height the app reported (CSS px), or null when it never has. */
var nativeKeyboardHeight = () => height;
/** Calls listener on each report. Returns the unsubscribe. */
function onNativeKeyboard(listener) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}
// src/platform/keyboard-inset.ts
/**
* How much of the bottom of the screen the on-screen keyboard covers, in CSS px, from whichever source knows it.
*
* `index.html` asks for `interactive-widget=overlays-content` so typing never re-lays out the canvas (#537). Chrome on
* Android honours that: neither the layout viewport nor the visual viewport shrinks, so `visualViewport` alone reports
* no keyboard at all and the field the player is typing into sits hidden under it. The sources, in order of trust:
*
* 1. the Android app's own report (`native-keyboard.ts`: its WebView never shrinks either);
* 2. the VirtualKeyboard API (`navigator.virtualKeyboard.boundingRect`, Chrome and Edge on Android), which is how an
*    overlaying keyboard says where it is;
* 3. the visual viewport (iOS Safari ignores the meta and shrinks it).
*
* `view/room-chat-keyboard.ts#coveredHeight` picks among them. This store is the one place that listens: a screen or a
* controller subscribes with `onKeyboardInset`, and the number is also published as `--mc-kbd-inset` on the root.
*/
/** The browser this page runs in. */
function browserKeyboardEnvironment() {
	const nav = globalThis.navigator;
	return {
		get innerHeight() {
			return globalThis.innerHeight;
		},
		visualViewport: globalThis.visualViewport ?? null,
		virtualKeyboard: nav?.virtualKeyboard ?? null,
		publish: (px) => globalThis.document?.documentElement.style.setProperty("--mc-kbd-inset", `${px}px`)
	};
}
/** One store over `env`: its sources are listened to only while something subscribes. */
function createKeyboardInset(env) {
	const listeners = /* @__PURE__ */ new Set();
	let last = 0;
	let detach = null;
	const read = () => {
		const viewport = env.visualViewport;
		return coveredHeight({
			native: nativeKeyboardHeight(),
			virtual: env.virtualKeyboard ? env.virtualKeyboard.boundingRect.height : null,
			viewport: viewport ? {
				layoutHeight: env.innerHeight,
				visibleHeight: viewport.height,
				offsetTop: viewport.offsetTop
			} : null
		});
	};
	const update = () => {
		const next = read();
		if (next === last) return;
		last = next;
		env.publish?.(next);
		for (const listener of [...listeners]) listener(next);
	};
	const attach = () => {
		const { visualViewport, virtualKeyboard } = env;
		if (virtualKeyboard) virtualKeyboard.overlaysContent = true;
		visualViewport?.addEventListener("resize", update);
		visualViewport?.addEventListener("scroll", update);
		virtualKeyboard?.addEventListener("geometrychange", update);
		const offNative = onNativeKeyboard(update);
		detach = () => {
			visualViewport?.removeEventListener("resize", update);
			visualViewport?.removeEventListener("scroll", update);
			virtualKeyboard?.removeEventListener("geometrychange", update);
			offNative();
		};
		update();
	};
	return {
		current: () => detach ? last : read(),
		subscribe(listener) {
			listeners.add(listener);
			if (!detach) attach();
			return () => {
				listeners.delete(listener);
				if (listeners.size === 0 && detach) {
					detach();
					detach = null;
				}
			};
		}
	};
}
var shared = null;
/** The app's one store, over the real browser. */
function keyboardInset() {
	shared ??= createKeyboardInset(browserKeyboardEnvironment());
	return shared;
}
/** The air left between a revealed field and the keyboard. */
var REVEAL_MARGIN = 16;
/** The custom property on a region's wrap. */
var SHRINK_PROPERTY = "--mc-kbd-shrink";
/**
* How many px the bottom of a panel gives up so it ends at the top of the keyboard.
*
* `top` / `bottom`: the panel's edges as drawn without any shrink; `visibleBottom`: the top edge of the keyboard, all in
* viewport px.
*/
function shrinkFor(top, bottom, visibleBottom) {
	const overlap = bottom - visibleBottom;
	if (!(overlap > 0)) return 0;
	const room = Math.max(0, bottom - top - 120);
	return Math.round(Math.min(overlap, room));
}
/** Whether `element` takes typed text. */
function takesText(element) {
	if (element === null) return false;
	if (element instanceof HTMLTextAreaElement) return !element.readOnly;
	if (element instanceof HTMLInputElement) return !element.readOnly && ![
		"button",
		"checkbox",
		"radio",
		"range",
		"file",
		"submit",
		"reset"
	].includes(element.type);
	return element.isContentEditable === true;
}
/** Scrolls `field` into view inside its scroller with a little air under it, so its frame is not flush with the keyboard. */
function reveal(field) {
	const before = field.style.scrollMarginBottom;
	field.style.scrollMarginBottom = `${REVEAL_MARGIN}px`;
	field.scrollIntoView({
		block: "nearest",
		inline: "nearest"
	});
	field.style.scrollMarginBottom = before;
}
/** The element holding the caret now, through open shadow roots. */
function deepActive(root = document) {
	let active = root.activeElement;
	while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
	return active;
}
/** The next node up the composed tree. */
function composedParent(node) {
	if (node instanceof Element && node.assignedSlot) return node.assignedSlot;
	const parent = node.parentNode;
	if (parent instanceof ShadowRoot) return parent.host;
	return parent;
}
/** The direct child of `layer` that holds `node` (a region's wrap), or null. */
function wrapOf(layer, node) {
	let current = node;
	while (current) {
		const parent = composedParent(current);
		if (parent === layer) return current instanceof HTMLElement ? current : null;
		current = parent;
	}
	return null;
}
/**
* Watches the caret and the keyboard and sizes the region the caret is in. Returns the undo.
* `inset` and `visibleBottom` are injectable for tests.
*/
function installKeyboardAvoid(layer, options = {}) {
	const inset = options.inset ?? keyboardInset();
	const viewportHeight = options.viewportHeight ?? (() => globalThis.innerHeight);
	const later = options.later ?? ((fn) => void requestAnimationFrame(fn));
	let held = null;
	let off = null;
	const release = () => {
		if (!held) return;
		held.wrap.style.removeProperty(SHRINK_PROPERTY);
		held = null;
	};
	const update = () => {
		const field = deepActive(layer.ownerDocument);
		const covered = inset.current();
		const wrap = covered > 0 && takesText(field) ? wrapOf(layer, field) : null;
		if (!wrap || !field) {
			release();
			return;
		}
		if (held && held.wrap !== wrap) release();
		const box = wrap.getBoundingClientRect();
		const px = shrinkFor(box.top, box.bottom + (held?.px ?? 0), viewportHeight() - covered);
		if (px === (held?.px ?? 0)) {
			if (held) later(() => reveal(field));
			return;
		}
		held = {
			wrap,
			px
		};
		wrap.style.setProperty(SHRINK_PROPERTY, `${px}px`);
		later(() => reveal(field));
	};
	const settle = () => void setTimeout(update, 0);
	const doc = layer.ownerDocument;
	doc.addEventListener("focusin", settle);
	doc.addEventListener("focusout", settle);
	off = inset.subscribe(update);
	update();
	return () => {
		doc.removeEventListener("focusin", settle);
		doc.removeEventListener("focusout", settle);
		off?.();
		off = null;
		release();
	};
}
surface.void, surface.ink, surface.paper, surface.parchment, surface.card, accent.heroRed, accent.redDeep, signal.cost, signal.heal, signal.caution, signal.spent, surface.inkOnHue, status.stunned, status.confused, status.tough;
var layer = null;
var desktop = false;
function paint() {
	if (typeof document === "undefined") return;
	const root = document.documentElement;
	const scheme = colorScheme();
	root.dataset.theme = scheme;
	root.toggleAttribute("data-desktop", desktop);
	if (layer) layer.dataset.scheme = scheme;
}
/** The panel layer over `game`'s canvas, made on first use. */
function uiLayer(game) {
	if (layer?.isConnected) return layer;
	const host = game.domContainer ?? document.body;
	layer = document.createElement("div");
	layer.id = "mc-ui";
	layer.dataset.mcLayer = "";
	Object.assign(layer.style, {
		position: "absolute",
		inset: "0",
		pointerEvents: "none",
		overflow: "hidden"
	});
	layer.addEventListener("contextmenu", (event) => event.preventDefault());
	host.append(layer);
	installKeyboardAvoid(layer);
	paint();
	return layer;
}
/** Called from `main.ts` alongside `setDesktopType`, so small text on the panels grows and shrinks with Phaser's. */
function setUiLayerDesktop(value) {
	if (desktop === value) return;
	desktop = value;
	paint();
}
onColorSchemeChange(() => paint());
// src/dom/tab-claim.ts
var claims = /* @__PURE__ */ new WeakMap();
/** The scene's route says whether it takes Tab right now. */
function claimTab(scene, takes) {
	claims.set(scene, takes);
}
/** Whether the scene's route takes Tab right now (false for a scene with no route). */
function routeClaimsTab(scene) {
	return claims.get(scene)?.() ?? false;
}
// src/dom/dom-region.ts
/** How visible a region is under its scene's camera: 1 minus the fade's darkness, times the camera's own alpha. */
function regionOpacity(fade, cameraAlpha) {
	const dark = fade && (fade.isRunning || fade.isComplete) ? fade.alpha : 0;
	return Math.max(0, Math.min(1, (1 - dark) * cameraAlpha));
}
/**
* The CSS z-index of a scene's panel wrapper: its place in the scenes' draw order (`game.scene.scenes`), so a panel
* drawn by a scene above sits above this one. Ten apart, so the scene's focus ring sits just over its own panel
* (`ringZIndex`) and under the next scene's. 0 (no stacking) for a scene not in the list.
*/
function panelZIndex(scenes, key) {
	const at = scenes.findIndex((scene) => scene.key === key);
	return at < 0 ? 0 : (at + 1) * 10;
}
/** The z-index of a scene's focus ring: over its own panel, under the panel of the scene above. */
function ringZIndex(scenes, key) {
	const panel = panelZIndex(scenes, key);
	return panel === 0 ? 10 : panel + 5;
}
/** Scene keys whose live region is an overlay (`DomRegion`'s `overlay` option). */
var overlayScenes = /* @__PURE__ */ new Set();
/**
* The holes (a Phaser text field) each overlay region leaves, by scene key. A Phaser DOM element sits under every
* panel, so a panel below the overlay is cut at the same places, or it would cover the field through the hole.
*/
var overlayHoles = /* @__PURE__ */ new Map();
/** Every live region, so one overlay's holes reach the panels under it at once. */
var liveRegions = /* @__PURE__ */ new Set();
/** Re-reads every live region's cut-outs now: a card hover popover that has just gone must stop cutting its hole at once. */
function resyncLiveRegions() {
	for (const region of liveRegions) region.resync();
}
/** The holes of overlay scenes drawn above `key` (later in the draw order), in game coordinates. */
function holesAbove(scenes, key) {
	const at = scenes.findIndex((scene) => scene.key === key);
	if (at < 0) return [];
	return scenes.slice(at + 1).flatMap((scene) => {
		const holes = overlayHoles.get(scene.key);
		return typeof holes === "function" ? holes() : holes ?? [];
	});
}
var NO_SCENES = /* @__PURE__ */ new Set();
/** Whether a scene drawn above `key` (later in `scenes`, the draw order) is drawn and isn't chrome. */
function coveredAbove(scenes, key, chrome, passes = NO_SCENES) {
	const at = scenes.findIndex((scene) => scene.key === key);
	if (at < 0) return false;
	for (let index = at + 1; index < scenes.length; index++) {
		const scene = scenes[index];
		if (scene.active && scene.visible && !chrome.has(scene.key) && !passes.has(scene.key) && !scene.overlay) return true;
	}
	return false;
}
/**
* Whether a scene drawn above `key` takes input from it: as `coveredAbove`, but a DOM overlay (a pop-up) counts too.
* Such a panel stays drawn under its pop-up, dimmed, yet must take no press: a finger already down on it would lift
* through implicit pointer capture and still change the setting under the prompt. Chrome scenes and `passes` let input
* through, as they do for the render check.
*/
function inputCoveredAbove(scenes, key, chrome, passes = NO_SCENES) {
	return coveredAbove(scenes.map((scene) => ({
		...scene,
		overlay: false
	})), key, chrome, passes);
}
function sceneLikes(scene) {
	return (scene.game?.scene?.scenes ?? []).map((other) => ({
		key: other.sys.settings.key,
		active: other.sys.isActive() || other.sys.isPaused(),
		visible: other.sys.settings.visible,
		overlay: overlayScenes.has(other.sys.settings.key)
	}));
}
/** Whether a scene drawn above this one (a pop-up included) takes its input away. */
function sceneInputCovered(scene, passes = NO_SCENES) {
	const key = scene.sys?.settings?.key;
	if (key === void 0) return false;
	return inputCoveredAbove(sceneLikes(scene), key, CHROME_SCENES, passes);
}
/** Whether a scene's DOM (its panel, its focus ring) shows right now, and how opaque. */
function sceneLayerState(scene, passes = NO_SCENES) {
	const settings = scene.sys.settings;
	const scenes = sceneLikes(scene);
	const shown = settings.visible && sceneRunning(scene) && !coveredAbove(scenes, settings.key, CHROME_SCENES, passes);
	const camera = scene.cameras?.main;
	return {
		shown,
		opacity: camera ? regionOpacity(camera.fadeEffect, camera.alpha) : 1
	};
}
/** The layer's own scale on the page: Phaser scales its DOM container with the canvas in FIT mode (couch mode). */
function layerScale(layer) {
	const width = layer.offsetWidth;
	return width > 0 ? layer.getBoundingClientRect().width / width : 1;
}
/** An element's box in game coordinates: relative to the layer, divided by the layer's scale. */
function gameRectOf(target, layer) {
	const box = target.getBoundingClientRect();
	const origin = layer.getBoundingClientRect();
	const scale = layerScale(layer) || 1;
	return {
		x: (box.left - origin.left) / scale,
		y: (box.top - origin.top) / scale,
		width: box.width / scale,
		height: box.height / scale
	};
}
/**
* `rects` as disjoint rectangles covering the same area (their union), so overlapping cutouts cut once: the even-odd
* rule would put the panel back wherever two holes overlap. Split on every hole edge and keep the covered cells,
* merging each run of covered cells along a row.
*/
function disjointUnion(rects) {
	const xs = [...new Set(rects.flatMap((r) => [r.x, r.x + r.width]))].sort((a, b) => a - b);
	const ys = [...new Set(rects.flatMap((r) => [r.y, r.y + r.height]))].sort((a, b) => a - b);
	const covered = (x, y) => rects.some((r) => x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height);
	const out = [];
	for (let row = 0; row + 1 < ys.length; row++) {
		const top = ys[row];
		const bottom = ys[row + 1];
		let runStart = null;
		for (let col = 0; col + 1 < xs.length; col++) {
			const inside = covered(xs[col], top);
			if (inside && runStart === null) runStart = xs[col];
			if (!inside && runStart !== null) {
				out.push({
					x: runStart,
					y: top,
					width: xs[col] - runStart,
					height: bottom - top
				});
				runStart = null;
			}
		}
		if (runStart !== null) out.push({
			x: runStart,
			y: top,
			width: xs[xs.length - 1] - runStart,
			height: bottom - top
		});
	}
	return out;
}
/** A CSS clip path (even-odd) covering `box` with `holes` cut out of it, in the box's own coordinates; null for none. */
function clipWithHoles(box, holes) {
	const clipped = holes.map((hole) => {
		const x = Math.max(0, hole.x - box.x);
		const y = Math.max(0, hole.y - box.y);
		return {
			x,
			y,
			width: Math.min(box.width, hole.x + hole.width - box.x) - x,
			height: Math.min(box.height, hole.y + hole.height - box.y) - y
		};
	}).filter((hole) => hole.width > 0 && hole.height > 0);
	if (clipped.length === 0) return null;
	return `path(evenodd, "${`M0 0H${box.width}V${box.height}H0Z`}${disjointUnion(clipped).map((h) => `M${h.x} ${h.y}H${h.x + h.width}V${h.y + h.height}H${h.x}Z`).join("")}")`;
}
/**
* Re-dispatches a mouse moving over `source` as a `mousemove` on `target` (the canvas), at the same client
* coordinates. A touch or a pen is left alone. Returns the function that stops forwarding. `create` makes the event
* (a test supplies its own where there is no `MouseEvent`).
*
* The cut-out of a card hover popover (`DomRegion.setHoles`) is not part of the panel, so a press or the wheel over the
* popover reaches the canvas, not the list: it is drawn beside the pointer, never under it.
*/
function forwardMouseMoves(source, target, create = (init) => new MouseEvent("mousemove", init)) {
	const onMove = (event) => {
		const move = event;
		if (move.pointerType !== "mouse") return;
		target.dispatchEvent(create({
			clientX: move.clientX,
			clientY: move.clientY,
			screenX: move.screenX,
			screenY: move.screenY,
			buttons: move.buttons
		}));
	};
	source.addEventListener("pointermove", onMove);
	return () => source.removeEventListener("pointermove", onMove);
}
/**
* The panel events that act on the game or the settings (a slider drag included): stopped at the region while its scene
* isn't the one taking input. A text field's own events are among them (`mc-input`, a late `compositionend` included):
* a field that kept the caret when a modal opened over it must not change the scene's state.
*/
var GUARDED_EVENTS = [
	"mc-activate",
	"mc-music",
	"mc-inspect",
	"mc-slide",
	"mc-step",
	"mc-search",
	"mc-submit",
	"mc-info",
	"mc-sort",
	"mc-filter-sheet",
	"mc-input",
	"mc-field-focus",
	"mc-search-focus",
	"mc-tile-focus",
	"mc-seats",
	"mc-room-lobby",
	"mc-setup",
	"mc-deck-check",
	"mc-card-inspect",
	"mc-scenario-select",
	"mc-reader",
	"mc-side-story",
	"mc-viewer",
	"mc-extras",
	"mc-rules",
	"mc-mod-store",
	"mc-deck-builder",
	"mc-past-games",
	"mc-trophy-room",
	"mc-player-stats",
	"mc-pause",
	"mc-title",
	"mc-decks",
	"mc-deck-options",
	"mc-learn",
	"mc-room-dialog",
	"mc-room-chat",
	"mc-credits",
	"mc-unlocks",
	"mc-save-data",
	"mc-controls",
	"mc-civil-war",
	"mc-settings",
	"mc-online",
	"mc-online-name",
	"mc-rejoin",
	"mc-room-mode",
	"mc-inspect-page",
	"mc-room-picker",
	"mc-name-conflict",
	"mc-epic",
	"mc-dialog-dismiss",
	"mc-briefing",
	"mc-saga",
	"mc-cover",
	"mc-roster",
	"mc-campaign-status",
	"mc-frozen-deck",
	"mc-issue",
	"mc-balanced",
	"mc-rewind",
	"mc-finale",
	"mc-run",
	"mc-dossier",
	"mc-market",
	"mc-aftermath"
];
/** The guarded events that say the caret went into or left a field: its leaving (`focused: false`) always gets through, so the scene never keeps a stale "typing" flag. */
var FOCUS_EVENTS = /* @__PURE__ */ new Set(["mc-field-focus", "mc-search-focus"]);
/** Whether a guarded `event` is stopped, given whether the region takes events now. */
function guardStops(event, takes) {
	if (takes) return false;
	if (FOCUS_EVENTS.has(event.type) && event.detail?.focused === false) return false;
	return true;
}
/** The element holding the caret now, through any shadow roots (a field inside a panel's component). */
function deepActiveElement() {
	let active = document.activeElement;
	while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
	return active ?? null;
}
var isRestorable = (node) => typeof node?.restoreValue === "function";
/**
* The field an `mc-input` or `mc-search` came from: the field itself (`mc-input` is raised from it), or the one the
* panel names in `detail.key`.
*/
function fieldOf(event) {
	const first = event.composedPath()[0];
	if (isRestorable(first)) return first;
	const key = event.detail?.key;
	const sheet = event.target;
	const found = key !== void 0 ? sheet?.elementOf?.(key) : null;
	return isRestorable(found) ? found : null;
}
/**
* A panel that is still drawn but has lost input to a modal above it (a pop-up over a screen) is hidden from assistive
* technology too (`aria-hidden`), so a screen reader cannot walk into what the dialog covers. (It is not `inert`: the box
* must still take a press that lands on it, see `guardRegion`.) Call it after the guard has let go of any focused field.
*/
function hideWhenCovered(wrap, covered) {
	if (covered) {
		if (wrap.getAttribute("aria-hidden") !== "true") wrap.setAttribute("aria-hidden", "true");
	} else if (wrap.hasAttribute("aria-hidden")) wrap.removeAttribute("aria-hidden");
}
/**
* The scene's focus route owns Tab over a panel's stops, so a dialog inside `wrap` stands aside (`mc-dialog-tab`): the key
* is read once, by the route (a bound keyboard intent), and the dialog never moves DOM focus on its own account. (A dialog
* still wraps Tab itself while the caret is in a text field, which no route reads a key for.)
*/
function routeOwnsTab(wrap, claims = () => true) {
	wrap.addEventListener("mc-dialog-tab", (event) => {
		if (claims()) event.preventDefault();
	});
}
/**
* Guards `wrap` (a region's box): every guarded event is stopped in the capture phase while `takes()` says no, and a
* field of the box that holds the caret then lets go of it, so a field that kept the caret under a modal takes no
* more keys or composition. (The box is not made inert: a press must still land on it, not fall through to the panel
* of a screen below.)
*
* A stopped edit never leaves the field showing text the screen did not take: the field is put back to the last text
* the screen accepted (what an event it let through carried, else the `value` the screen handed the field), and what
* was typed since is dropped. So the text on screen and the results the screen shows always agree.
*
* A screen hands a field the text it has accepted as its `value`, never the field's live draft (`McSearchField.text`):
* a redraw that copies the draft in would make the unaccepted text the baseline this puts the field back to.
*
* Returns the function that applies the blur; call it each time the answer may have changed.
*/
function guardRegion(wrap, takes, destroyed) {
	/** The text a field last handed the screen, with the `value` the screen had given it then (a screen that resets the field moves on). */
	const accepted = /* @__PURE__ */ new WeakMap();
	for (const name of GUARDED_EVENTS) wrap.addEventListener(name, (event) => {
		const stops = destroyed() || guardStops(event, takes());
		if (name === "mc-input" || name === "mc-search") {
			const field = fieldOf(event);
			if (field) {
				if (stops) {
					const last = accepted.get(field);
					field.restoreValue(last && last.model === field.value ? last.text : field.value);
				} else {
					const text = event.detail?.value;
					if (typeof text === "string") accepted.set(field, {
						text,
						model: field.value
					});
				}
			}
		}
		if (stops) event.stopPropagation();
	}, true);
	return () => {
		if (takes()) return;
		const active = document.activeElement;
		if (active && wrap.contains(active)) deepActiveElement()?.blur();
	};
}
/**
* Whether a panel's guarded event may reach its scene: the scene takes presses (`sceneTakesPresses`) and its panel is
* not covered by a scene drawn above it or hidden (`sceneLayerState`). A hold armed before another modal opened fires
* on a timer, and a covered element keeps its bounding box, so this is read at the dispatch.
*/
function regionTakesEvents(takesPresses, shown, hidden) {
	return takesPresses && shown && !hidden;
}
var STATE_EVENTS = [
	"sleep",
	"pause",
	"wake",
	"resume"
];
/** Renders a Lit element's pending update now, so its elements exist for a focus stop read in the same frame. */
function renderNow(element) {
	element.performUpdate?.();
}
var DomRegion = class {
	element;
	#scene;
	#wrap;
	#layer;
	#rect;
	#opacity = -1;
	#shown = null;
	/** Whether the panel took input at the last sync (shown, and no scene above takes it away). */
	#inputOpen = false;
	#clip = null;
	#live = null;
	#hidden = false;
	/** Rects left out of the panel, or a function read each frame (a field that hides itself while covered). */
	#holes = [];
	#follow = null;
	#offset = "";
	#z = -1;
	#destroyed = false;
	/** Called when the panel is drawn again after being hidden (a scene above it closed, the scene woke). */
	onShown = null;
	#overlay;
	#shownUnder;
	#passive;
	/**
	* `overlay`: the scene draws its own scrim and panel in the DOM, over the scene under it (a pop-up). Panels under it
	* then stay shown, dimmed by its scrim, instead of hiding while it is up.
	*
	* `shownUnder`: keys of scenes that draw over only part of the screen (and not over this panel), so the panel stays
	* shown while they are up instead of hiding.
	*
	* `passive`: the panel only shows something over a screen (a token resting on a seat) and takes no press, so the
	* controls under it stay pressable.
	*/
	constructor(scene, element, rect, options = {}) {
		this.#scene = scene;
		this.#shownUnder = new Set(options.shownUnder ?? []);
		this.#overlay = options.overlay ?? false;
		this.#passive = options.passive ?? false;
		if (this.#overlay) overlayScenes.add(scene.sys.settings.key);
		liveRegions.add(this);
		this.element = element;
		this.#rect = rect;
		this.#layer = uiLayer(scene.game);
		this.#wrap = document.createElement("div");
		this.#wrap.dataset.scene = scene.sys.settings.key;
		Object.assign(this.#wrap.style, {
			position: "absolute",
			pointerEvents: this.#passive ? "none" : "auto",
			opacity: "0"
		});
		this.#wrap.append(element);
		routeOwnsTab(this.#wrap, () => routeClaimsTab(scene));
		this.#applyInert = guardRegion(this.#wrap, () => this.#takesEvents(), () => this.#destroyed);
		this.#layer.append(this.#wrap);
		this.setRect(rect);
		this.#sync();
		scene.events.on("postupdate", this.#sync, this);
		for (const event of STATE_EVENTS) scene.events.on(event, this.#sync, this);
		scene.events.once("shutdown", this.destroy, this);
		scene.events.once("destroy", this.destroy, this);
	}
	/** Moves and sizes the region (a resize, a new layout). */
	setRect(rect) {
		this.#rect = rect;
		Object.assign(this.#wrap.style, {
			left: `${rect.x}px`,
			top: `${rect.y}px`,
			width: `${rect.width}px`,
			height: `calc(${rect.height}px - var(--mc-kbd-shrink, 0px))`
		});
	}
	/**
	* Leaves `rects` (game coordinates) out of the panel, seen and pressed through it: a Phaser DOM element the scene
	* keeps under the panel (a search field, `McTextInput`), which would otherwise be covered.
	*
	* Returns the undo: it clears these holes, and only these (a later `setHoles` is left alone). Safe to call twice, or
	* after the region is destroyed.
	*/
	setHoles(rects) {
		this.#holes = rects;
		if (this.#overlay) {
			overlayHoles.set(this.#scene.sys.settings.key, rects);
			for (const region of liveRegions) region.resync();
		}
		this.#sync();
		return () => {
			if (this.#destroyed || this.#holes !== rects) return;
			this.setHoles([]);
		};
	}
	/**
	* Passes the mouse moving over the panel on to Phaser, as if it moved over the canvas: Phaser hears a mouse move on
	* the canvas only, which the panel covers. For a scene that shows a card hover popover over its panel
	* (`ui/card-hover-preview.ts`, which follows Phaser's pointer); a finger or pen is left alone.
	*
	* Returns the undo: it stops the forwarding and the press callback. Safe to call twice; the scene's shutdown does the same.
	*/
	forwardMouseMoves(onPress) {
		const off = forwardMouseMoves(this.#wrap, this.#scene.game.canvas);
		this.#scene.events.once("shutdown", off);
		let onDown = null;
		if (onPress) {
			onDown = (event) => {
				if (event.pointerType === "mouse") onPress();
			};
			this.#wrap.addEventListener("pointerdown", onDown, true);
		}
		return () => {
			off();
			this.#scene.events.off("shutdown", off);
			if (onDown) this.#wrap.removeEventListener("pointerdown", onDown, true);
			onDown = null;
		};
	}
	/** Hides the region whatever its scene does (the scene shows something else in its place for now). */
	setHidden(hidden) {
		this.#hidden = hidden;
		this.#sync();
	}
	/**
	* Moves and fades with `object`: an overlay panel drawn at its place with `x` and `y` 0 at rest, which its entrance
	* and exit tween (`OverlayMotion`), so the DOM body rises and fades with the Phaser panel around it.
	*/
	follow(object) {
		this.#follow = object;
		this.#sync();
	}
	/** The region's box, in game coordinates (what a focus stop's `view` is). */
	get rect() {
		return this.#rect;
	}
	/** An element inside the panel, in game coordinates. */
	rectOf(target) {
		return gameRectOf(target, this.#layer);
	}
	/**
	* The part of an element that shows in the region's box: a tile scrolled half out of its list is aimed at where it can
	* be pressed, not at a centre that lies under the bar below the list. The whole box when none of it shows.
	*/
	visibleRectOf(target) {
		const whole = gameRectOf(target, this.#layer);
		const x = Math.max(whole.x, this.#rect.x);
		const y = Math.max(whole.y, this.#rect.y);
		const right = Math.min(whole.x + whole.width, this.#rect.x + this.#rect.width);
		const bottom = Math.min(whole.y + whole.height, this.#rect.y + this.#rect.height);
		return right > x && bottom > y ? {
			x,
			y,
			width: right - x,
			height: bottom - y
		} : whole;
	}
	/** Whether the scene and the panel's cover state let an event through right now (read live, not at the last frame). */
	#applyInert = () => void 0;
	#takesEvents() {
		return regionTakesEvents(sceneTakesPresses(this.#scene) && !sceneInputCovered(this.#scene, this.#shownUnder), sceneLayerState(this.#scene, this.#shownUnder).shown, this.#hidden);
	}
	/** Re-reads the scenes' state now (another region's holes changed). */
	resync() {
		this.#sync();
	}
	#sync() {
		if (this.#destroyed) return;
		const state = sceneLayerState(this.#scene, this.#shownUnder);
		const follow = this.#follow?.active ? this.#follow : null;
		const shown = state.shown && !this.#hidden;
		const opacity = state.opacity * (follow ? follow.alpha : 1);
		const offset = follow && (follow.x !== 0 || follow.y !== 0) ? `translate(${follow.x}px, ${follow.y}px)` : "";
		if (offset !== this.#offset) {
			this.#offset = offset;
			this.#wrap.style.transform = offset;
		}
		if (shown !== this.#shown) {
			const wasHidden = this.#shown === false;
			this.#shown = shown;
			this.#wrap.style.visibility = shown ? "visible" : "hidden";
			if (shown && wasHidden) this.onShown?.();
		}
		const inputOpen = shown && !sceneInputCovered(this.#scene, this.#shownUnder);
		if (this.#inputOpen && !inputOpen) {
			this.element.cancelHolds?.();
			cancelPressesWithin(this.element);
		}
		this.#inputOpen = inputOpen;
		if (Math.abs(opacity - this.#opacity) > .001) {
			this.#opacity = opacity;
			this.#wrap.style.opacity = String(opacity);
		}
		const scenes = this.#scene.game.scene.scenes.map((other) => ({ key: other.sys.settings.key }));
		const z = panelZIndex(scenes, this.#scene.sys.settings.key);
		if (z !== this.#z) {
			this.#z = z;
			this.#wrap.style.zIndex = z > 0 ? String(z) : "";
		}
		const live = this.#scene.input?.enabled !== false;
		if (live !== this.#live) {
			this.#live = live;
			this.#wrap.style.pointerEvents = live && !this.#passive ? "auto" : "none";
		}
		this.#applyInert();
		hideWhenCovered(this.#wrap, shown && !inputOpen);
		const clip = shown ? clipWithHoles(this.#rect, [...typeof this.#holes === "function" ? this.#holes() : this.#holes, ...holesAbove(scenes, this.#scene.sys.settings.key)]) : null;
		if (clip !== this.#clip) {
			this.#clip = clip;
			this.#wrap.style.clipPath = clip ?? "";
		}
	}
	destroy() {
		if (this.#destroyed) return;
		this.#destroyed = true;
		liveRegions.delete(this);
		if (this.#overlay) {
			overlayScenes.delete(this.#scene.sys.settings.key);
			overlayHoles.delete(this.#scene.sys.settings.key);
			for (const region of liveRegions) region.resync();
		}
		this.#scene.events.off("postupdate", this.#sync, this);
		for (const event of STATE_EVENTS) this.#scene.events.off(event, this.#sync, this);
		this.#scene.events.off("shutdown", this.destroy, this);
		this.#scene.events.off("destroy", this.destroy, this);
		this.#wrap.remove();
	}
};
// src/platform/renderer-options.ts
/** Edge on Android whose WebGL runs on ANGLE's Vulkan backend: its multisampled WebGL canvas shows black. */
function needsSingleSampledCanvas(device) {
	return isAndroidEdge(device.userAgent) && /\bvulkan\b/i.test(device.webglRenderer ?? "");
}
/** Edge on Android names itself `EdgA/`: only there is the WebGL renderer worth reading before the game starts. */
var isAndroidEdge = (userAgent) => /\bEdgA\//.test(userAgent);
function rendererOptionsOf(search, device = null, renderScale = 1) {
	const params = new URLSearchParams(search);
	const flags = new Set((params.get("gl") ?? "").split(",").map((flag) => flag.trim()));
	const singleSampled = flags.has("noaa") || !flags.has("aa") && (device !== null && needsSingleSampledCanvas(device) || renderScale >= 2);
	const asked = params.get("renderer");
	return {
		canvas: asked === "canvas",
		...asked === "webgl" ? { webgl: true } : {},
		...flags.has("alpha") ? { transparent: true } : {},
		...flags.has("preserve") ? { preserveDrawingBuffer: true } : {},
		...singleSampled ? { antialiasGL: false } : {},
		...flags.has("lowpower") ? { powerPreference: "low-power" } : {}
	};
}
/** The renderer type to ask Phaser for: what a link asked for, else `auto` (WebGL, or Canvas where there is none). */
function rendererTypeOf(options) {
	return options.canvas ? "canvas" : options.webgl ? "webgl" : "auto";
}
/** True when Phaser picked Canvas by itself: the browser had no WebGL and no link asked for Canvas. */
function fellBackToCanvas(options, pickedCanvas) {
	return pickedCanvas && !options.canvas;
}
/** Whether this run fell back to Canvas: set once by `main.ts` at boot, read by Title's notice (`scenes/renderer-notice.ts`). */
var fellBack = false;
function setCanvasFallback(on) {
	fellBack = on;
}
function canvasFallbackInUse() {
	return fellBack;
}
// src/view/webgl-help.ts
/**
* How to turn WebGL back on, for the browser the player is in.
*
* A browser with WebGL switched off (a Discord report: Firefox 157 on Windows, "Cannot create WebGL context, aborting.",
* while Opera on the same PC was fine) now plays on Phaser's Canvas renderer instead (`main.ts`,
* `platform/renderer-options.ts`). Canvas draws on the CPU at 1x, so the game says once why it may run slower and look
* softer, with these steps (`scenes/renderer-notice.ts`); the startup failure panel lists them too, for the rare
* browser where Canvas fails as well (`ui/startup-watchdog.ts`).
*
* The usual causes in Firefox are hardware acceleration being off, `webgl.disabled` set in about:config, a graphics
* driver on Firefox's blocklist (about:support > Graphics shows it), or a hardened fork that ships with WebGL off.
* Chromium browsers turn WebGL off with graphics acceleration, and their GPU page names the reason.
*/
/** The browser family by its user agent. Every browser on iOS is Safari underneath, so it gets Safari's steps. */
function browserFamilyOf(userAgent) {
	if (/\b(iPhone|iPad|iPod)\b/.test(userAgent)) return "safari";
	if (/\bFirefox\//.test(userAgent)) return /\bAndroid\b/.test(userAgent) ? "other" : "firefox";
	if (/\bOPR\//.test(userAgent)) return "opera";
	if (/\bEdg\//.test(userAgent)) return "edge";
	if (/\b(Chrome|Chromium)\//.test(userAgent)) return "chrome";
	if (/\bSafari\//.test(userAgent) && /\bVersion\//.test(userAgent)) return "safari";
	return "other";
}
/** The Chromium browsers' GPU page, which says whether WebGL is on and why not. */
var GPU_PAGE = {
	chrome: "chrome://gpu",
	edge: "edge://gpu",
	opera: "opera://gpu"
};
var STEPS = {
	firefox: [
		"webglHelp.firefox.acceleration",
		"webglHelp.firefox.disabled",
		"webglHelp.firefox.blocklist"
	],
	chromium: [
		"webglHelp.chromium.acceleration",
		"webglHelp.chromium.gpuPage",
		"webglHelp.driver"
	],
	safari: ["webglHelp.safari.update", "webglHelp.otherBrowser"],
	other: [
		"webglHelp.other.acceleration",
		"webglHelp.driver",
		"webglHelp.otherBrowser"
	]
};
/** The steps, in order, in the player's language. */
function webglHelpSteps(userAgent) {
	const family = browserFamilyOf(userAgent);
	if (family === "chrome" || family === "edge" || family === "opera") return STEPS.chromium.map((key) => t(key, { gpuPage: GPU_PAGE[family] }));
	return STEPS[family].map((key) => t(key));
}
/** The steps as numbered lines, for a text block. */
function webglHelpText(userAgent) {
	return webglHelpSteps(userAgent).map((step, i) => `${i + 1}. ${step}`).join("\n");
}
/** Remembered once the player has closed the notice, so it is shown once on a device. */
var RENDERER_NOTICE_SEEN_KEY = "mc-canvas-fallback-seen";
function rendererNoticeSeen(storage) {
	try {
		return storage?.getItem(RENDERER_NOTICE_SEEN_KEY) === "1";
	} catch {
		return false;
	}
}
function markRendererNoticeSeen(storage) {
	try {
		storage?.setItem(RENDERER_NOTICE_SEEN_KEY, "1");
	} catch {}
}
/** The notice is due when the game fell back to Canvas by itself and the player has not closed it on this device. */
function rendererNoticeDue(canvasFallback, seen) {
	return canvasFallback && !seen;
}
// src/scenes/renderer-notice-launch.ts
/** How often the launch checks whether the overlay is up, and how long it waits before giving Title back anyway. */
var CHECK_MS = 50;
var GIVE_UP_MS = 15e3;
var pending = false;
/** False once a launch has been given up (timed out, or Title left first): the overlay stops itself if it still starts. */
var wanted = false;
/** Read by the overlay as it starts: a late start, after the launch was given up, closes at once. */
function rendererNoticeWanted() {
	return wanted;
}
/** True between the launch and the overlay coming up: Title's keys and pad are held. */
function rendererNoticePending() {
	return pending;
}
function storage() {
	try {
		return globalThis.localStorage ?? null;
	} catch {
		return null;
	}
}
/** True when the notice is up (or on its way), so Title leaves its other one-time questions for later. */
function maybeShowRendererNotice(scene) {
	const manager = scene.scene.manager;
	if (pending || manager.isActive(SCENES.rendererNotice)) return true;
	if (!rendererNoticeDue(canvasFallbackInUse(), rendererNoticeSeen(storage()))) return false;
	pending = true;
	wanted = true;
	scene.input.enabled = false;
	const release = () => {
		pending = false;
		if (!manager.isActive(SCENES.rendererNotice)) wanted = false;
		timer.remove(false);
		if (scene.sys.isActive()) scene.input.enabled = true;
	};
	const started = scene.time.now;
	const timer = scene.time.addEvent({
		delay: CHECK_MS,
		loop: true,
		callback: () => {
			if (manager.isActive(SCENES.rendererNotice)) release();
			else if (scene.time.now - started > GIVE_UP_MS) release();
		}
	});
	scene.events.once("shutdown", () => {
		timer.remove(false);
		if (!pending && manager.isActive(SCENES.rendererNotice)) return;
		pending = false;
		wanted = false;
		manager.stop(SCENES.rendererNotice);
	});
	(sceneLoader()?.load(SCENES.rendererNotice) ?? Promise.resolve()).then(() => {
		if (wanted && pending && scene.sys.isActive()) scene.scene.launch(SCENES.rendererNotice);
	}, () => {
		if (pending) release();
	});
	return true;
}
// src/scenes/board/input.ts
/** One hold machine per binding, shared by its keyboard and pad paths so the first input to press owns the hold. */
var inspectHolds = /* @__PURE__ */ new WeakMap();
function splitsInspect(binding) {
	return binding.onInspectZoom !== void 0 && binding.zoomEnabled?.() !== false;
}
function inspectHoldOf(scene, binding) {
	let hold = inspectHolds.get(binding);
	if (hold) return hold;
	hold = createInspectHold();
	inspectHolds.set(binding, hold);
	const machine = hold;
	const owns = () => binding.blocked() || inputOwnedElsewhere(scene) || scene.input.enabled === false || scene.input.keyboard?.enabled === false;
	const onUpdate = () => {
		if (owns()) {
			if (machine.cancel() === "close") binding.onInspectZoom?.(false);
			return;
		}
		if (machine.poll(scene.time.now) === "zoom") binding.onInspectZoom?.(true);
	};
	const onLost = () => {
		if (machine.cancel() === "close") binding.onInspectZoom?.(false);
	};
	scene.events.on("update", onUpdate);
	scene.game.events.on("blur", onLost);
	scene.events.once("shutdown", () => {
		scene.events.off("update", onUpdate);
		scene.game.events.off("blur", onLost);
		onLost();
		inspectHolds.delete(binding);
	});
	return hold;
}
/** An Inspect release from `source`: a tap inspects (unless something now owns input), a released hold closes the zoom. */
function releaseInspect(scene, binding, source) {
	const result = inspectHoldOf(scene, binding).release(source, scene.time.now);
	if (result === "close") binding.onInspectZoom?.(false);
	else if (result === "inspect" && !binding.blocked() && !inputOwnedElsewhere(scene)) binding.onIntent("inspect");
}
/**
* Keyboard navigation.
*
* Tab and Shift+Tab walk `focusOrder`, the arrows move to the nearest stop in
* their direction (`view/spatial-nav.ts`), Select (Space or Enter, the hand's own key) acts on what is
* focused, Inspect (E / O) inspects it, and Back (Q / U, Escape) backs out of a mode. WASD or IJKL move like the arrows. A canvas has no focus of
* its own, so all of this is ours to state — including the visible ring,
* which is the selection ring drawn static rather than pulsing (a pulse means
* "the board is waiting for you", and focus is not a prompt).
*/
/**
* True while device sync's conflict prompt is up and `scene` is not it: the prompt owns the keyboard and the pad
* (it is a question the sync is waiting on), so every other screen's keys and buttons are held, whatever its own
* `blocked` says. Every route and the Board bind through `bindKeyboard` / `bindGamepad`, so this is the one place.
* The achievement popup's opened list owns them the same way (its A / Start / B must not also reach the screen under it).
*/
function conflictPromptOwnsInput(scene) {
	const manager = scene.scene.manager;
	const key = scene.scene.key;
	if (key !== SCENES.achievementToast && (manager.getScene?.(SCENES.achievementToast))?.listHeld === true) return true;
	if (key !== SCENES.syncConflict && manager.isActive(SCENES.syncConflict) === true) return true;
	if (key === SCENES.syncSetupPrompt || key === SCENES.syncData || key === SCENES.syncConflict) return false;
	if (key === SCENES.globalStatsPrompt) return false;
	if (key === SCENES.rendererNotice) return false;
	if (rendererNoticePending()) return true;
	return manager.isActive(SCENES.syncSetupPrompt) === true || manager.isActive(SCENES.globalStatsPrompt) === true || manager.isActive(SCENES.rendererNotice) === true;
}
/**
* The one answer to "does this scene take keyboard and pad input right now?", read by every binding (the Board's, every
* route's, the extra keys'): no when the sync prompt owns input (`conflictPromptOwnsInput`) or when a scene drawn above it
* takes its input away (`sceneInputCovered`, the same policy the DOM guard and `aria-hidden` read; chrome scenes are the
* exception). A pop-up therefore never needs to name the scenes under it, and one that omits `silence` still holds them.
*/
function inputOwnedElsewhere(scene) {
	const passes = scene.sys?.settings?.key === SCENES.board ? BOARD_INPUT_PASSES : void 0;
	return conflictPromptOwnsInput(scene) || sceneInputCovered(scene, passes);
}
/**
* Scenes the Board takes input under: the replay transport is a bar over the action bar's place, and a replay paused to
* look around the table hands the keys and the pad back to the table (`BoardScene`'s `binding.blocked`, #735).
*/
var BOARD_INPUT_PASSES = /* @__PURE__ */ new Set([SCENES.replayTransport]);
/** The keyboard hand in use now, read live so a change on the Controls screen applies without a restart. */
function currentKeyboardHand() {
	return appSession().settings.keyboardHand;
}
function bindKeyboard(scene, binding) {
	const keyboard = scene.input.keyboard;
	if (!keyboard) return;
	const firstDelivery = eventOnce();
	const firstRelease = eventOnce();
	if (binding.onInspectZoom) inspectHoldOf(scene, binding);
	let inspectKey = null;
	keyboard.on("keyup", (event) => {
		if (!binding.onInspectZoom || !firstRelease(event)) return;
		if (inspectKey !== null && event.code === inspectKey) inspectKey = null;
		else if (navIntentOf(event, currentKeyboardHand()) !== "inspect") return;
		releaseInspect(scene, binding, "key");
	});
	keyboard.on("keydown", (event) => {
		if (!firstDelivery(event)) return;
		if (binding.blocked() || inputOwnedElsewhere(scene)) return;
		if (typingInTextField(event)) return;
		const intent = navIntentOf(event, currentKeyboardHand());
		if (intent === null) return;
		if (intent === "cancel" && event.repeat) return;
		if (intent !== "cancel" && intent !== "inspect" && intent !== "toggleGuide") event.preventDefault();
		if (intent === "inspect" && splitsInspect(binding)) {
			if (inspectHoldOf(scene, binding).press("key", scene.time.now)) inspectKey = event.code;
			return;
		}
		if ((intent === "inspect" || intent === "activate") && event.repeat) return;
		binding.onIntent(intent, "key");
	});
}
/**
* The guide / Steam / PS button is held: the pad is in the middle of a system chord (Steam + X opens the Steam Deck's
* on-screen keyboard, Guide + X on a pad under Steam), so nothing it presses meanwhile belongs to the game
* (`docs/controller-support.md`, owner decision 7). The button itself is never bound.
*/
function systemChordHeld(pad) {
	return pad.buttons[GAMEPAD_BUTTON.home]?.pressed === true;
}
var DPAD_DIRECTION = [
	[GAMEPAD_BUTTON.dpadUp, "up"],
	[GAMEPAD_BUTTON.dpadDown, "down"],
	[GAMEPAD_BUTTON.dpadLeft, "left"],
	[GAMEPAD_BUTTON.dpadRight, "right"]
];
var DPAD_INDICES = new Set(DPAD_DIRECTION.map(([index]) => index));
/**
* Gamepad navigation, over the same route the keyboard walks.
*
* `phaser4-rex-plugins` is the widget layer's concern, not input's — this is
* Phaser's own built-in gamepad plugin (`main.ts` turns it on; it is off by
* default). `gamepadIntentFor` (`view/gamepad.ts`) is the only thing that
* knows a button index means "next" or "cancel"; this only listens and
* forwards, exactly as `bindKeyboard` does for the keyboard's own keys.
*
* Two paths, because Phaser's `down` event fires once per press and knows nothing of a held button or a leaning
* stick. Every button but the D-pad is a single press from `down`. The D-pad and the left stick are polled each frame
* (the scene's update event) through `view/pad-repeat.ts`, which owns the deadzone, the hysteresis and the hold-to-
* repeat timing, so a held direction walks the focus and the D-pad and stick share one repeater. The right stick
* scrolls through `binding.onScroll`. Everything, repeat and scroll included, is held while `blocked()` or the sync
* conflict prompt owns input, and a direction held when that begins does not repeat when it ends.
*
* Only pads in the "standard" button order are used (`view/pad-mapping.ts`, which counts Android's unmapped pads as
* standard); any other is logged once and ignored, since the intent table is positional and a guess at an unknown
* layout would press the wrong things.
*/
function bindGamepad(scene, binding) {
	const gamepad = scene.input.gamepad;
	if (!gamepad) return;
	const identityOf = (pad) => padIdentityOf(pad.id);
	const ignored = /* @__PURE__ */ new Set();
	const usable = (pad) => {
		const mapping = pad.pad?.mapping;
		if (padLayoutUsableHere(mapping)) return true;
		if (!ignored.has(pad.id)) {
			ignored.add(pad.id);
			console.info(`Gamepad "${pad.id}" reports mapping "${mapping}", not "standard"; ignoring it.`);
		}
		return false;
	};
	const held = () => binding.blocked() || inputOwnedElsewhere(scene) || scene.input.enabled === false || scene.input.keyboard?.enabled === false;
	const triggers = /* @__PURE__ */ new Map();
	const rawTrigger = (pad, index) => {
		const own = triggerPull((globalThis.navigator?.getGamepads?.()?.[pad.index] ?? pad.pad)?.buttons?.[index]);
		return own > 0 ? own : triggerPull(pad.buttons[index]);
	};
	const readTriggers = (pad) => {
		const next = triggerHoldAfter(triggers.get(pad.index) ?? NO_TRIGGERS, rawTrigger(pad, TRIGGER_BUTTONS.lt), rawTrigger(pad, TRIGGER_BUTTONS.rt));
		triggers.set(pad.index, next);
		return next;
	};
	let reportedLayer = null;
	/** The layer any usable pad holds now (the first pulled wins, across pads), reported through `onLayer` on change. */
	const syncLayer = (blocked) => {
		const holds = [];
		for (const pad of gamepad.gamepads) {
			if (!pad?.connected || !usable(pad) || systemChordHeld(pad)) continue;
			holds.push(readTriggers(pad));
		}
		const layer = blocked ? null : layerOfHolds(holds, reportedLayer);
		if (layer !== reportedLayer) {
			reportedLayer = layer;
			binding.onLayer?.(layer);
		}
		return layer;
	};
	if (binding.onInspectZoom) inspectHoldOf(scene, binding);
	const bumperHold = createBumperHold();
	const dropBumper = () => {
		if (bumperHold.cancel()) binding.onBumper?.(null);
	};
	const meaningOfButton = (pad, button) => {
		const settings = appSession().settings;
		const identity = identityOf(pad);
		const swap = usesNintendoSwap(resolvePadFamily(settings.padGlyphFamily, identity), settings.nintendoLayout, identity);
		return physicalIndexOf(button.index, swap);
	};
	const viewHold = createHoldTap();
	const VIEW_BUTTON = 8;
	const pressGuard = createPressGuard();
	const liveDown = () => {
		const down = [];
		for (const live of navigator.getGamepads?.() ?? []) live?.buttons.forEach((button, index) => {
			if (button.pressed) down.push(index);
		});
		return down;
	};
	gamepad.on("down", (pad, button) => {
		if (!usable(pad)) return;
		const identity = identityOf(pad);
		notePadInput(identity);
		if (systemChordHeld(pad)) return;
		if (DPAD_INDICES.has(button.index)) return;
		const frame = scene.game.loop.frame;
		if (held()) {
			pressGuard.noteHeld(frame, liveDown());
			return;
		}
		if (!pressGuard.allows(frame, button.index)) return;
		const settings = appSession().settings;
		const swap = usesNintendoSwap(resolvePadFamily(settings.padGlyphFamily, identity), settings.nintendoLayout, identity);
		const meaning = physicalIndexOf(button.index, swap);
		if (binding.onViewTap && meaning === VIEW_BUTTON) {
			viewHold.press(scene.time.now);
			return;
		}
		if (binding.onLayerPress && isLayerButton(meaning)) {
			const layer = syncLayer(false);
			if (layer !== null) {
				bumperHold.markUsed();
				if (binding.onLayerPress(layer, meaning) !== false) return;
			}
		}
		if (bumperHold.held() !== null && meaning >= 0 && meaning <= 3) {
			const modifier = bumperHold.face();
			if (modifier !== null) binding.onBumperPick?.(modifier, meaning);
			return;
		}
		if (binding.pickModifiers?.()) {
			const bumper = pickBumperOf(meaning);
			if (bumper !== null && binding.pickModifiers(bumper)) {
				if (bumperHold.press(pad.index, meaning, bumper, scene.time.now) === "held") binding.onBumper?.(bumper);
				return;
			}
		}
		const intent = gamepadIntentFor(meaning);
		if (intent === "inspect" && splitsInspect(binding)) {
			inspectHoldOf(scene, binding).press("pad", scene.time.now);
			return;
		}
		if (intent) binding.onIntent(intent);
	});
	gamepad.on("up", (pad, button) => {
		if (bumperHold.held() !== null) {
			const meaning = meaningOfButton(pad, button);
			const pickOpen = binding.pickOpen ? binding.pickOpen() : binding.pickModifiers?.() === true;
			const result = bumperHold.release(pad.index, meaning, scene.time.now, pickOpen);
			if (result.released) {
				binding.onBumper?.(null);
				const tapped = result.tap && !held() ? gamepadIntentFor(meaning) : null;
				if (tapped) binding.onIntent(tapped);
			}
		}
		if (binding.onInspectZoom && usable(pad) && !DPAD_INDICES.has(button.index)) {
			const settings = appSession().settings;
			const identity = identityOf(pad);
			const swap = usesNintendoSwap(resolvePadFamily(settings.padGlyphFamily, identity), settings.nintendoLayout, identity);
			if (gamepadIntentFor(physicalIndexOf(button.index, swap)) === "inspect") releaseInspect(scene, binding, "pad");
		}
		if (!binding.onViewTap || button.index !== VIEW_BUTTON || !usable(pad)) return;
		if (viewHold.release(scene.time.now) === "tap" && !held()) binding.onViewTap();
	});
	const repeater = createPadRepeater();
	const leftSticks = /* @__PURE__ */ new Map();
	const onUpdate = (time, delta) => {
		let direction = null;
		let scroll = null;
		let lean = null;
		for (const pad of gamepad.gamepads) {
			if (!pad?.connected || !usable(pad)) continue;
			const identity = identityOf(pad);
			if (systemChordHeld(pad)) {
				notePadInput(identity);
				continue;
			}
			let touched = false;
			for (const [index, dir] of DPAD_DIRECTION) if (pad.buttons[index]?.pressed) {
				direction ??= dir;
				touched = true;
			}
			const stick = stickDirection(pad.axes[GAMEPAD_AXIS.leftX]?.getValue() ?? 0, pad.axes[GAMEPAD_AXIS.leftY]?.getValue() ?? 0, leftSticks.get(pad.index) ?? null);
			leftSticks.set(pad.index, stick);
			if (stick !== null) {
				lean ??= stick;
				touched = true;
			}
			const rightX = pad.axes[GAMEPAD_AXIS.rightX]?.getValue() ?? 0;
			const rightY = pad.axes[GAMEPAD_AXIS.rightY]?.getValue() ?? 0;
			const scrolled = rightStickReadable(pad.pad?.mapping) ? scrollDelta(rightX, rightY, delta) : null;
			if (scrolled !== null) {
				scroll ??= scrolled;
				touched = true;
			}
			if (touched) notePadInput(identity);
		}
		const blocked = held();
		if (blocked) {
			pressGuard.noteHeld(scene.game.loop.frame, liveDown());
			dropBumper();
		}
		if (binding.onLayer || binding.onLayerPress) syncLayer(blocked);
		if (binding.onViewTap) {
			if (blocked) viewHold.cancel();
			else if (viewHold.poll(scene.time.now) === "hold") binding.onIntent("view");
		}
		const fire = repeater.update(direction ?? lean, time, !blocked);
		if (fire) binding.onIntent(fire);
		if (scroll && !blocked) binding.onScroll?.(scroll.dx, scroll.dy, delta);
	};
	scene.events.on("update", onUpdate);
	scene.events.once("shutdown", () => scene.events.off("update", onUpdate));
}
export { cancelPressesWithin as A, keyboardInset as C, zoomPlacement as D, zoomCardOf as E, onTap as M, nextAbilityPage as O, uiLayer as S, sceneOpen as T, ringZIndex as _, maybeShowRendererNotice as a, claimTab as b, webglHelpText as c, rendererOptionsOf as d, rendererTypeOf as f, resyncLiveRegions as g, renderNow as h, inputOwnedElsewhere as i, onHold as j, eventOnce as k, fellBackToCanvas as l, DomRegion as m, bindKeyboard as n, rendererNoticeWanted as o, setCanvasFallback as p, currentKeyboardHand as r, markRendererNoticeSeen as s, bindGamepad as t, isAndroidEdge as u, sceneInputCovered as v, ActivationGate as w, setUiLayerDesktop as x, sceneLayerState as y };
