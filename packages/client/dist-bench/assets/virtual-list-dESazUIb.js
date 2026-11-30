import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { M as Momentum, N as pointInRect, S as setMask, j as DragGesture, x as clearMask, y as paintPanel } from "./widgets-BW_6LTr4.js";
import { s as withinTapSlop } from "./tap-Dadqy6dX.js";
import { S as typeRole, b as surface } from "./tokens-73oS1jOt.js";
import { n as markRenderDirty } from "./idle-render-D-G2v3WN.js";
import { i as paintScrolledIn } from "./lazy-text-Co7sUOnp.js";
import { l as textStyle } from "./theme-Cwdm7LOU.js";
import { t as clipRowInteractivity } from "./scroll-clip-DAHuAiL_.js";
// src/view/list-scroll.ts
var OVERSCAN = 1;
var ListScroll = class {
	#offset = 0;
	/** Pixels scrolled down from the top. */
	get offsetPx() {
		return this.#offset;
	}
	/** Back to the top — a fresh list (a new filter, a new screen visit). */
	reset() {
		this.#offset = 0;
	}
	#maxOffset(count, rowHeight, viewportHeight) {
		return Math.max(0, count * rowHeight - viewportHeight);
	}
	/** Clamps the current offset to what `count` rows and a `viewportHeight`-tall panel actually allow — called by every method below, and safe to call after a filter narrows the list or the window resizes. */
	clamp(count, rowHeight, viewportHeight) {
		if (rowHeight <= 0) return;
		this.#offset = Math.min(Math.max(0, this.#offset), this.#maxOffset(count, rowHeight, viewportHeight));
	}
	/** The rows that need to be drawn right now: every row with any pixel in the panel, plus one row of overscan each side. */
	windowFor(count, rowHeight, viewportHeight) {
		if (count === 0 || rowHeight <= 0 || viewportHeight <= 0) return {
			start: 0,
			end: 0
		};
		this.clamp(count, rowHeight, viewportHeight);
		return {
			start: Math.max(0, Math.floor(this.#offset / rowHeight) - OVERSCAN),
			end: Math.min(count, Math.ceil((this.#offset + viewportHeight) / rowHeight) + OVERSCAN)
		};
	}
	/** Where row `index`'s top sits, in pixels from the panel's own top (negative or past the panel when it's only partly, or not at all, on screen). */
	rowTop(index, rowHeight) {
		return index * rowHeight - this.#offset;
	}
	/** Scrolls by a pixel delta (positive = down), clamped to the list's ends. Returns true when the view actually moved. */
	scrollByPx(deltaPx, count, rowHeight, viewportHeight) {
		const before = this.#offset;
		this.#offset = Math.min(Math.max(0, this.#offset + deltaPx), this.#maxOffset(count, rowHeight, viewportHeight));
		return this.#offset !== before;
	}
	/** Scrolls by whole rows — a keyboard/pad step, or a stepper button. */
	scrollByRows(rows, count, rowHeight, viewportHeight) {
		return this.scrollByPx(rows * rowHeight, count, rowHeight, viewportHeight);
	}
	/** A page: the panel's own height, less one row so the next page still shows a row of context, in `direction`. */
	scrollByPage(direction, count, rowHeight, viewportHeight) {
		const rows = Math.max(1, Math.floor(viewportHeight / rowHeight) - 1);
		return this.scrollByRows(direction * rows, count, rowHeight, viewportHeight);
	}
	/** Home. */
	scrollToStart(count, rowHeight, viewportHeight) {
		const before = this.#offset;
		this.#offset = 0;
		this.clamp(count, rowHeight, viewportHeight);
		return this.#offset !== before;
	}
	/** End. */
	scrollToEnd(count, rowHeight, viewportHeight) {
		const before = this.#offset;
		this.#offset = this.#maxOffset(count, rowHeight, viewportHeight);
		return this.#offset !== before;
	}
	/**
	* Scrolls the minimum distance so row `index` is entirely on screen — what
	* moving keyboard/pad focus onto an off-screen row does. Already-visible
	* stays put, so repeatedly focusing the same row never jitters the view.
	*/
	scrollIntoView(index, count, rowHeight, viewportHeight) {
		const top = index * rowHeight;
		const bottom = top + rowHeight;
		const before = this.#offset;
		if (top < this.#offset) this.#offset = top;
		else if (bottom > this.#offset + viewportHeight) this.#offset = bottom - viewportHeight;
		this.clamp(count, rowHeight, viewportHeight);
		return this.#offset !== before;
	}
};
/** The scroll thumb, as fractions of the track. Null when every row already fits — nothing to scroll. */
function thumbOf(offsetPx, count, rowHeight, viewportHeight) {
	const contentHeight = count * rowHeight;
	if (contentHeight <= viewportHeight || contentHeight <= 0) return null;
	const size = Math.min(1, viewportHeight / contentHeight);
	return {
		top: offsetPx / contentHeight,
		size
	};
}
// src/view/build-budget.ts
/**
* When a list's first build stops drawing rows for this frame (issue #722): once its budget is spent, but never before
* one row is drawn, so every frame of the build makes progress. No budget draws everything at once.
*/
function overBuildBudget(budgetMs, rowsDrawn, elapsedMs) {
	return budgetMs !== void 0 && rowsDrawn > 0 && elapsedMs > budgetMs;
}
// src/view/list-cursor.ts
function listWantsHandCursor(probe) {
	const { x, y, rect } = probe;
	if (x < rect.x || x > rect.x + rect.width || y < rect.y || y > rect.y + rect.height) return false;
	if (x >= rect.x + rect.width - probe.scrollbarWidth) return false;
	if (probe.rowIndex < 0 || probe.rowIndex >= probe.rowCount) return false;
	return probe.pressable;
}
// src/ui/virtual-list.ts
/**
* A virtualized, pixel-scrolling list of uniform-height rows — the Decks
* screen's deck list, the deck builder's pool browser, and Title's scenario
* and hero rosters (PLAN.md Phase 7 wave 1 client wiring; docs/phase4-screen-gaps.md
* §2 "S8. Searchable, scrollable roster").
*
* **Recreated every scene rebuild, like every other non-DOM widget on these
* screens** (buttons, labels, panels) — not persisted across
* `destroyChildren(scene)` the way `McTextInput` is. An earlier version
* tried to persist it (detach its root before the sweep, reattach after, the
* `McTextInput` pattern), and that was the wrong pattern here: a DOM input
* has to persist to keep browser focus and keystrokes, but this widget has
* no such state, and reattaching its container put it at the *front* of the
* new display list — ahead of everything the scene draws afterward in the
* same rebuild (a "rail" background, a header, the next control) — so those
* later elements rendered on top of the list instead of beside or behind it.
* Recreating it fresh each rebuild, in the normal draw order, puts it back
* where every other element on the screen already is: exactly where the
* scene's own layout code placed it.
*
* **What does persist is the scroll position**, in a `ListScroll` the caller
* owns and passes in (`ScrollOwner.scroll`) — a scene keeps one field across
* rebuilds, unaffected by this widget being destroyed and recreated around
* it. Within one widget's lifetime (between rebuilds), scrolling — wheel, the
* scrollbar thumb, keyboard/pad paging — only recycles rows and moves one
* transform; it never asks the scene to rebuild, which is what keeps it
* smooth at any list size. The scene calls `update(count, renderRow)` when
* the *data* changes (a filter, an import, a card added/removed).
*
* **Rows are recycled by index**, not rebuilt every frame: a row already
* drawn for the current window (plus one row of overscan each side, so a row
* scrolling in is already drawn before the mask exposes it — `ListScroll`'s
* own `windowFor`) is left alone; only the shared row layer's `y` moves. A
* row leaving the window is destroyed and one entering is drawn fresh via
* `renderRow`.
*
* **Owns its own background panel**, painted first inside its own container,
* so it is always behind its own rows regardless of what the scene draws
* before or after it — the fix for the same "wrong element on top" family of
* bug a scene-drawn background panel was exposed to.
*
* **Touch/mouse drag-to-scroll on the list body itself** (not just the
* scrollbar thumb) is handled by scene-level pointer listeners — never a
* `Zone` laid over the rows, which would swallow every row's own button —
* filtered to this list's rect, and driven by the pure `DragGesture`/
* `Momentum` classes (`view/drag-gesture.ts`) so the tap-vs-drag threshold
* and momentum decay are unit-testable without a canvas. A pointer that
* never moved past the threshold is a tap: `onRowActivate` fires for a row
* with no button of its own to click (Title's rosters); a pointer that moved
* is a drag, and its release seeds `Momentum`, decayed every frame until it's
* negligible or a scroll at an end reports no movement (`Momentum.stop`).
*
* **A row's own buttons still need two things this file doesn't own but
* makes possible**: `McButton`'s `clip` (a row reparented into the masked
* layer is still fully hit-testable outside the mask — Phaser's masks are
* visual only — so a row scrolled out of view, or the overscan row, must not
* respond to a stray click) and `suppressClick` (the drag that just ended
* must not also fire the button's own `pointerup`). `isDragSuppressingClick`
* and `rect` below are what a caller wires a row's `McButton`s to.
*/
var SCROLLBAR_WIDTH = 4;
/** Touch-friendly hit width for starting a scrollbar-thumb drag vs. a list-body drag — wider than the thumb's own thin visual. */
var SCROLLBAR_HIT_WIDTH = 20;
/** A traditional (non-pixel-mode) mouse wheel reports a handful of "lines"; this is how tall one line scrolls. */
var WHEEL_LINE_PX = 24;
var McVirtualList = class {
	#scene;
	#scroll;
	#root;
	#background;
	#rowLayer;
	#maskShape;
	#track;
	#thumb;
	#rows = /* @__PURE__ */ new Map();
	#destroyed = false;
	#markReady;
	/** Settles once the first build has drawn every row in the window (at once, without `buildBudgetMs`). */
	ready = new Promise((resolve) => {
		this.#markReady = resolve;
	});
	#onDestroy = [];
	#drag = new DragGesture();
	#activateOnHold;
	/** The press whose hold already activated its row: its release activates nothing. */
	#heldDownTime = null;
	#momentum = new Momentum();
	#rect;
	#rowHeight;
	#rowHeightOf;
	/** Variable rows only: each row's top from the list's own top, and every row's height summed. */
	#tops = [];
	#total = 0;
	#count;
	#renderRow;
	#onRowActivate;
	#rowPressableAt;
	#cursorBlocked;
	#inputBlocked;
	/** True while this list has set the scene's default cursor to the hand. */
	#handCursor = false;
	#thumbDragStartY = 0;
	#thumbDragStartOffset = 0;
	/** True once the current list-body drag has passed the tap threshold — see `ui/scroll-clip.ts`'s own doc comment on why every row is disabled for the duration rather than relying on each row's own `suppressClick`. */
	#dragSuppressed = false;
	/** Where the current list-body press began: the drag only measures up and down, so a tap is checked in both axes. */
	#downAt = null;
	#snapRows;
	#snapTimer = null;
	#hint;
	#hintLabel;
	#hintFade;
	constructor(scene, options) {
		this.#scene = scene;
		this.#rect = options.rect;
		this.#rowHeight = options.rowHeight;
		this.#rowHeightOf = options.rowHeightOf;
		this.#count = options.count;
		this.#measureRows();
		this.#renderRow = options.renderRow;
		this.#onRowActivate = options.onRowActivate;
		this.#rowPressableAt = options.rowPressableAt;
		this.#cursorBlocked = options.cursorBlocked;
		this.#inputBlocked = options.inputBlocked;
		this.#activateOnHold = options.activateOnHold === true;
		if (this.#activateOnHold) this.#drag = new DragGesture({ tapThresholdPx: 12 });
		this.#scroll = options.scroll;
		this.#snapRows = options.snapRows === true && !options.rowHeightOf;
		this.#hintFade = options.moreHint?.fadeTo ?? 0;
		this.#hint = options.moreHint ? scene.add.graphics() : null;
		this.#hintLabel = options.moreHint ? scene.add.text(0, 0, options.moreHint.moreLabel, textStyle({
			...typeRole.label,
			size: 11
		}, surface.ink.hex)).setOrigin(.5, 1).setLetterSpacing(1) : null;
		this.#background = options.background === false ? null : scene.add.graphics();
		this.#rowLayer = scene.add.container(0, 0);
		this.#maskShape = scene.make.graphics({}, false);
		setMask(this.#rowLayer, this.#maskShape, "world");
		this.#track = scene.add.rectangle(0, 0, SCROLLBAR_WIDTH, 10, surface.ink.hex, .12).setOrigin(0, 0);
		this.#thumb = scene.add.rectangle(0, 0, SCROLLBAR_WIDTH, 10, surface.ink.hex, .6).setOrigin(0, 0).setInteractive({ useHandCursor: true });
		scene.input.setDraggable(this.#thumb);
		this.#thumb.on("dragstart", (pointer) => {
			this.#thumbDragStartY = pointer.y;
			this.#thumbDragStartOffset = this.#scroll.offsetPx;
		});
		this.#thumb.on("drag", (pointer) => this.#onThumbDrag(pointer));
		this.#root = scene.add.container(0, 0, [
			...this.#background ? [this.#background] : [],
			this.#rowLayer,
			this.#track,
			this.#thumb,
			...this.#hint ? [this.#hint] : [],
			...this.#hintLabel ? [this.#hintLabel] : []
		]);
		scene.input.on(__webpack_exports__default.Input.Events.POINTER_WHEEL, this.#onWheel, this);
		scene.input.on(__webpack_exports__default.Input.Events.POINTER_DOWN, this.#onPointerDown, this);
		scene.input.on(__webpack_exports__default.Input.Events.POINTER_MOVE, this.#onPointerMove, this);
		scene.input.on(__webpack_exports__default.Input.Events.POINTER_UP, this.#onPointerUp, this);
		scene.input.on(__webpack_exports__default.Input.Events.POINTER_UP_OUTSIDE, this.#onPointerUp, this);
		scene.events.on(__webpack_exports__default.Scenes.Events.UPDATE, this.#onUpdate, this);
		scene.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => this.destroy());
		this.#layoutTrack();
		this.#redrawWindow(true, options.buildBudgetMs);
	}
	/** Variable-height rows: lays every row's top out once per count. A no-op for a uniform list. */
	#measureRows() {
		if (!this.#rowHeightOf) return;
		const tops = [];
		let y = 0;
		for (let i = 0; i < this.#count; i++) {
			tops.push(y);
			y += this.#rowHeightOf(i);
		}
		this.#tops = tops;
		this.#total = y;
	}
	/** What `ListScroll` is told the list is: `count` rows of `rowHeight`, or (variable rows) one row as tall as them all. */
	get #shape() {
		return this.#rowHeightOf ? {
			count: 1,
			rowHeight: this.#total
		} : {
			count: this.#count,
			rowHeight: this.#rowHeight
		};
	}
	#topOf(index) {
		return this.#rowHeightOf ? this.#tops[index] ?? this.#total : index * this.#rowHeight;
	}
	#heightOf(index) {
		return this.#rowHeightOf ? this.#rowHeightOf(index) : this.#rowHeight;
	}
	/** Repositions and resizes in place, preserving scroll position (clamped). */
	layout(rect) {
		this.#rect = rect;
		this.#layoutTrack();
		this.#scroll.clamp(this.#shape.count, this.#shape.rowHeight, this.#rect.height);
		this.#redrawWindow(true);
	}
	/** The data changed (a filter, an import, an edit): redraws every row currently in the visible window with the new renderer. Scroll position is preserved (clamped to the new count). */
	update(count, renderRow) {
		this.#count = count;
		this.#measureRows();
		this.#renderRow = renderRow;
		this.#scroll.clamp(this.#shape.count, this.#shape.rowHeight, this.#rect.height);
		this.#redrawWindow(true);
	}
	get count() {
		return this.#count;
	}
	/**
	* Something the drawn rows wait for has arrived (card art): each row with a `refresh` fills itself in. A row is not
	* redrawn for this: `update`'s redraw of every visible row, once a frame for as long as art kept arriving, is what
	* made scrolling through cards not seen yet crawl (#631).
	*/
	refreshRows() {
		for (const row of this.#rows.values()) row.refresh?.();
	}
	/**
	* True while a drag on this list's body has moved past the tap threshold
	* and hasn't been released yet — what a row's own `McButton` should pass as
	* `suppressClick` so the pointerup that ends a drag doesn't also fire a
	* click on whatever it lands on.
	*/
	get isDragSuppressingClick() {
		return this.#drag.isDragging && this.#drag.movedPastThreshold;
	}
	/** The rect row `index` sits at right now (may be partly or wholly outside the list's own rect if it isn't on screen). */
	rectFor(index) {
		return {
			x: this.#rect.x,
			y: this.#rect.y + this.#topOf(index) - this.#scroll.offsetPx,
			width: this.#rect.width,
			height: this.#heightOf(index)
		};
	}
	/**
	* Scrolls the minimum distance to bring row `index` fully on screen, or only `span` of it (its top and height inside
	* the row), for a row taller than the list that holds several stops stacked (the Stats Overview's showcase).
	*/
	scrollIntoView(index, span) {
		if (!this.#rowHeightOf) {
			if (this.#scroll.scrollIntoView(index, this.#count, this.#rowHeight, this.#rect.height)) this.#redrawWindow(false);
			return;
		}
		const top = this.#topOf(index) + (span?.y ?? 0);
		const bottom = top + (span?.height ?? this.#heightOf(index));
		const offset = this.#scroll.offsetPx;
		const delta = top < offset ? top - offset : bottom > offset + this.#rect.height ? bottom - offset - this.#rect.height : 0;
		if (delta !== 0 && this.#scroll.scrollByPx(delta, 1, this.#total, this.#rect.height)) this.#redrawWindow(false);
	}
	scrollByPage(direction) {
		if (this.#rowHeightOf) {
			const page = Math.max(this.#rowHeight, this.#rect.height - this.#rowHeight);
			if (this.#scroll.scrollByPx(direction * page, 1, this.#total, this.#rect.height)) this.#redrawWindow(false);
			return;
		}
		if (this.#scroll.scrollByPage(direction, this.#count, this.#rowHeight, this.#rect.height)) this.#redrawWindow(false);
	}
	/** Scrolls by `amount` pixels (positive is down), clamped: the pad's right stick, a little each frame. */
	scrollByPx(amount) {
		const { count, rowHeight } = this.#shape;
		if (this.#scroll.scrollByPx(amount, count, rowHeight, this.#rect.height)) this.#redrawWindow(false);
		this.#settleSoon();
	}
	scrollToStart() {
		const { count, rowHeight } = this.#shape;
		if (this.#scroll.scrollToStart(count, rowHeight, this.#rect.height)) this.#redrawWindow(false);
	}
	scrollToEnd() {
		const { count, rowHeight } = this.#shape;
		if (this.#scroll.scrollToEnd(count, rowHeight, this.#rect.height)) this.#redrawWindow(false);
	}
	/** Runs `fn` once, when this list is destroyed — for a subscription whose life is the list's. */
	onDestroy(fn) {
		this.#onDestroy.push(fn);
	}
	/** Torn down at the start of every scene rebuild (not just on shutdown), so its listeners never double up across the fresh instance the scene creates next. */
	destroy() {
		this.#destroyed = true;
		this.#markReady();
		for (const fn of this.#onDestroy.splice(0)) fn();
		this.#setHandCursor(false);
		this.#snapTimer?.remove();
		this.#scene.input.off(__webpack_exports__default.Input.Events.POINTER_WHEEL, this.#onWheel, this);
		this.#scene.input.off(__webpack_exports__default.Input.Events.POINTER_DOWN, this.#onPointerDown, this);
		this.#scene.input.off(__webpack_exports__default.Input.Events.POINTER_MOVE, this.#onPointerMove, this);
		this.#scene.input.off(__webpack_exports__default.Input.Events.POINTER_UP, this.#onPointerUp, this);
		this.#scene.input.off(__webpack_exports__default.Input.Events.POINTER_UP_OUTSIDE, this.#onPointerUp, this);
		this.#scene.events.off(__webpack_exports__default.Scenes.Events.UPDATE, this.#onUpdate, this);
		this.#momentum.stop();
		for (const row of this.#rows.values()) for (const object of row.objects) object.destroy();
		this.#rows.clear();
		clearMask(this.#rowLayer);
		this.#maskShape.destroy();
		this.#root.destroy(true);
	}
	#layoutTrack() {
		const { rect } = this;
		this.#track.setPosition(rect.x + rect.width - SCROLLBAR_WIDTH, rect.y).setSize(SCROLLBAR_WIDTH, rect.height);
		this.#maskShape.clear().fillStyle(16777215).fillRect(rect.x, rect.y, rect.width, rect.height);
		if (this.#background) {
			this.#background.clear();
			paintPanel(this.#background, rect, "rail", "rest");
		}
	}
	get rect() {
		return this.#rect;
	}
	#onWheel(pointer, _objects, _dx, dy) {
		if (this.#inputBlocked?.()) return;
		const { rect } = this;
		if (pointer.x < rect.x || pointer.x > rect.x + rect.width || pointer.y < rect.y || pointer.y > rect.y + rect.height) return;
		const amount = (pointer.event?.deltaMode ?? 1) === 0 ? dy : dy * WHEEL_LINE_PX;
		if (amount === 0) return;
		const { count, rowHeight } = this.#shape;
		if (this.#scroll.scrollByPx(amount, count, rowHeight, this.#rect.height)) this.#redrawWindow(false);
		this.#settleSoon();
	}
	/** Snap-to-row lists: comes to rest on a row boundary once the wheel or the finger has stopped for a moment. */
	#settleSoon() {
		if (!this.#snapRows) return;
		this.#snapTimer?.remove();
		this.#snapTimer = this.#scene.time.delayedCall(140, () => this.#settle());
	}
	#settle() {
		if (!this.#snapRows || this.#drag.isDragging) return;
		const offset = this.#scroll.offsetPx;
		const target = Math.round(offset / this.#rowHeight) * this.#rowHeight;
		if (Math.abs(target - offset) < .5) return;
		const { count, rowHeight } = this.#shape;
		if (this.#scroll.scrollByPx(target - offset, count, rowHeight, this.#rect.height)) this.#redrawWindow(false);
	}
	#onThumbDrag(pointer) {
		const { count, rowHeight } = this.#shape;
		const contentHeight = count * rowHeight;
		if (contentHeight <= this.#rect.height) return;
		const trackHeight = this.#rect.height;
		const deltaPx = (pointer.y - this.#thumbDragStartY) / trackHeight * contentHeight;
		const target = this.#thumbDragStartOffset + deltaPx;
		if (this.#scroll.scrollByPx(target - this.#scroll.offsetPx, count, rowHeight, this.#rect.height)) this.#redrawWindow(false);
	}
	/** The scrollbar's own column — excluded from starting a body drag, so pressing the thumb doesn't also start a competing list-body drag. */
	#inScrollbarColumn(x) {
		return x >= this.#rect.x + this.#rect.width - SCROLLBAR_HIT_WIDTH;
	}
	#rowIndexAt(pointerY) {
		const y = pointerY - this.#rect.y + this.#scroll.offsetPx;
		if (!this.#rowHeightOf) return Math.floor(y / this.#rowHeight);
		for (let i = this.#tops.length - 1; i >= 0; i--) if (y >= this.#tops[i]) return y < this.#tops[i] + this.#heightOf(i) ? i : -1;
		return -1;
	}
	#onPointerDown(pointer) {
		if (this.#inputBlocked?.()) return;
		if (!pointInRect(pointer.x, pointer.y, this.#rect) || this.#inScrollbarColumn(pointer.x)) return;
		this.#momentum.stop();
		this.#drag.start(pointer.id, pointer.y, pointer.downTime);
		this.#dragSuppressed = false;
		this.#downAt = {
			x: pointer.x,
			y: pointer.y
		};
		this.#heldDownTime = null;
		if (!this.#activateOnHold || !this.#onRowActivate) return;
		const { downTime } = pointer;
		const downAt = this.#downAt;
		this.#scene.time.delayedCall(420, () => {
			if (!(pointer.isDown && pointer.downTime === downTime && this.#drag.isDragging) || this.#drag.movedPastThreshold || Math.hypot(pointer.x - downAt.x, pointer.y - downAt.y) > 12) return;
			const index = this.#rowIndexAt(pointer.y);
			if (index < 0 || index >= this.#count) return;
			this.#heldDownTime = downTime;
			this.#onRowActivate?.(index, pointer);
		});
	}
	/** The hand cursor over a pressable row, for a mouse: the row's tap has no game object to carry `useHandCursor`. */
	#setHandCursor(on) {
		if (on === this.#handCursor) return;
		this.#handCursor = on;
		this.#scene.input.setDefaultCursor(on ? "pointer" : "");
	}
	#updateCursor(pointer) {
		if (!this.#onRowActivate || !this.#rowPressableAt) return;
		if (pointer.wasTouch || this.#cursorBlocked?.()) {
			this.#setHandCursor(false);
			return;
		}
		const rowIndex = this.#rowIndexAt(pointer.y);
		this.#setHandCursor(listWantsHandCursor({
			x: pointer.x,
			y: pointer.y,
			rect: this.#rect,
			scrollbarWidth: SCROLLBAR_HIT_WIDTH,
			rowIndex,
			rowCount: this.#count,
			pressable: rowIndex >= 0 && rowIndex < this.#count && this.#rowPressableAt(rowIndex, pointer)
		}));
	}
	#onPointerMove(pointer) {
		this.#updateCursor(pointer);
		if (!pointer.isDown) return;
		const delta = this.#drag.move(pointer.id, pointer.y, this.#scene.time.now);
		if (delta === null) return;
		const wasSuppressed = this.#dragSuppressed;
		this.#dragSuppressed = this.#drag.movedPastThreshold;
		const shape = this.#shape;
		if (this.#scroll.scrollByPx(delta, shape.count, shape.rowHeight, this.#rect.height)) this.#redrawWindow(false);
		else if (wasSuppressed !== this.#dragSuppressed) this.#applyRowInteractivity();
	}
	#onPointerUp(pointer) {
		const result = this.#drag.end(pointer.id, this.#scene.time.now);
		if (!result) return;
		this.#dragSuppressed = false;
		this.#applyRowInteractivity();
		const downAt = this.#downAt;
		this.#downAt = null;
		if (this.#heldDownTime !== null && this.#heldDownTime === pointer.downTime) {
			this.#heldDownTime = null;
			return;
		}
		if (result.wasTap) {
			if (!this.#onRowActivate || !pointInRect(pointer.x, pointer.y, this.#rect) || this.#inScrollbarColumn(pointer.x)) return;
			if (downAt && !withinTapSlop(downAt, pointer)) return;
			const index = this.#rowIndexAt(pointer.y);
			if (index >= 0 && index < this.#count) this.#onRowActivate(index, pointer);
			return;
		}
		this.#momentum.start(result.velocityPxPerMs);
		if (!this.#momentum.active) this.#settle();
	}
	#onUpdate(_time, deltaMs) {
		if (!this.#momentum.active) return;
		const delta = this.#momentum.tick(deltaMs);
		if (!this.#momentum.active) this.#settle();
		if (delta === 0) return;
		const shape = this.#shape;
		if (!this.#scroll.scrollByPx(delta, shape.count, shape.rowHeight, this.#rect.height)) {
			this.#momentum.stop();
			return;
		}
		this.#redrawWindow(false);
	}
	/**
	* Recycles rows by index against the current scroll offset, then moves the
	* row layer by one transform — the operation every scroll change (wheel,
	* thumb drag, keyboard paging) reduces to, and the reason none of them
	* touch the owning scene.
	*/
	#redrawWindow(forceRedrawVisible, budgetMs) {
		const startedAt = performance.now();
		let deferred = false;
		const window = this.#windowNow();
		const wanted = /* @__PURE__ */ new Set();
		for (let i = window.start; i < window.end; i++) wanted.add(i);
		for (const [index, row] of this.#rows) if (!wanted.has(index) || forceRedrawVisible) {
			for (const object of row.objects) object.destroy();
			this.#rows.delete(index);
		}
		for (const index of wanted) {
			if (this.#rows.has(index)) continue;
			if (overBuildBudget(budgetMs, this.#rows.size, performance.now() - startedAt)) {
				deferred = true;
				break;
			}
			const zeroScrollRect = {
				x: this.#rect.x,
				y: this.#rect.y + this.#topOf(index),
				width: this.#rect.width,
				height: this.#heightOf(index)
			};
			const draw = () => this.#renderRow(index, zeroScrollRect);
			const row = forceRedrawVisible ? draw() : paintScrolledIn(draw);
			this.#rowLayer.add(row.objects);
			this.#rows.set(index, row);
		}
		this.#rowLayer.setPosition(0, -this.#scroll.offsetPx);
		markRenderDirty();
		this.#applyRowInteractivity();
		const shape = this.#shape;
		const thumb = thumbOf(this.#scroll.offsetPx, shape.count, shape.rowHeight, this.#rect.height);
		this.#thumb.setVisible(thumb !== null);
		this.#track.setVisible(thumb !== null);
		if (thumb) {
			this.#thumb.setPosition(this.#rect.x + this.#rect.width - SCROLLBAR_WIDTH, this.#rect.y + thumb.top * this.#rect.height);
			this.#thumb.setSize(SCROLLBAR_WIDTH, Math.max(16, thumb.size * this.#rect.height));
		}
		this.#drawHint(thumb !== null);
		if (deferred) this.#scene.events.once(__webpack_exports__default.Scenes.Events.POST_UPDATE, () => {
			if (!this.#destroyed) this.#redrawWindow(false, budgetMs);
		});
		else this.#markReady();
	}
	/** The bottom (and top) fade and the "more" cue, shown only while rows continue past that edge. */
	#drawHint(scrollable) {
		if (!this.#hint || !this.#hintLabel) return;
		this.#hint.clear();
		const { count, rowHeight } = this.#shape;
		const max = Math.max(0, count * rowHeight - this.#rect.height);
		const offset = this.#scroll.offsetPx;
		const { x, y, width, height } = this.#rect;
		const band = 26;
		const below = scrollable && offset < max - .5;
		const above = scrollable && offset > .5;
		if (below) {
			this.#hint.fillGradientStyle(this.#hintFade, this.#hintFade, this.#hintFade, this.#hintFade, 0, 0, 1, 1);
			this.#hint.fillRect(x, y + height - band, width, band);
		}
		if (above) {
			this.#hint.fillGradientStyle(this.#hintFade, this.#hintFade, this.#hintFade, this.#hintFade, 1, 1, 0, 0);
			this.#hint.fillRect(x, y, width, band);
		}
		this.#hintLabel.setVisible(below).setPosition(x + width / 2, y + height + 17);
	}
	/** The rows with any pixel on screen plus one row of overscan each side. */
	#windowNow() {
		if (!this.#rowHeightOf) return this.#scroll.windowFor(this.#count, this.#rowHeight, this.#rect.height);
		this.#scroll.clamp(1, this.#total, this.#rect.height);
		if (this.#count === 0 || this.#rect.height <= 0) return {
			start: 0,
			end: 0
		};
		const offset = this.#scroll.offsetPx;
		let first = 0;
		while (first + 1 < this.#count && this.#tops[first + 1] <= offset) first++;
		let last = first;
		while (last + 1 < this.#count && this.#tops[last + 1] < offset + this.#rect.height) last++;
		return {
			start: Math.max(0, first - 1),
			end: Math.min(this.#count, last + 2)
		};
	}
	/** Re-applies every currently-drawn row's own interactivity against its on-screen position and the current drag state — `ui/scroll-clip.ts`'s own doc comment. Cheap enough to call on every scroll tick: it only ever toggles `input.enabled`, never rebuilds a hit area. */
	#applyRowInteractivity() {
		for (const [index, row] of this.#rows) {
			const top = this.#topOf(index) - this.#scroll.offsetPx;
			clipRowInteractivity(row.objects, top, this.#heightOf(index), this.#rect.height, this.#dragSuppressed);
		}
	}
};
export { ListScroll as n, McVirtualList as t };
