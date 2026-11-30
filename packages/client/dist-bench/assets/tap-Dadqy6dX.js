import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
/** True when a release at `to` is close enough to the press at `from` to still be a tap. */
function withinTapSlop(from, to) {
	return Math.hypot(to.x - from.x, to.y - from.y) <= 10;
}
/**
* Whether a pointer-up counts as a click, for a control that might have just
* appeared under an already-down pointer.
*
* The bug this exists to prevent: the Inspect sheet (and any other overlay
* launched from a right-click or a press-and-hold, `board/tap-target.ts`,
* `ui/widgets.ts`'s `McCardTile`, `scenes/choice.ts`'s option rows) is drawn
* *while the opening gesture's pointer is still down* — a right-click fires
* on `pointerdown`, and a hold fires from a timer while the finger or button
* is still down. The sheet's buttons are new Phaser game objects created at
* whatever screen position the pointer happens to be. Phaser hit-tests the
* matching `pointerup` against whatever is under the pointer *right now*, not
* whatever was under it when the gesture began — so the very release that
* opened the sheet can also register as a click on a button that only exists
* because the sheet just opened, e.g. playing a hand card the player only
* meant to inspect.
*
* A `PressArm` fixes this the way a real button does: a click is a
* pointer-down *and* a pointer-up, both observed by this control. A button
* that appears mid-gesture never sees the down half of that gesture (it
* wasn't there yet), so its first `up()` is correctly not a click. A normal
* click that begins after the control exists sees both halves and fires
* normally — including a fresh click on the very sheet that just opened.
*
* Framework-free on purpose, so it can be tested without a canvas or a
* Phaser scene; every pointer-driven control drives one instance from its own
* pointerdown/pointerup/pointerout(or leave) handlers.
*
* **Tap slop.** A control that also passes the pointer's position to `down`
* and `up` only counts a release within `TAP_SLOP_PX` of where the press
* began. A touch pointer rarely fires `pointerout` mid-swipe, so without this
* a finger scrolling the screen that happened to start and lift on the same
* control read as a tap on it (reported 2026-09-30: the phone's Scenario
* stages bar opened at the end of a scroll).
*/
var PressArm = class {
	#down = false;
	#at = null;
	/** Call from the control's own `pointerdown`, with the pointer's position to enforce the tap slop. */
	down(x, y) {
		this.#down = true;
		this.#at = x !== void 0 && y !== void 0 ? {
			x,
			y
		} : null;
	}
	/**
	* Call from the control's own `pointerout` (mouse) or an equivalent
	* "the press left without releasing here" signal. A press that wanders off
	* the control and comes back must not count as a click on release.
	*/
	cancel() {
		this.#down = false;
	}
	/**
	* Call from the control's own `pointerup`. Returns whether this pointer-up
	* completes a click, i.e. whether `down()` was called for this same press
	* and not since cancelled or already consumed.
	*/
	up(x, y) {
		const at = this.#at;
		const clicked = this.#down && (!at || x === void 0 || y === void 0 || withinTapSlop(at, {
			x,
			y
		}));
		this.#down = false;
		this.#at = null;
		return clicked;
	}
};
/**
* Judges a press by where it went down and came up, not by which game object instance existed at each moment.
*
* The bug it exists to prevent: a redraw (a hover, a store update, a resize) destroys and recreates every zone, and
* Phaser does not hit-test a zone created this frame until the next one. A tap that straddles a redraw therefore
* reaches a destroyed zone on the way down or no zone on the way up, and is lost, whether the redraw came after the
* touch began or in the very frame before it. A control is its place and its name, so a gesture is a tap on control
* X when the pointer went down over X and came up over X, within the tap slop (a touch) and a time limit, whatever
* zones came and went in between. Framework-free: the caller resolves "what is under this point" from its own
* registry of controls (`ui/tap.ts`) and passes the answer in.
*
* What it will not do: complete a press that began on another control or another screen (the up resolves to a
* different id, or to none), a press that began over a foreign object, a touch that strayed past the slop (a scroll),
* a mouse that left the control and came back, or a tap an object handler already completed (`markFired`).
*/
var TapTracker = class {
	#gestures = /* @__PURE__ */ new Map();
	/**
	* A pointer went down at `from`. `stamp` is the pointer's own record of that press (Phaser's `pointer.downTime`):
	* a scene that did not see a later press (another scene's overlay took it) must not let its older gesture be
	* completed by that press's release.
	*/
	down(pointerId, target, from, now, touch, stamp = 0) {
		this.#gestures.set(pointerId, {
			target,
			from,
			at: now,
			touch,
			stamp,
			cancelled: false,
			fired: false
		});
	}
	/**
	* The pointer moved while down. A touch past the slop is a scroll; a mouse that is no longer over the control it
	* pressed has left it (`PressArm.cancel`'s rule), even if it returns.
	*/
	move(pointerId, at, here) {
		const gesture = this.#gestures.get(pointerId);
		if (!gesture || gesture.cancelled) return;
		if (gesture.touch ? !withinTapSlop(gesture.from, at) : here.id !== gesture.target.id || here.foreign) gesture.cancelled = true;
	}
	/** An object handler completed this pointer's tap itself, so the up must not complete it again. */
	markFired(pointerId) {
		const gesture = this.#gestures.get(pointerId);
		if (gesture) gesture.fired = true;
	}
	/** The pointer came up at `at`. Returns the id of the control to press, or null when this gesture is no tap on one. */
	up(pointerId, target, at, now, stamp = 0) {
		const gesture = this.#gestures.get(pointerId);
		this.#gestures.delete(pointerId);
		if (!gesture || gesture.cancelled || gesture.fired || gesture.stamp !== stamp) return null;
		if (gesture.target.foreign || target.foreign) return null;
		if (gesture.target.id === null || target.id !== gesture.target.id) return null;
		if (now - gesture.at > 1500) return null;
		if (gesture.touch && !withinTapSlop(gesture.from, at)) return null;
		return target.id;
	}
	/** Forget a pointer's gesture without completing it. */
	cancel(pointerId) {
		this.#gestures.delete(pointerId);
	}
};
/**
* Whether a DOM event is the mouse press a touch screen sends after a touch (Chrome's `sourceCapabilities.firesTouchEvents`). When a
* panel took the touch, the canvas below only hears this echo, and a control the tap just opened (a sheet's button under the
* finger) must not take it as a press of its own.
*/
function isTouchEcho(event) {
	const e = event;
	return e?.type?.startsWith("mouse") === true && e.sourceCapabilities?.firesTouchEvents === true;
}
// src/view/draw-order.ts
/**
* Draw order from a game object's index path (Phaser's `getIndexList()`: its index in the scene's display list, then
* in each container down to the object). Of two paths, the one drawn later is on top.
*/
/** Whether the object at path `a` is drawn above the one at `b`. Equal paths are not above each other. */
function drawnAbove(a, b) {
	const shared = Math.min(a.length, b.length);
	for (let i = 0; i < shared; i++) if (a[i] !== b[i]) return a[i] > b[i];
	return a.length > b.length;
}
// src/ui/tap.ts
/**
* `onTap`: a plain zone's tap, for the controls that aren't a `McButton` but still need `McButton`'s own guard —
* a press and a release both seen by this zone, within the tap slop (`view/press-arm.ts`). A bare `pointerup`
* listener fires for any release over the zone, including the end of a scroll that merely lifted there.
*
* Every tap control (this, `McButton`, a row tap zone) also registers with its scene's tap router below, which is
* what keeps a tap that straddles a redraw: a control is judged by where the press went down and came up, not by
* which zone instance existed at each moment.
*/
var SceneTaps = class {
	entries = [];
	tracker = new TapTracker();
	/** Screen areas that hide every control registered before them (`setTapOccluders`). */
	occluders = [];
	#scene;
	#stop;
	constructor(scene) {
		this.#scene = scene;
		const input = scene.input;
		const onDown = (pointer, over) => {
			if (isTouchEcho(pointer.event)) return;
			this.tracker.down(pointer.id, this.#target(pointer, over), {
				x: pointer.x,
				y: pointer.y
			}, pointer.downTime, pointer.wasTouch, pointer.downTime);
		};
		const onMove = (pointer) => {
			if (pointer.isDown) this.tracker.move(pointer.id, {
				x: pointer.x,
				y: pointer.y
			}, this.#target(pointer, null));
		};
		const onUp = (pointer, over) => {
			const id = this.tracker.up(pointer.id, this.#target(pointer, over), {
				x: pointer.x,
				y: pointer.y
			}, pointer.upTime, pointer.downTime);
			if (id === null) return;
			this.#entryAt(pointer.x, pointer.y, id)?.fire(pointer);
		};
		const onOutside = (pointer) => this.tracker.cancel(pointer.id);
		input.on(__webpack_exports__default.Input.Events.POINTER_DOWN, onDown);
		input.on(__webpack_exports__default.Input.Events.POINTER_MOVE, onMove);
		input.on(__webpack_exports__default.Input.Events.POINTER_UP, onUp);
		input.on(__webpack_exports__default.Input.Events.POINTER_UP_OUTSIDE, onOutside);
		this.#stop = () => {
			input.off(__webpack_exports__default.Input.Events.POINTER_DOWN, onDown);
			input.off(__webpack_exports__default.Input.Events.POINTER_MOVE, onMove);
			input.off(__webpack_exports__default.Input.Events.POINTER_UP, onUp);
			input.off(__webpack_exports__default.Input.Events.POINTER_UP_OUTSIDE, onOutside);
		};
	}
	stop() {
		this.#stop();
	}
	/** What is under the pointer: the topmost live tap control by its own rect, and whether another object took the hit. */
	#target(pointer, over) {
		const top = over?.[0];
		const foreign = top !== void 0 && !this.entries.some((entry) => entry.zone === top);
		if (this.#coveredAbove(pointer.x, pointer.y)) return {
			id: null,
			foreign
		};
		const entry = this.#entryAt(pointer.x, pointer.y, null);
		return {
			id: entry ? entry.id() : null,
			foreign
		};
	}
	/** Another active scene drawn above this one has a control at the point: it owns the press. */
	#coveredAbove(x, y) {
		const scenes = this.#scene.sys.game.scene.getScenes(true);
		const index = scenes.indexOf(this.#scene);
		for (const above of scenes.slice(index + 1)) {
			const taps = ROUTERS.get(above);
			if (taps && taps.#entryAt(x, y, null)) return true;
		}
		return false;
	}
	/**
	* The control drawn on top at the point. Registration order usually is draw order, but not always: a comic page's
	* tap-to-turn zone covers the whole page, header included, and is registered after SKIP and then sent to the back.
	* Picking by registration alone handed a SKIP press that straddled a redraw to the page, which turned it (#452).
	*/
	#entryAt(x, y, id) {
		this.#scene.sys.displayList.depthSort();
		let best;
		for (let i = this.entries.length - 1; i >= 0; i--) {
			const entry = this.#entryHit(i, x, y, id);
			if (!entry) continue;
			const order = entry.zone.getIndexList();
			if (!best || drawnAbove(order, best.order)) best = {
				entry,
				order
			};
		}
		return best?.entry;
	}
	/** The entry at `i` when it is usable, has `id` (if given), is not occluded, and covers the point. */
	#entryHit(i, x, y, id) {
		const entry = this.entries[i];
		if (!usable(entry.zone)) return void 0;
		if (id !== null && entry.id() !== id) return void 0;
		if (this.occluders.some((o) => i < o.after && x >= o.rect.x && x <= o.rect.x + o.rect.width && y >= o.rect.y && y <= o.rect.y + o.rect.height)) return void 0;
		const rect = hitRect(entry.zone);
		return x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height ? entry : void 0;
	}
};
var ROUTERS = /* @__PURE__ */ new WeakMap();
/** A zone that can take a press right now: alive, interactive and not hidden under an invisible parent. */
function usable(zone) {
	if (!zone.active || !zone.input?.enabled) return false;
	for (let o = zone; o; o = o.parentContainer) if (!o.active || o.visible === false) return false;
	return true;
}
/** The zone's rectangle on screen, through any container it sits in (a scrolling list's row layer moves it). */
function worldRect(zone) {
	const m = zone.getWorldTransformMatrix();
	const width = zone.width * Math.abs(m.scaleX);
	const height = zone.height * Math.abs(m.scaleY);
	return {
		x: m.tx - zone.originX * width,
		y: m.ty - zone.originY * height,
		width,
		height
	};
}
/**
* The part of the zone that takes a press, on screen: its rectangular hit area, which a scroll region crops to the
* part of a row still showing (`ui/scroll-clip.ts`'s `clipToViewport`), else the whole zone.
*/
function hitRect(zone) {
	const rect = worldRect(zone);
	const area = zone.input?.hitArea;
	if (!area || typeof area.x !== "number" || typeof area.y !== "number" || !zone.width || !zone.height) return rect;
	if (typeof area.width !== "number" || typeof area.height !== "number") return rect;
	const sx = rect.width / zone.width;
	const sy = rect.height / zone.height;
	return {
		x: rect.x + area.x * sx,
		y: rect.y + area.y * sy,
		width: area.width * sx,
		height: area.height * sy
	};
}
/**
* Registers a tap control with its scene's router: a press that went down and came up over `id` completes
* through `fire` even when the zone that saw the press was rebuilt in between (or did not exist yet). `fire` must
* call `noteTapFired` when it presses, so the router never presses a second time for the same gesture.
*/
function registerTap(scene, zone, id, fire) {
	let taps = ROUTERS.get(scene);
	if (!taps) {
		taps = new SceneTaps(scene);
		const own = taps;
		ROUTERS.set(scene, own);
		scene.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			own.stop();
			if (ROUTERS.get(scene) === own) ROUTERS.delete(scene);
		});
	}
	const entry = {
		id,
		zone,
		fire
	};
	taps.entries.push(entry);
	const owner = taps;
	zone.once(__webpack_exports__default.GameObjects.Events.DESTROY, () => {
		const at = owner.entries.indexOf(entry);
		if (at >= 0) owner.entries.splice(at, 1);
	});
}
/**
* Hides the controls registered so far from a press inside `rects`: a scrolling table whose content runs under a
* pinned band (the chrome, the hand) has controls there that are drawn over by the band and must not hear a press
* through it. Controls registered after this call (the band's own) are unaffected. Replaces any earlier set; an empty
* list clears it. The Board calls it once per draw, after its scrolling zones and before its pinned ones.
*/
function setTapOccluders(scene, rects) {
	const taps = ROUTERS.get(scene);
	if (!taps) return;
	taps.occluders = rects.map((rect) => ({
		rect,
		after: taps.entries.length
	}));
}
/** An object handler pressed its control for this pointer's gesture: the router must not press it again. */
function noteTapFired(scene, pointer) {
	ROUTERS.get(scene)?.tracker.markFired(pointer.id);
}
/** The stable id of a control drawn at `rect` with `label`: where it is and what it says. */
function tapId(prefix, rect, label = "") {
	return `${prefix}:${Math.round(rect.x)},${Math.round(rect.y)},${Math.round(rect.width)},${Math.round(rect.height)}|${label}`;
}
function onTap(zone, activate, id) {
	const press = new PressArm();
	const scene = zone.scene;
	const fire = (pointer) => {
		noteTapFired(scene, pointer);
		activate(pointer);
	};
	zone.on("pointerdown", (pointer) => press.down(pointer.x, pointer.y));
	zone.on("pointerout", () => press.cancel());
	zone.on("pointerup", (pointer) => {
		if (press.up(pointer.x, pointer.y)) fire(pointer);
	});
	const fixed = id ?? tapId("tap", worldRect(zone));
	registerTap(scene, zone, () => fixed, fire);
}
export { tapId as a, setTapOccluders as i, onTap as n, PressArm as o, registerTap as r, withinTapSlop as s, noteTapFired as t };
