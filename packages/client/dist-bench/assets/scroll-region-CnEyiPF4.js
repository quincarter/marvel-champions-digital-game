import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { M as Momentum, N as pointInRect, S as setMask, j as DragGesture, x as clearMask } from "./widgets-BW_6LTr4.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { n as markRenderDirty } from "./idle-render-D-G2v3WN.js";
import { n as clipToViewport, r as setAllInteractiveEnabled } from "./scroll-clip-DAHuAiL_.js";
// src/view/variable-list-scroll.ts
var OVERSCAN = 1;
function totalHeight(heights) {
	return heights.reduce((sum, h) => sum + h, 0);
}
/** Row `index`'s own top, in pixels from the content's own top (before the scroll offset is subtracted). */
function topOf(heights, index) {
	let top = 0;
	for (let i = 0; i < index && i < heights.length; i++) top += heights[i];
	return top;
}
/** The offset that shows content range [top, bottom] with the least movement from `offset`; the top wins if it cannot all fit. */
function offsetToShow(offset, viewportHeight, top, bottom) {
	if (top < offset || bottom - top > viewportHeight) return top;
	if (bottom > offset + viewportHeight) return bottom - viewportHeight;
	return offset;
}
var VariableListScroll = class {
	#offset = 0;
	get offsetPx() {
		return this.#offset;
	}
	reset() {
		this.#offset = 0;
	}
	#maxOffset(heights, viewportHeight) {
		return Math.max(0, totalHeight(heights) - viewportHeight);
	}
	clamp(heights, viewportHeight) {
		this.#offset = Math.min(Math.max(0, this.#offset), this.#maxOffset(heights, viewportHeight));
	}
	/** The rows that need to be drawn right now: every row with any pixel in the panel, plus one row of overscan each side. */
	windowFor(heights, viewportHeight) {
		if (heights.length === 0 || viewportHeight <= 0) return {
			start: 0,
			end: 0
		};
		this.clamp(heights, viewportHeight);
		let start = 0;
		let top = 0;
		while (start < heights.length && top + heights[start] <= this.#offset) {
			top += heights[start];
			start += 1;
		}
		let end = start;
		let bottom = top;
		while (end < heights.length && bottom < this.#offset + viewportHeight) {
			bottom += heights[end];
			end += 1;
		}
		return {
			start: Math.max(0, start - OVERSCAN),
			end: Math.min(heights.length, end + OVERSCAN)
		};
	}
	/** Where row `index`'s top sits, in pixels from the panel's own top. */
	rowTop(heights, index) {
		return topOf(heights, index) - this.#offset;
	}
	scrollByPx(deltaPx, heights, viewportHeight) {
		const before = this.#offset;
		this.#offset = Math.min(Math.max(0, this.#offset + deltaPx), this.#maxOffset(heights, viewportHeight));
		return this.#offset !== before;
	}
	scrollByPage(direction, heights, viewportHeight) {
		return this.scrollByPx(direction * Math.max(1, viewportHeight - 40), heights, viewportHeight);
	}
	scrollToStart(heights, viewportHeight) {
		const before = this.#offset;
		this.#offset = 0;
		this.clamp(heights, viewportHeight);
		return this.#offset !== before;
	}
	scrollToEnd(heights, viewportHeight) {
		const before = this.#offset;
		this.#offset = this.#maxOffset(heights, viewportHeight);
		return this.#offset !== before;
	}
	/**
	* Scrolls the minimum distance so row `index` is entirely on screen, or, with `within` (a y-range from the row's own
	* top), so just that range is: a tile in a row taller than the viewport, not the whole row.
	*/
	scrollIntoView(index, heights, viewportHeight, within) {
		const rowTop = topOf(heights, index);
		const before = this.#offset;
		this.#offset = offsetToShow(this.#offset, viewportHeight, within ? rowTop + within.y : rowTop, within ? rowTop + within.y + within.height : rowTop + (heights[index] ?? 0));
		this.clamp(heights, viewportHeight);
		return this.#offset !== before;
	}
};
/** The scroll thumb, as fractions of the track. Null when every row already fits. */
function variableThumbOf(offsetPx, heights, viewportHeight) {
	const contentHeight = totalHeight(heights);
	if (contentHeight <= viewportHeight || contentHeight <= 0) return null;
	const size = Math.min(1, viewportHeight / contentHeight);
	return {
		top: offsetPx / contentHeight,
		size
	};
}
// src/ui/scroll-region.ts
/**
* A masked, translatable content container with wheel + touch-drag + momentum scrolling — the "draw everything
* eagerly, mask, translate" sibling of `McVirtualList`/`McVariableList` (`ui/virtual-list.ts`, `ui/variable-list.ts`)
* for a screen whose scrollable content is small and heterogeneous enough (Table setup's phone layout, W2: a
* couple dozen draw calls across section headers, checkbox rows, chips and a bordered panel) that virtualized row
* recycling buys nothing and actively gets in the way of one row holding a persistent DOM element (the seed field,
* `McTextInput`) that can't safely be destroyed and recreated every time it scrolls in and out of a recycled
* window without losing focus and in-progress keystrokes.
*
* Reuses exactly the same scroll math and gesture primitives `McVariableList` does — `VariableListScroll` for
* offset/clamp/scrollIntoView, `DragGesture`/`Momentum` for touch-drag and flick — just without the row-recycling
* layer on top, since every row here is drawn once per scene rebuild anyway (the same lifecycle every other
* widget on these screens already follows: recreated fresh each rebuild, scroll position persisted by the caller).
*
* The caller adds its own content objects to `content` (a container) at content-space coordinates — `x` absolute
* (screen space), `y` measured from the content's own top (0), never touching the scroll offset itself; this
* class only ever moves `content`'s own `y` by `-scroll.offsetPx`. `heights` is the same one-entry-per-logical-row
* array `VariableListScroll` already takes everywhere else, used only for the scroll math (clamp, `scrollIntoView`
* by row index) — never for drawing, since every row here is already drawn at its own real, fixed position.
*/
var SCROLLBAR_WIDTH = 4;
var SCROLLBAR_HIT_WIDTH = 20;
var WHEEL_LINE_PX = 24;
var McScrollRegion = class {
	content;
	#scene;
	#scroll;
	#heights;
	#onScroll;
	#clipInteractive;
	#enabled;
	#root;
	#maskShape;
	#track;
	#thumb;
	#drag = new DragGesture();
	#momentum = new Momentum();
	#rect;
	/** True once the current body drag has passed the tap threshold — every row's own interactivity is held disabled for the duration, so the release that ends the drag can't also activate whatever it lands on (`ui/scroll-clip.ts`'s own doc comment; `McVirtualList`/`McVariableList` do the same). */
	#dragSuppressed = false;
	constructor(scene, options) {
		this.#scene = scene;
		this.#rect = options.rect;
		this.#heights = options.heights;
		this.#scroll = options.scroll;
		this.#onScroll = options.onScroll;
		this.#clipInteractive = options.clipInteractive ?? false;
		this.#enabled = options.enabled ?? (() => true);
		this.content = scene.add.container(0, 0);
		this.#maskShape = scene.make.graphics({}, false);
		setMask(this.content, this.#maskShape, "world");
		this.#track = scene.add.rectangle(0, 0, SCROLLBAR_WIDTH, 10, surface.ink.hex, .12).setOrigin(0, 0);
		this.#thumb = scene.add.rectangle(0, 0, SCROLLBAR_WIDTH, 10, surface.ink.hex, .6).setOrigin(0, 0);
		this.#root = scene.add.container(0, 0, [
			this.content,
			this.#track,
			this.#thumb
		]);
		scene.input.on(__webpack_exports__default.Input.Events.POINTER_WHEEL, this.#onWheel, this);
		scene.input.on(__webpack_exports__default.Input.Events.POINTER_DOWN, this.#onPointerDown, this);
		scene.input.on(__webpack_exports__default.Input.Events.POINTER_MOVE, this.#onPointerMove, this);
		scene.input.on(__webpack_exports__default.Input.Events.POINTER_UP, this.#onPointerUp, this);
		scene.input.on(__webpack_exports__default.Input.Events.POINTER_UP_OUTSIDE, this.#onPointerUp, this);
		scene.events.on(__webpack_exports__default.Scenes.Events.UPDATE, this.#onUpdate, this);
		scene.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, this.#onShutdown, this);
		this.#root.once(__webpack_exports__default.GameObjects.Events.DESTROY, this.#onRootDestroyed, this);
		this.#layoutMask();
		this.#applyOffset();
	}
	get rect() {
		return this.#rect;
	}
	/** The region's own root (content + scrollbar), for a caller that must parent it into its own container so it
	* shares that container's depth. Destroyed by `destroy()`, as before. */
	get root() {
		return this.#root;
	}
	get isDragSuppressingClick() {
		return this.#drag.isDragging && this.#drag.movedPastThreshold;
	}
	scrollIntoView(index) {
		if (this.#scroll.scrollIntoView(index, this.#heights, this.#rect.height)) this.#applyOffset();
	}
	/** With `clipInteractive`: enables exactly the controls wholly inside the region right now. */
	syncInteractivity() {
		if (this.#clipInteractive && !this.#dragSuppressed) clipToViewport(this.content.list, this.#rect);
	}
	/**
	* Re-applies the offset after the caller changed the `heights` array it passed in (content drawn after the region
	* was built, so its size was not known yet): clamps to the new extent and redraws the scrollbar.
	*/
	refresh() {
		this.#applyOffset();
	}
	/** Scrolls by `amount` pixels (positive is down), clamped — a keyboard or pad's page step. */
	scrollByPx(amount) {
		if (this.#scroll.scrollByPx(amount, this.#heights, this.#rect.height)) this.#applyOffset();
	}
	#onShutdown = () => this.destroy();
	#destroyed = false;
	/** The root went away under us (its container was cleared): drop every listener, but don't destroy it again. */
	#onRootDestroyed = () => this.#teardown(false);
	destroy() {
		this.#teardown(true);
	}
	#teardown(destroyRoot) {
		if (this.#destroyed) return;
		this.#destroyed = true;
		this.#scene.events.off(__webpack_exports__default.Scenes.Events.SHUTDOWN, this.#onShutdown, this);
		this.#scene.input.off(__webpack_exports__default.Input.Events.POINTER_WHEEL, this.#onWheel, this);
		this.#scene.input.off(__webpack_exports__default.Input.Events.POINTER_DOWN, this.#onPointerDown, this);
		this.#scene.input.off(__webpack_exports__default.Input.Events.POINTER_MOVE, this.#onPointerMove, this);
		this.#scene.input.off(__webpack_exports__default.Input.Events.POINTER_UP, this.#onPointerUp, this);
		this.#scene.input.off(__webpack_exports__default.Input.Events.POINTER_UP_OUTSIDE, this.#onPointerUp, this);
		this.#scene.events.off(__webpack_exports__default.Scenes.Events.UPDATE, this.#onUpdate, this);
		this.#momentum.stop();
		clearMask(this.content);
		this.#maskShape.destroy();
		if (destroyRoot) this.#root.destroy(true);
	}
	#layoutMask() {
		const { rect } = this;
		this.#maskShape.clear().fillStyle(16777215).fillRect(rect.x, rect.y, rect.width, rect.height);
		this.#track.setPosition(rect.x + rect.width - SCROLLBAR_WIDTH, rect.y).setSize(SCROLLBAR_WIDTH, rect.height);
	}
	#onWheel(pointer, _objects, _dx, dy) {
		if (!this.#enabled() || !pointInRect(pointer.x, pointer.y, this.#rect)) return;
		const amount = (pointer.event?.deltaMode ?? 1) === 0 ? dy : dy * WHEEL_LINE_PX;
		if (amount === 0) return;
		if (this.#scroll.scrollByPx(amount, this.#heights, this.#rect.height)) this.#applyOffset();
	}
	#inScrollbarColumn(x) {
		return x >= this.#rect.x + this.#rect.width - SCROLLBAR_HIT_WIDTH;
	}
	/** A control under the press took it over (a slider's sideways drag): the rest of this press scrolls nothing. */
	holdDrag() {
		this.#drag.hold();
	}
	#onPointerDown(pointer) {
		if (!this.#enabled() || !pointInRect(pointer.x, pointer.y, this.#rect) || this.#inScrollbarColumn(pointer.x)) return;
		this.#momentum.stop();
		this.#drag.start(pointer.id, pointer.y, pointer.downTime);
		this.#dragSuppressed = false;
	}
	#onPointerMove(pointer) {
		if (!pointer.isDown) return;
		const delta = this.#drag.move(pointer.id, pointer.y, this.#scene.time.now);
		if (delta === null) return;
		if (this.#drag.movedPastThreshold && !this.#dragSuppressed) {
			this.#dragSuppressed = true;
			setAllInteractiveEnabled(this.content.list, false);
		}
		if (this.#scroll.scrollByPx(delta, this.#heights, this.#rect.height)) this.#applyOffset();
	}
	#onPointerUp(pointer) {
		const result = this.#drag.end(pointer.id, this.#scene.time.now);
		if (!result) return;
		if (this.#dragSuppressed) {
			this.#dragSuppressed = false;
			setAllInteractiveEnabled(this.content.list, true);
			this.syncInteractivity();
		}
		if (result.wasTap) return;
		this.#momentum.start(result.velocityPxPerMs);
	}
	#onUpdate(_time, deltaMs) {
		if (this.#destroyed || !this.#momentum.active) return;
		const delta = this.#momentum.tick(deltaMs);
		if (delta === 0) return;
		if (!this.#scroll.scrollByPx(delta, this.#heights, this.#rect.height)) {
			this.#momentum.stop();
			return;
		}
		this.#applyOffset();
	}
	#applyOffset() {
		if (this.#destroyed) return;
		this.#scroll.clamp(this.#heights, this.#rect.height);
		const offset = this.#scroll.offsetPx;
		this.content.setPosition(0, -offset);
		markRenderDirty();
		const thumb = variableThumbOf(offset, this.#heights, this.#rect.height);
		this.#thumb.setVisible(thumb !== null);
		this.#track.setVisible(thumb !== null);
		if (thumb) {
			this.#thumb.setPosition(this.#rect.x + this.#rect.width - SCROLLBAR_WIDTH, this.#rect.y + thumb.top * this.#rect.height);
			this.#thumb.setSize(SCROLLBAR_WIDTH, Math.max(16, thumb.size * this.#rect.height));
		}
		this.syncInteractivity();
		this.#onScroll?.(offset);
	}
};
export { VariableListScroll as n, McScrollRegion as t };
