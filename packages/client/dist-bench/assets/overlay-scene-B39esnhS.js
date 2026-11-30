import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as bindTextFieldEscape } from "./text-field-escape-DFcB3uix.js";
import { A as cancelPressesWithin, h as renderNow, v as sceneInputCovered, w as ActivationGate } from "./input-DMPENlYx.js";
import { t as ControlGlyphs } from "./control-glyphs-DdiC6V3A.js";
import { a as focusStopsOf, f as mountElement, i as collectStops, n as ringMotion, r as bindStopFocus, t as domFocusRing } from "./dom-ring-DIjOu6gq.js";
import { t as SceneRender } from "./scene-render-h3VhiOX0.js";
import { n as onTap } from "./tap-Dadqy6dX.js";
import { n as anyPadButtonHeld } from "./press-guard-DRYt_260.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { m as motion } from "./tokens-73oS1jOt.js";
// src/scenes/overlay/silenced-input.ts
var WAIT_STEP_MS = 25;
var WAIT_STEPS = 40;
var holds = /* @__PURE__ */ new WeakMap();
var released = /* @__PURE__ */ new WeakSet();
var running = (scene) => !!scene?.input && (scene.sys.isActive() || scene.sys.isPaused());
function collect(from, spec) {
	if (typeof spec === "object" && !Array.isArray(spec)) {
		const { where } = spec;
		return from.scene.manager.getScenes(true).filter((scene) => scene !== from && running(scene) && where(scene));
	}
	return (typeof spec === "string" ? [spec] : spec).map((key) => from.scene.get(key)).filter(running);
}
/**
* Takes one lease on a scene's pointer and keyboard and turns them off. This is the only way anything switches a scene's
* input off or back on: a pop-up covering a scene, and a pop-up that is itself closing (`overlay-close.ts`), both hold a
* lease, so input comes back only when the last reason for it being off is gone and never because one of them let go.
*/
function lockInput(scene) {
	let hold = holds.get(scene);
	if (!hold) {
		hold = {
			leases: 0,
			pointer: scene.input?.enabled === true,
			keyboard: scene.input?.keyboard?.enabled === true
		};
		holds.set(scene, hold);
	}
	hold.leases += 1;
	if (scene.input) scene.input.enabled = false;
	if (scene.input?.keyboard) scene.input.keyboard.enabled = false;
	return { scene };
}
/** Whether any lease holds the scene's input off now. */
function inputLocked(scene) {
	return holds.has(scene);
}
/** Takes a lease on each chosen scene's pointer and keyboard and turns them off; hand the result to `releaseInput`. */
function silenceInput(from, spec) {
	return collect(from, spec).map(lockInput);
}
function restore(entries) {
	for (const lease of entries) {
		if (released.has(lease)) continue;
		released.add(lease);
		const { scene } = lease;
		const hold = holds.get(scene);
		if (!hold) continue;
		hold.leases -= 1;
		if (hold.leases > 0) continue;
		holds.delete(scene);
		if (!scene.sys.isActive() && !scene.sys.isPaused()) continue;
		if (hold.pointer && scene.input) scene.input.enabled = true;
		if (hold.keyboard && scene.input?.keyboard) scene.input.keyboard.enabled = true;
	}
}
/** Gives back what `silenceInput` took; with `holdForPad` only once no pad button is held. */
function releaseInput(entries, holdForPad = false, held = anyPadButtonHeld) {
	if (entries.length === 0) return;
	if (!holdForPad || !held()) {
		restore(entries);
		return;
	}
	let waited = 0;
	const wait = () => {
		waited += 1;
		if (held() && waited < WAIT_STEPS) {
			setTimeout(wait, WAIT_STEP_MS);
			return;
		}
		restore(entries);
	};
	setTimeout(wait, WAIT_STEP_MS);
}
// src/scenes/overlay/overlay-close.ts
/**
* The one close of every pop-up, sliding or not: once only, with the scene's pointer and keyboard off from that instant
* (as a lease, `silenced-input.ts`: the closing pop-up is one more reason its scene takes no input, never a writer of the
* flags), then the scene's stop, then the shutdown, then the release of that lease, and only then `after`. Phaser queues a
* scene stop until the scene manager next updates, so for that frame the scene is still active: a second close, a press or
* a route callback in it must find the pop-up already closing, and `after` (what the answer did: it may open another
* overlay, or start the game) must run when nothing of this pop-up still holds the opener's input.
*
* A sliding pop-up supplies only its animation (`animate`): it calls `done` when the exit has played (at once under reduced
* motion), and `cancel` takes the exit back. A scene stopped from outside mid-exit still runs `after`, once, at its
* shutdown.
*/
var SHUTDOWN = "shutdown";
var OverlayClose = class {
	#scene;
	#closing = false;
	/** Which close is current: a listener or an animation of an earlier, cancelled one does nothing. */
	#turn = 0;
	#after = null;
	#lease = null;
	constructor(scene) {
		this.#scene = scene;
	}
	/** True from the first `close`: the pop-up takes no answer. */
	get closing() {
		return this.#closing;
	}
	/** The scene is open again (it was created anew): a close counts once more. */
	reset() {
		this.#closing = false;
		this.#turn += 1;
		this.#after = null;
		this.#lease = null;
	}
	/**
	* Disarms the scene and stops it (after `animate`, when given); `after` runs once, after the shutdown and the release of
	* this pop-up's own lease. Returns false for a close already under way.
	*/
	close(after, animate) {
		if (this.#closing) return false;
		this.#closing = true;
		const turn = ++this.#turn;
		this.#after = after ?? null;
		const scene = this.#scene;
		this.#lease = lockInput(scene);
		if (!scene.sys.isActive()) {
			this.#finish(turn);
			return true;
		}
		scene.events.once(SHUTDOWN, () => {
			if (turn === this.#turn && this.#closing) this.#finish(turn);
		});
		const stop = () => {
			if (turn === this.#turn && this.#closing) scene.scene.stop();
		};
		if (animate) animate(stop);
		else stop();
		return true;
	}
	/**
	* Takes back an exit still playing: this pop-up's lease goes, so input returns only if no other modal holds the scene,
	* and the pending `after` is handed back for the caller to run (null when it is not closing).
	*/
	cancel() {
		if (!this.#closing) return null;
		const pending = this.#after ?? (() => {});
		this.#after = null;
		this.#closing = false;
		this.#turn += 1;
		const lease = this.#lease;
		this.#lease = null;
		if (lease) releaseInput([lease]);
		return pending;
	}
	#finish(turn) {
		if (turn !== this.#turn) return;
		const after = this.#after;
		this.#after = null;
		const lease = this.#lease;
		this.#lease = null;
		if (lease) releaseInput([lease]);
		after?.();
	}
};
// src/scenes/overlay/overlay-focus.ts
/** Puts the caret in `field` when `owns()` holds; returns whether it did (the caller does not ask twice). */
function takeFirstFocus(owns, pick) {
	if (!owns()) return false;
	const field = pick();
	if (!field) return false;
	field.focusInput();
	return true;
}
/**
* Whether the route moving to this stop may also give it the browser's real focus: not a text field (the caret goes in on
* Enter, never on a controller step) and not an element that cannot be focused at all.
*/
function focusableByRoute(element) {
	if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element.isContentEditable) return false;
	if (typeof element.focusInput === "function") return false;
	return typeof element.focus === "function";
}
// src/scenes/overlay/overlay-route.ts
/** How much of the scroller one page step moves. */
var PAGE_SHARE = .8;
function overlayRouteOptions(own, host) {
	return {
		ring: host.ring,
		onCancel: () => host.close(),
		onScroll: (_dx, dy) => host.scroller()?.scrollBy({ top: dy }),
		onPage: (direction) => {
			const scroller = host.scroller();
			scroller?.scrollBy({ top: direction * (scroller.clientHeight || 300) * PAGE_SHARE });
		},
		...own,
		onFocusChange: (key) => {
			host.follow?.(key);
			own.onFocusChange?.(key);
		},
		blocked: () => host.leaving() || host.typing() || (own.blocked?.() ?? false)
	};
}
// src/dom/popup-motion.ts
/** How far the box slides from its place to have its top at the bottom edge of the screen. */
function slideDistance(screenHeight, boxTop) {
	const distance = boxTop === null ? screenHeight : screenHeight - boxTop;
	return Math.max(1, distance);
}
// src/scenes/overlay/overlay-slide.ts
/**
* A pop-up's way in and out (`ui/transitions.ts`'s `overlayEnterMs` / `overlayExitMs`): the box rises from the bottom edge
* while the scrim fades in, and goes back down on the way out (`close`, which the scene calls instead of stopping at
* once). Under reduced motion it just appears and goes. The slide and the fade are tweened on one small object that the
* region follows each frame.
*/
/** The keys of pop-up scenes playing their exit. */
var LEAVING = /* @__PURE__ */ new Set();
var OverlaySlide = class {
	#scene;
	#element;
	/** The box's slide (game px below its place) and the fade, tweened; the region reads them each frame. */
	#m = {
		y: 0,
		alpha: 1
	};
	#onMotion;
	#travel = 1;
	#leaving = false;
	#closer;
	constructor(scene, region, element, closer, onMotion) {
		this.#scene = scene;
		this.#closer = closer;
		this.#element = element;
		this.#onMotion = onMotion;
		const m = this.#m;
		ringMotion.set(scene, m);
		region.follow({
			get x() {
				return 0;
			},
			get y() {
				return m.y;
			},
			get alpha() {
				return m.alpha;
			},
			active: true
		});
		this.#enter();
	}
	/** Whether the scene with this key is playing a pop-up's exit (it is still active, but takes no answer). */
	static isLeaving(key) {
		return LEAVING.has(key);
	}
	/** The box's slide, game px below its place (0 at rest), and its fade: what a canvas picture shown through the panel follows. */
	get slide() {
		return this.#m.y;
	}
	get alpha() {
		return this.#m.alpha;
	}
	/** True from the moment `close` is called: the pop-up is leaving and takes no answer. */
	get leaving() {
		return this.#leaving;
	}
	/** The screen's size changed: the box travels the new distance. */
	refit() {
		const { height } = this.#scene.scale.gameSize;
		this.#travel = slideDistance(height, height * .7);
	}
	#enter() {
		this.refit();
		if (appSession().settings.reducedMotion) return;
		this.#m.y = this.#travel;
		this.#m.alpha = 0;
		this.#scene.tweens.add({
			targets: this.#m,
			y: 0,
			alpha: 1,
			duration: motion.overlayEnterMs,
			ease: "Quad.easeOut",
			onUpdate: () => this.#onMotion?.()
		});
	}
	/**
	* Plays the exit and then stops the scene, through the one close (`overlay-close.ts`): the scene's input goes off with
	* the call, and `after` (what the answer did) runs once the scene has shut down and let go of its input. Once only.
	* Immediate under reduced motion.
	*/
	close(after) {
		if (this.#leaving) return;
		this.#leaving = true;
		const scene = this.#scene;
		const key = scene.sys.settings.key;
		LEAVING.add(key);
		cancelPressesWithin(this.#element);
		scene.events.once("shutdown", () => LEAVING.delete(key));
		this.#closer.close(after, (done) => {
			if (appSession().settings.reducedMotion) {
				done();
				return;
			}
			scene.tweens.killTweensOf(this.#m);
			scene.tweens.add({
				targets: this.#m,
				y: this.#travel,
				alpha: 0,
				duration: motion.overlayExitMs,
				ease: "Quad.easeIn",
				onUpdate: () => this.#onMotion?.(),
				onComplete: done
			});
		});
	}
	/**
	* Takes back an exit still playing (a notice arrived for a pop-up that was closing): the box comes back and the scene
	* takes input again. Returns the pending `after` for the caller to run, or null when it is not leaving.
	*/
	cancelExit() {
		if (!this.#leaving) return null;
		const pending = this.#closer.cancel();
		if (pending === null) return null;
		this.#leaving = false;
		LEAVING.delete(this.#scene.sys.settings.key);
		this.#scene.tweens.killTweensOf(this.#m);
		this.#m.y = 0;
		this.#m.alpha = 1;
		return pending;
	}
};
// src/scenes/overlay/overlay-scene.ts
/**
* The base of every pop-up scene (the confirms, notices and pickers, the deck builder's sheets, the room dialogs, the
* language, music and report panels, the card inspector): a scene that mounts one custom element as an overlay region
* over the screen under it, and keeps everything a pop-up has in common so a scene only says what its element shows and
* what a press does.
*
* What the base does, for a scene that calls `openOverlay` from `create`:
*  - mounts the element (`mountElement`, `overlay: true`) with a press shield over the canvas, so a press that lands on
*    no control of the pop-up's own never reaches the screen under;
*  - switches the opener's input off while it is up and back on after (`silence`, `silenced-input.ts`);
*  - lets one activation through a frame (`ActivationGate`): the element's `mc-activate` reaches `onPress` once, and a
*    typed event of the scene's own asks `takePress()`;
*  - routes the pad and keyboard over the element's `data-stop` parts (`focusStopsOf`, `bindStopFocus`, a `FocusRoute`
*    with B and Escape closing it and the right stick scrolling the element's `scroller`), standing aside while the caret
*    is in a text field (`mc-field-focus`) or the pop-up is leaving;
*  - closes on `mc-dialog-dismiss` (the scrim tap and the grab handle), through `close`;
*  - owns the `ControlGlyphs` the hints are drawn from, redrawn on a pad or keyboard change and on resize;
*  - optionally slides the box in and out (`motion`, `overlay-slide.ts`).
*
* `present` is the one draw: it sets the region's size, lets the scene put its model on the element, waits for the
* element tree to render and hands the route its stops.
*/
var OverlayScene = class extends __webpack_exports__default.Scene {
	#options = null;
	#mounted = null;
	#route = null;
	#glyphs = null;
	#gate = null;
	#slide = null;
	#silenced = [];
	#unbind = null;
	#typing = false;
	#focused = false;
	/**
	* The one render lifecycle (`dom/scene-render.ts`): a draw ends the one before it, a closed or shut-down scene runs
	* nothing, and a throwing `before` / `then` / focus is reported, never an unhandled rejection. It is alive only while
	* an element is mounted, so a draw from a previous mount finishes nothing.
	*/
	#turns = new SceneRender(() => this.#mounted !== null, { onWiringError: (error) => console.error("overlay wiring:", error) });
	#closer = new OverlayClose(this);
	/** Whether the scene with this key is a pop-up playing its exit (it is still active, but takes no answer). */
	static isLeaving(key) {
		return OverlaySlide.isLeaving(key);
	}
	/** The mounted element and its region, or null before `openOverlay` and after the scene shuts down. */
	get overlay() {
		return this.#mounted;
	}
	get route() {
		return this.#route;
	}
	get glyphs() {
		return this.#glyphs;
	}
	/** The caret is in one of the pop-up's text fields: the route stands aside. */
	get typing() {
		return this.#typing;
	}
	/** True from the moment `close` is called on a sliding pop-up: it takes no answer. */
	get leaving() {
		return (this.#slide?.leaving ?? false) || this.#closer.closing;
	}
	/** The box's slide (game px below its place) and fade, for a canvas picture shown through the panel. */
	get slide() {
		return this.#slide?.slide ?? 0;
	}
	get alpha() {
		return this.#slide?.alpha ?? 1;
	}
	/** The element's own scroller (a page that scrolls), or null. */
	get scroller() {
		return (this.#mounted?.element)?.scroller ?? null;
	}
	/**
	* Sets the pop-up up: input, gate, glyphs, route, resize and shutdown, then mounts the element (`mount: false` leaves
	* that to `mountOverlay`). Call it from `create`; it returns the mounted element when it mounted.
	*/
	openOverlay(options) {
		this.#options = options;
		this.#typing = false;
		this.#slide = null;
		this.#closer.reset();
		this.#focused = false;
		this.#turns.reopen();
		if (options.silence !== void 0) this.#silenced = silenceInput(this, options.silence);
		if (!inputLocked(this)) {
			this.input.enabled = true;
			if (this.input.keyboard) this.input.keyboard.enabled = true;
		}
		const gate = new ActivationGate(this);
		this.#gate = gate;
		if (options.glyphs) this.#glyphs = new ControlGlyphs(this, () => options.redraw());
		if (options.route !== null) {
			const field = options.field;
			if (field) bindTextFieldEscape(this, () => {
				const found = field();
				return found ? {
					focused: found.isFocused ?? this.#typing,
					blur: () => found.blurInput()
				} : null;
			});
			this.#route = new FocusRoute(this, overlayRouteOptions(options.route ?? {}, {
				leaving: () => this.leaving,
				typing: () => this.#typing,
				scroller: () => this.scroller,
				close: () => this.close(),
				follow: (key) => this.#nativeFocus(key),
				ring: domFocusRing
			}));
		}
		const onResize = () => options.redraw();
		this.scale.on("resize", onResize, this);
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.#turns.close();
			gate.destroy();
			this.#unbind?.();
			this.#unbind = null;
			this.#glyphs?.dispose();
			this.#glyphs = null;
			this.scale.off("resize", onResize, this);
			this.#mounted = null;
			this.#route = null;
			this.#gate = null;
			releaseInput(this.#silenced, options.holdForPad ?? false);
			this.#silenced = [];
		});
		return options.mount === false ? null : this.mountOverlay();
	}
	/** Mounts the element over the screen, with its shield and the events every pop-up listens for. */
	mountOverlay() {
		const options = this.#options;
		if (!options) throw new Error("openOverlay first");
		if (this.#mounted) return this.#mounted;
		const { width, height } = this.scale.gameSize;
		const shield = options.shield ?? true;
		if (shield) {
			const zone = this.add.zone(0, 0, width, height).setOrigin(0, 0).setInteractive();
			if (typeof shield === "function") onTap(zone, shield, "overlay-shield");
		}
		const mounted = mountElement(this, options.tag, {
			x: 0,
			y: 0,
			width,
			height
		}, { overlay: true });
		this.#mounted = mounted;
		const { element } = mounted;
		if (options.motion) this.#slide = new OverlaySlide(this, mounted.region, element, this.#closer, options.motion === true ? void 0 : options.motion);
		const onPress = options.onPress;
		if (onPress) element.addEventListener(options.pressEvent ?? "mc-activate", (event) => {
			const { key } = event.detail;
			if (this.takePress()) onPress(key);
		});
		element.addEventListener("mc-dialog-grab", (event) => {
			if (options.onDismiss === null) event.preventDefault();
		});
		element.addEventListener("mc-dialog-dismiss", () => {
			if (options.onDismiss === null || !this.takePress()) return;
			if (options.onDismiss) options.onDismiss();
			else this.close();
		});
		element.addEventListener("mc-field-focus", (event) => {
			this.#typing = event.detail.focused;
		});
		this.#unbind = bindStopFocus(element, (key) => this.#route?.focusKey(key));
		return mounted;
	}
	/** Whether a press of the scene's own typed event counts now: once a frame, and never while leaving. */
	takePress() {
		return !this.leaving && (this.#gate?.take() ?? false);
	}
	/**
	* Closes the pop-up: stops the scene, or, for a sliding box, plays the exit first, with the scene's input off from this
	* call either way. A second call does nothing. `after` runs once the scene has stopped (what the answer did).
	*/
	close(after) {
		if (this.#slide) {
			this.#slide.close(after);
			return;
		}
		this.#closer.close(after);
	}
	/**
	* Takes back an exit still playing (a notice arrived for a pop-up that was closing): the box comes back and the scene
	* takes input again. Returns the pending `after` for the caller to run, or null when it is not leaving.
	*/
	cancelExit() {
		return this.#slide?.cancelExit() ?? null;
	}
	/**
	* Draws the pop-up: sizes the region to the screen, lets `apply` put the model on the element, waits for the page to
	* render and gives the route its stops. A draw that a later draw has overtaken sets nothing.
	*/
	present(apply, options = {}) {
		const mounted = this.#mounted;
		if (!mounted) return;
		const { region, element } = mounted;
		const { width, height } = this.scale.gameSize;
		region.setRect({
			x: 0,
			y: 0,
			width,
			height
		});
		apply(element);
		if (this.#slide) {
			this.#slide.refit();
			renderNow(element);
		}
		this.#turns.render(element, () => {
			options.before?.();
			const stops = focusStopsOf(element, (target) => region.rectOf(target));
			const order = typeof options.order === "function" ? options.order(stops) : options.order ?? [...stops.keys()];
			this.#route?.set([...order], stops, options.color);
			options.then?.(stops);
			this.#focusFirst(element, options.focus);
		}, () => console.warn(`${this.sys.settings.key}: the pop-up kept re-rendering, so its stops were not read`));
	}
	/** The route moved: the browser's real focus goes to the same stop (never into a text field: a field takes the caret on Enter). */
	#nativeFocus(key) {
		const mounted = this.#mounted;
		if (key === null || !mounted || this.leaving) return;
		const stop = collectStops(mounted.element).find((entry) => entry.key === key);
		if (stop && focusableByRoute(stop.element)) stop.element.focus({ preventScroll: true });
	}
	/** The pop-up's first-stop caret, once, if the scene still owns input. */
	#focusFirst(element, pick) {
		if (!pick || this.#focused) return;
		const owns = () => this.sys.isActive() && !this.leaving && this.input.enabled && !sceneInputCovered(this);
		if (takeFirstFocus(owns, () => pick(element))) this.#focused = true;
	}
	/** A stop's box in game coordinates, or null while it is not drawn (the dev click-through hooks read it). */
	rectOfStop(key) {
		const mounted = this.#mounted;
		if (!mounted) return null;
		const stop = collectStops(mounted.element).find((entry) => entry.key === key);
		return stop ? mounted.region.rectOf(stop.element) : null;
	}
};
export { OverlayScene as t };
