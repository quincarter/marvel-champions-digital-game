/** Frames drawn unconditionally after something the signature can't see. */
var DIRTY_FRAMES = 2;
var hash = 0;
function mix(value) {
	hash = Math.imul(hash ^ (Number.isFinite(value) ? Math.round(value * 64) | 0 : 0), 16777619);
}
/**
* Each string's own hash, worked out once: a frame signs every object's texture and frame names, and hashing those
* character by character every frame was a real part of the signature's cost on a busy screen. Texture keys and frame
* names repeat from frame to frame, so the cache stays small; it is emptied if it ever grows past `TEXT_CACHE_LIMIT`.
*/
var textHashes = /* @__PURE__ */ new Map();
var TEXT_CACHE_LIMIT = 2e4;
function mixText(value) {
	let own = textHashes.get(value);
	if (own === void 0) {
		own = 2166136261;
		for (let index = 0; index < value.length; index++) own = Math.imul(own ^ value.charCodeAt(index), 16777619);
		own = Math.imul(own ^ value.length, 16777619);
		if (textHashes.size >= TEXT_CACHE_LIMIT) textHashes.clear();
		textHashes.set(value, own);
	}
	hash = Math.imul(hash ^ own, 16777619);
}
function mixArray(values) {
	mix(values.length);
	for (const value of values) if (typeof value === "number") mix(value);
	else if (typeof value === "boolean") mix(value ? 1 : 2);
	else if (typeof value === "string") mixText(value);
}
/** An object type whose look can change with nothing in its signature changing: it always draws. */
var ALWAYS_DRAWS = /* @__PURE__ */ new Set([
	"Video",
	"ParticleEmitter",
	"Shader",
	"Mesh",
	"Rope",
	"RenderTexture",
	"Plane"
]);
/** The signature of what is drawn, or null when this frame has to draw whatever it says (an effect, a video). */
function signature(scenes) {
	hash = 2166136261;
	for (const scene of scenes) {
		mixText(scene.key);
		mix(scene.status);
		mix(scene.visible ? 1 : 2);
		if (!scene.visible) continue;
		for (const camera of scene.cameras) {
			if (camera.fadeEffect?.isRunning || camera.flashEffect?.isRunning || camera.shakeEffect?.isRunning) return null;
			mix(camera.visible === false ? 2 : 1);
			mix(camera.x);
			mix(camera.y);
			mix(camera.width);
			mix(camera.height);
			mix(camera.scrollX);
			mix(camera.scrollY);
			mix(camera.zoom);
			mix(camera.rotation);
			mix(camera.alpha);
			mix(camera.backgroundColor?.color32 ?? 0);
			mix(camera.backgroundColor?.alphaGL ?? 0);
			mixFilters(camera.filters);
		}
		if (!signObjects(scene.children)) return null;
	}
	return hash;
}
function mixFilters(filters) {
	for (const list of [filters?.internal?.list, filters?.external?.list]) {
		mix(list?.length ?? 0);
		for (const filter of list ?? []) mix(filter.active ? 1 : 2);
	}
}
/** False when an object in the list always draws. */
function signObjects(objects) {
	mix(objects.length);
	for (const object of objects) {
		mix(object.visible === false ? 2 : 1);
		mix(object.alpha ?? 1);
		if (object.visible === false || object.alpha === 0) continue;
		if (object.type !== void 0 && ALWAYS_DRAWS.has(object.type)) return false;
		mix(object.x);
		mix(object.y);
		mix(object.scaleX);
		mix(object.scaleY);
		mix(object.rotation);
		mix(object.depth);
		mix(object.originX);
		mix(object.originY);
		mix(object.width);
		mix(object.height);
		mix(object.flipX ? 1 : 2);
		mix(object.flipY ? 1 : 2);
		mix(typeof object.blendMode === "number" ? object.blendMode : 0);
		mix(object.scrollFactorX);
		mix(object.scrollFactorY);
		mix(object.tintTopLeft);
		mix(object.tintTopRight);
		mix(object.tintBottomLeft);
		mix(object.tintBottomRight);
		mix(object.tintMode);
		mix(object.fillColor);
		mix(object.fillAlpha);
		mix(object.strokeColor);
		mix(object.strokeAlpha);
		mix(object.lineWidth);
		mix(object.isFilled ? 1 : 2);
		mix(object.isStroked ? 1 : 2);
		mix(object.tilePositionX);
		mix(object.tilePositionY);
		if (object.isCropped && object._crop) {
			mix(object._crop.x);
			mix(object._crop.y);
			mix(object._crop.width);
			mix(object._crop.height);
		}
		const frame = object.frame;
		if (frame) {
			mixText(frame.texture?.key ?? "");
			if (typeof frame.name === "number") mix(frame.name);
			else mixText(frame.name ?? "");
		}
		if (object.commandBuffer) mixArray(object.commandBuffer);
		if (object.pathData) mixArray(object.pathData);
		if (object.lazyDirty) return false;
		mix(object.workerJob ?? -1);
		mixFilters(object.filters);
		const shape = object.mask?.maskGameObject;
		if (shape) {
			mix(shape.x);
			mix(shape.y);
			mix(shape.scaleX);
			mix(shape.scaleY);
			mix(shape.rotation);
			if (shape.commandBuffer) mixArray(shape.commandBuffer);
			if (shape.pathData) mixArray(shape.pathData);
		}
		if (object.list && !signObjects(object.list)) return false;
	}
	return true;
}
var dirtyFrames = DIRTY_FRAMES;
/**
* What the pads are doing right now, as one number: every button down, every trigger and stick position in tenths.
* Phaser reads a pad only inside a drawn frame (`InputManager#preRender`), so a press and release that both fall in the
* gap between two idle draws (up to `MAX_IDLE_MS`) would never be seen, and a press that lands is up to half a second
* late. A change in this value makes the frame draw, and so poll, at once.
*/
function padSignature(pads) {
	let sum = 2166136261;
	const take = (value) => {
		sum = Math.imul(sum ^ (Math.round(value * 10) | 0), 16777619);
	};
	for (const pad of pads) {
		if (!pad) {
			take(-99);
			continue;
		}
		for (const button of pad.buttons) take(button.pressed ? Math.max(button.value, .1) : 0);
		for (const axis of pad.axes) take(axis);
	}
	return sum;
}
/** Draws the next few frames whatever their signature: something changed that a signature can't see, or a list is scrolling. */
function markRenderDirty() {
	dirtyFrames = DIRTY_FRAMES;
}
function scenesOf(game) {
	return game.scene.scenes.map((scene) => ({
		key: scene.sys.settings.key,
		visible: scene.sys.settings.visible,
		status: scene.sys.settings.status,
		cameras: scene.cameras?.cameras ?? [],
		children: scene.sys.displayList?.list ?? []
	}));
}
/**
* Replaces `Game#step` with the same step that skips the draw when nothing would change. Call right after creating
* the game, before anything else wraps `step` (`ui/frame-guard.ts`), with Phaser's namespace for its prototypes. Off
* with `?redraw=always`; the Canvas renderer always draws.
*/
function installIdleRender(target, phaser, search) {
	if (new URLSearchParams(search).get("redraw") === "always") return;
	const game = target;
	const text = phaser.GameObjects.Text.prototype;
	const updateText = text.updateText;
	text.updateText = function() {
		markRenderDirty();
		return updateText.call(this);
	};
	const dynamic = phaser.Textures.DynamicTexture.prototype;
	const render = dynamic.render;
	dynamic.render = function() {
		markRenderDirty();
		return render.call(this);
	};
	document.addEventListener("visibilitychange", markRenderDirty);
	const listen = () => {
		game.textures.on(phaser.Textures.Events.ADD, markRenderDirty);
		game.textures.on(phaser.Textures.Events.REMOVE, markRenderDirty);
		game.scale.on(phaser.Scale.Events.RESIZE, markRenderDirty);
		game.canvas.addEventListener("webglcontextrestored", markRenderDirty);
	};
	if (target.isBooted) listen();
	else target.events.once(phaser.Core.Events.READY, listen);
	let last = null;
	let lastPads = 0;
	let lastDrawn = Number.NEGATIVE_INFINITY;
	game.step = (time, delta) => {
		if (game.pendingDestroy) return game.runDestroy();
		if (game.isPaused) return;
		const events = game.events;
		events.emit(phaser.Core.Events.PRE_STEP, time, delta);
		events.emit(phaser.Core.Events.STEP, time, delta);
		game.scene.update(time, delta);
		events.emit(phaser.Core.Events.POST_STEP, time, delta);
		const renderer = game.renderer;
		if ("gl" in renderer) {
			const pads = padSignature(globalThis.navigator?.getGamepads?.() ?? []);
			if (pads !== lastPads) {
				lastPads = pads;
				markRenderDirty();
			}
			const now = dirtyFrames > 0 ? null : signature(scenesOf(game));
			const snapshotWanted = Boolean(renderer.snapshotState?.callback);
			if (now !== null && now === last && dirtyFrames === 0 && !snapshotWanted && time - lastDrawn < 500) {
				game.scene.isProcessing = false;
				return;
			}
			if (dirtyFrames > 0) dirtyFrames--;
			last = now;
			lastDrawn = time;
		}
		renderer.preRender();
		events.emit(phaser.Core.Events.PRE_RENDER, renderer, time, delta);
		game.scene.render(renderer);
		renderer.postRender();
		events.emit(phaser.Core.Events.POST_RENDER, renderer, time, delta);
	};
}
export { markRenderDirty as n, installIdleRender as t };
