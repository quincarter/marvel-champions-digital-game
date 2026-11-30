import { t as appSession } from "./session-DZB5jeGQ.js";
import { b as surface, m as motion } from "./tokens-73oS1jOt.js";
import { i as sceneLoader, o as needed, r as isStartPending, t as LAZY_SCENE_KEYS } from "./scene-loader-THBwn5d4.js";
import { a as prewarmTextPainter, r as labelsWaitingForPaint, t as holdLabelsOnMain } from "./lazy-text-Co7sUOnp.js";
// src/ui/transitions.ts
/** How far an entering overlay's panels rise, by default. */
var DEFAULT_RISE = 14;
function reduced() {
	return appSession().settings.reducedMotion;
}
/**
* Only objects that really carry an alpha. A Phaser `Zone` has a no-op
* `setAlpha` but no `alpha` property (it is a hit area, not a drawing), and
* a tween built on `alpha: undefined` throws inside Phaser — and a zone must
* never be shifted by the rise either, or the hit areas land 14px off.
*/
var fadeables = (objects) => objects.filter((object) => typeof object.alpha === "number" && typeof object.setAlpha === "function" && typeof object.y === "number");
/** Objects that animate themselves on the way in, so an entrance must leave them alone. */
var outOfEntrance = /* @__PURE__ */ new WeakSet();
/** Keeps `objects` out of the entrance of the overlay they're drawn in (`enterOverlay`). The exit still fades them. */
function skipEntrance(...objects) {
	for (const object of objects) outOfEntrance.add(object);
}
/**
* Plays the entrance on the objects a scene just drew, from `elapsedMs` into
* it: a draw that happens mid-entrance places everything where the tween would
* already have it and tweens the rest. Prefer `OverlayMotion.enter`, which does
* the timekeeping.
*/
function enterOverlay(scene, entrance, elapsedMs = 0) {
	if (reduced()) return;
	const duration = entrance.durationMs ?? motion.overlayEnterMs;
	const remaining = duration - elapsedMs;
	if (remaining <= 0) return;
	const progress = Math.min(1, Math.max(0, elapsedMs / duration));
	const rise = entrance.rise ?? DEFAULT_RISE;
	const scrims = fadeables(entrance.scrim ?? []);
	const panels = fadeables(entrance.panels).filter((object) => !outOfEntrance.has(object));
	for (const object of scrims) {
		const to = object.alpha;
		object.setAlpha(to * progress);
		scene.tweens.add({
			targets: object,
			alpha: to,
			duration: remaining,
			ease: "Quad.easeOut"
		});
	}
	for (const object of panels) {
		const to = object.alpha;
		const y = object.y;
		object.setAlpha(to * progress);
		object.y = y + rise * (1 - progress);
		scene.tweens.add({
			targets: object,
			alpha: to,
			y,
			duration: remaining,
			ease: "Quad.easeOut"
		});
	}
}
var movables = (objects) => objects.filter((object) => typeof object.x === "number" && typeof object.y === "number");
/**
* A docked panel sliding in from off its edge: the objects start `from` away and travel home. Like `enterOverlay`, a
* redraw inside the window resumes from where the slide had got to (`elapsedMs` since it began). Nothing moves under
* reduced motion.
*/
function slideIn(scene, objects, from, elapsedMs, durationMs = motion.dockSlideInMs) {
	if (reduced()) return;
	const remaining = durationMs - elapsedMs;
	if (remaining <= 0) return;
	const progress = 1 - Math.pow(1 - Math.min(1, Math.max(0, elapsedMs / durationMs)), 3);
	for (const object of movables(objects)) {
		const { x, y } = object;
		object.x = x + from.dx * (1 - progress);
		object.y = y + from.dy * (1 - progress);
		scene.tweens.add({
			targets: object,
			x,
			y,
			duration: remaining,
			ease: "Cubic.easeOut"
		});
	}
}
/** Everything on the scene sliding `to` away (off its edge), then `done`. Immediate under reduced motion. */
function slideOut(scene, to, done, durationMs = motion.dockSlideOutMs) {
	const targets = movables(scene.children.list);
	if (reduced() || targets.length === 0) {
		done();
		return;
	}
	for (const object of targets) scene.tweens.add({
		targets: object,
		x: object.x + to.dx,
		y: object.y + to.dy,
		duration: durationMs,
		ease: "Cubic.easeIn"
	});
	scene.time.delayedCall(durationMs, done);
}
/**
* Fades everything currently on the scene's display list out, then calls
* `done` (which is where the caller stops the scene). Immediate under reduced
* motion. Input is not blocked here — callers gate on `OverlayMotion.leaving`.
*/
function exitOverlay(scene, done, durationMs = motion.overlayExitMs) {
	if (reduced()) {
		done();
		return;
	}
	const targets = fadeables(scene.children.list);
	if (targets.length === 0) {
		done();
		return;
	}
	scene.tweens.add({
		targets,
		alpha: 0,
		duration: durationMs,
		ease: "Quad.easeIn",
		onComplete: done
	});
}
/**
* The per-scene bookkeeping for an overlay that redraws itself on every store
* update: `enter` starts the entrance clock on the first draw after `create`
* and, on every later draw inside the entrance window, re-creates the entrance
* from where it had got to; `exit` runs the exit exactly once.
*
*   #motion = new OverlayMotion();
*   create() { this.#motion = new OverlayMotion(); … this.#draw(); }
*   #draw()  { …draw scrim and panels…; this.#motion.enter(this, { scrim: [scrim], panels }); }
*   #close() { this.#motion.exit(this, () => this.scene.stop()); }
*
* `leaving` is true from the moment `exit` is called, so a draw or a button
* handler can decline to act on a scene that is already on its way out.
*/
var OverlayMotion = class {
	/** When the first draw of this open happened (`scene.time.now`); null until it has. */
	#openedAt = null;
	#leaving = false;
	get leaving() {
		return this.#leaving;
	}
	enter(scene, entrance) {
		if (this.#leaving) return;
		scene.input.enabled = true;
		const now = scene.time.now;
		this.#openedAt ??= now;
		enterOverlay(scene, entrance, now - this.#openedAt);
	}
	/** `run` replaces the fade (a docked panel slides out instead); it must call `done` once, when it has finished. */
	exit(scene, done, durationMs, run) {
		if (this.#leaving) return;
		this.#leaving = true;
		scene.input.enabled = false;
		scene.events.once("shutdown", () => {
			scene.input.enabled = true;
		});
		if (run) run(done);
		else exitOverlay(scene, done, durationMs);
	}
};
/**
* A full screen's own entrance: fade in from the void. Call at the end of a
* screen scene's `create`. A no-op under reduced motion. A screen that has data
* still to arrive can hold this entrance until it has (`holdScreenFor`).
*/
function fadeScreenIn(scene, durationMs = motion.screenFadeMs) {
	if (reduced()) return;
	const { r, g, b } = rgbOf(surface.void.hex);
	scene.cameras.main.fadeIn(durationMs, r, g, b);
	const entrance = {
		durationMs,
		frame: scene.sys.game.loop.frame
	};
	entrances.set(scene, entrance);
	scene.events.once("shutdown", () => {
		if (entrances.get(scene) === entrance) entrances.delete(scene);
	});
}
var entrances = /* @__PURE__ */ new WeakMap();
var holds = /* @__PURE__ */ new WeakMap();
/** The held fade's nominal length: long enough that it never moves while it is reset each frame. */
var SCREEN_HOLD_FADE_MS = 1e6;
function holdScreenFor(scene, promise) {
	const held = holds.get(scene);
	if (held) {
		held.wait(promise);
		return;
	}
	const entrance = entrances.get(scene);
	if (!entrance || entrance.frame !== scene.sys.game.loop.frame) return;
	entrances.delete(scene);
	startHold(scene, entrance.durationMs).wait(promise);
}
function startHold(scene, durationMs) {
	const { r, g, b } = rgbOf(surface.void.hex);
	const camera = scene.cameras.main;
	const startedAt = performance.now();
	let waiting = 0;
	camera.fadeIn(SCREEN_HOLD_FADE_MS, r, g, b, () => {
		if (holds.get(scene) === hold) camera.fadeEffect._elapsed = 0;
	});
	const stop = () => {
		holds.delete(scene);
		holdLabelsOnMain(scene, false);
		scene.events.off("render", check);
	};
	const check = () => {
		if (holds.get(scene) !== hold) return;
		if (!(waiting === 0 && labelsWaitingForPaint() === 0) && performance.now() - startedAt < motion.screenHoldMaxMs) return;
		if (labelsWaitingForPaint() > 0) holdLabelsOnMain(scene, true);
		stop();
		camera.fadeIn(durationMs, r, g, b);
	};
	const hold = {
		wait: (promise) => {
			waiting++;
			const settled = () => {
				waiting--;
			};
			promise.then(settled, settled);
		},
		cancel: stop
	};
	holds.set(scene, hold);
	scene.events.on("render", check);
	scene.events.once("shutdown", () => {
		if (holds.get(scene) === hold) stop();
	});
	return hold;
}
/**
* Leaves this screen for `key`: fade out to the void, then `scene.start`.
* Use in place of a bare `this.scene.start(key, data)` wherever one screen
* hands off to another (never for an overlay `launch`, which runs over the
* board). Immediate under reduced motion. A second call while already fading
* *out* is ignored, so a double-click on "Start game" starts one game. Returns whether the request was accepted (a
* fade out, a start or a pending lazy load began): false when it was ignored, so a caller that blocked its screen for
* the hand-over can give the screen back.
*
* **Only guards against a fade already leaving, not one still arriving.** A
* scene whose own entrance fade-in (`fadeScreenIn`, `create()`) hasn't
* finished can still call this the moment async setup work resolves — a
* screen with no slow network/image step (e.g. `CampaignAftermathScene`
* folding a loss straight from IndexedDB) can finish well inside the 200ms
* entrance fade. `Camera.FadeEffect.direction` (`true` = fading out) is what
* tells the two apart; checking only `isRunning` here made a fast async
* chain's `goToScreen` a silent no-op — no error, no navigation, the screen
* just sat on its own faded-in frame forever. Found live (agent C, Aftermath's
* loss → Rewind hand-off, played back through a real concede rather than
* guessed at).
*/
function goToScreen(scene, key, data, durationMs = motion.screenFadeMs) {
	requestScreen(scene, key, data, durationMs);
}
/**
* `goToScreen` that says whether the request was accepted (a fade out, a start or a pending lazy load began) or ignored (a
* hand-over already under way): for a screen that blocks itself while it leaves and must give itself back when nothing started.
*/
function requestScreen(scene, key, data, durationMs = motion.screenFadeMs) {
	data ??= {};
	if (isStartPending(scene.scene) || preloading.has(scene)) return false;
	prewarmTextPainter();
	const loader = sceneLoader();
	const missing = loader ? needed(key).filter((one) => LAZY_SCENE_KEYS.includes(one) && !loader.isRegistered(one)) : [];
	if (loader && missing.length > 0) {
		preloading.add(scene);
		let left = false;
		const leave = () => {
			left = true;
			preloading.delete(scene);
		};
		scene.events.once("shutdown", leave);
		Promise.all(missing.map((one) => loader.load(one))).catch(() => void 0).finally(() => {
			if (left) return;
			scene.events.off("shutdown", leave);
			preloading.delete(scene);
			leaveScreen(scene, key, data, durationMs);
		});
		return true;
	}
	return leaveScreen(scene, key, data, durationMs);
}
/**
* The awaited hand-over for a caller that must know whether it happened (a campaign screen inside a transaction): resolves true
* once the request is accepted with the next screen's code in and the fade or start begun, false when it is refused: a hand-over
* already under way, a lazy chunk that failed to load (or still is not registered afterwards), or the screen left meanwhile. A
* failed chunk leaves the screen where it is, so the caller can give it back and roll back; `goToScreen` keeps its fire-and-forget
* behaviour for everything else.
*/
async function requestScreenAsync(scene, key, data, durationMs = motion.screenFadeMs) {
	data ??= {};
	if (isStartPending(scene.scene) || preloading.has(scene)) return false;
	prewarmTextPainter();
	const loader = sceneLoader();
	const missing = loader ? needed(key).filter((one) => LAZY_SCENE_KEYS.includes(one) && !loader.isRegistered(one)) : [];
	if (loader && missing.length > 0) {
		preloading.add(scene);
		let left = false;
		const leave = () => {
			left = true;
			preloading.delete(scene);
		};
		scene.events.once("shutdown", leave);
		let loaded = true;
		try {
			await Promise.all(missing.map((one) => loader.load(one)));
		} catch {
			loaded = false;
		}
		if (left) return false;
		scene.events.off("shutdown", leave);
		preloading.delete(scene);
		if (!loaded || missing.some((one) => !loader.isRegistered(one))) return false;
	}
	return leaveScreen(scene, key, data, durationMs);
}
/** `goToScreen` once the next screen's code is in. */
function leaveScreen(scene, key, data, durationMs) {
	const hold = holds.get(scene);
	if (reduced() || durationMs <= 0 || hold) {
		hold?.cancel();
		scene.scene.start(key, data);
		return true;
	}
	const camera = scene.cameras.main;
	if (camera.fadeEffect.isRunning && camera.fadeEffect.direction) return false;
	const { r, g, b } = rgbOf(surface.void.hex);
	camera.once("camerafadeoutcomplete", () => scene.scene.start(key, data));
	camera.fadeOut(durationMs, r, g, b);
	return true;
}
/** Screens whose `goToScreen` is waiting on the next screen's code, so a second tap meanwhile is ignored. */
var preloading = /* @__PURE__ */ new WeakSet();
var rgbOf = (hex) => ({
	r: hex >> 16 & 255,
	g: hex >> 8 & 255,
	b: hex & 255
});
export { requestScreenAsync as a, slideOut as c, holdScreenFor as i, fadeScreenIn as n, skipEntrance as o, goToScreen as r, slideIn as s, OverlayMotion as t };
