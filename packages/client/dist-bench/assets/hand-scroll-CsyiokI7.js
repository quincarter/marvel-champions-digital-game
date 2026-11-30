import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { M as Momentum, O as bindHoldTarget } from "./widgets-BW_6LTr4.js";
// src/scenes/board/tap-target.ts
/**
* The table's card gesture: a tap acts; a press-and-hold or a right-click
* inspects.
*
* The table's primary gesture has to stay "tap the thing you mean", so
* Inspect takes the second gesture rather than a chrome button per card. The
* rules of the gesture — the hold threshold, how far a finger may wander —
* live in `view/hold-gesture.ts`; `ui/hold-target.ts` wires them to a zone.
*/
function addTapTarget(scene, rect, gesture) {
	const zone = scene.add.zone(rect.x, rect.y, rect.width, rect.height).setOrigin(0, 0);
	const { clip } = gesture;
	if (clip) zone.setInteractive({
		hitArea: new __webpack_exports__default.Geom.Rectangle(0, 0, rect.width, rect.height),
		hitAreaCallback: (area, x, y) => {
			if (!__webpack_exports__default.Geom.Rectangle.Contains(area, x, y)) return false;
			const at = zone.getWorldTransformMatrix();
			const worldX = at.tx + x;
			const worldY = at.ty + y;
			return worldX >= clip.x && worldX <= clip.x + clip.width && worldY >= clip.y && worldY <= clip.y + clip.height;
		},
		useHandCursor: true
	});
	else zone.setInteractive({ useHandCursor: true });
	bindHoldTarget(scene, zone, gesture);
	const { onHover } = gesture;
	if (onHover) zone.on("pointerover", (pointer) => {
		if (!pointer.wasTouch) onHover(true);
	}).on("pointerout", () => onHover(false));
}
// src/view/hand-scroll.ts
/**
* The tabbed hand's scroll state.
*
* The tabbed hand always shows every card at full size and scrolls. It used to
* collapse the overflow to spines behind a "Fan out"/"Collapse" pill; reported
* from play on a phone (2026-09-21), the collapsed row was never the one anyone
* wanted, so the pill and the mode are gone.
*
* Pulled out of `scenes/board/hand.ts` on its own: that file imports Phaser and
* the widget/theme layer at module scope, so nothing defined inside it can be
* unit tested without a canvas. Nothing here imports Phaser.
*/
/**
* The tabbed hand's horizontal scroll.
*
* `cardRow`'s own output never shrinks or shifts for the scroll; the draw
* subtracts `scrollX` from every slot's `x`, the same separation the phone tabs
* keep between "what the layout computed" and "what the player is currently
* looking at."
*/
var HandScroll = class {
	#redraw;
	/**
	* Moves what the last draw put on screen to a new `scrollX`, without redrawing. Set by a draw that built the row
	* as one translatable strip (`attach`). A board redraw rebuilds every `Text` on the table, each a canvas and a
	* texture upload; at one redraw per pointer move a drag froze a phone for the length of the gesture.
	*/
	#apply = null;
	/** In unscrolled-layout pixels — how far the row has been dragged or scrolled left. */
	#scrollX = 0;
	/** This draw's ceiling for `#scrollX`, re-measured by `drawHand` every draw. */
	#maxScroll = 0;
	/** The hand's own content rect, unscrolled — where a wheel gesture has to land to scroll it. */
	#contentRect = null;
	/** The coast after a flick. Lives here, not in a draw, so it survives whatever redraws happen under it. */
	#momentum = new Momentum();
	/**
	* The row under a finger: the content follows the pointer (so the scroll moves the other way), a new drag catches
	* a coasting row, and a flick hands its speed to the momentum.
	*/
	drag = {
		onDrag: (deltaX) => {
			this.#momentum.stop();
			this.scrollBy(-deltaX);
		},
		onDragEnd: (velocityPxPerMs) => this.#momentum.start(-velocityPxPerMs)
	};
	/** With `wheelWithinX`, a wheel gesture only scrolls the row while the pointer is between its left and right edges too. */
	#wheelWithinX;
	constructor(redraw, options = {}) {
		this.#redraw = redraw;
		this.#wheelWithinX = options.wheelWithinX ?? false;
	}
	get scrollX() {
		return this.#scrollX;
	}
	get canScroll() {
		return this.#maxScroll > 0;
	}
	/** How far this draw's row can scroll: 0 when every card is on screen. */
	get maxScroll() {
		return this.#maxScroll;
	}
	/** Records this draw's row, clamping the scroll to what now fits. Forgets the last draw's strip: it is gone. */
	measure(content, rowRight) {
		this.#apply = null;
		this.#maxScroll = Math.max(0, rowRight - (content.x + content.width));
		this.#scrollX = this.#maxScroll > 0 ? Math.min(this.#scrollX, this.#maxScroll) : 0;
		this.#contentRect = content;
	}
	/** The right stick: `scrollBy`, after ending any flick still carrying the row, as a wheel gesture does. */
	padScroll(delta) {
		this.#momentum.stop();
		this.scrollBy(delta);
	}
	/** Moves the scroll by a pixel delta (positive reveals more to the right), clamped to what the last draw measured. */
	scrollBy(delta) {
		if (this.#maxScroll <= 0) return;
		const next = Math.min(this.#maxScroll, Math.max(0, this.#scrollX + delta));
		if (next === this.#scrollX) return;
		this.#scrollX = next;
		if (this.#apply) this.#apply(next);
		else this.#redraw();
	}
	/** Once per frame (`Scene#update`): carries a flick on, and stops it dead at either end of the row. */
	tick(deltaMs) {
		if (!this.#momentum.active) return;
		const delta = this.#momentum.tick(deltaMs);
		if (delta === 0) return;
		const before = this.#scrollX;
		this.scrollBy(delta);
		if (this.#scrollX === before) this.#momentum.stop();
	}
	/** After `measure`: this draw's row can follow the scroll by itself, so a scroll no longer needs a redraw. */
	attach(apply) {
		this.#apply = apply;
	}
	/**
	* A wheel or trackpad gesture over the hand's own rect scrolls it
	* horizontally. The tabbed board is the only layout that ever needs
	* scrolling, so this is a no-op everywhere else.
	*/
	onWheel(pointer, _objects, deltaX, deltaY) {
		const rect = this.#contentRect;
		if (!rect || this.#maxScroll <= 0) return;
		if (pointer.y < rect.y || pointer.y > rect.y + rect.height) return;
		if (this.#wheelWithinX && (pointer.x === void 0 || pointer.x < rect.x || pointer.x > rect.x + rect.width)) return;
		this.#momentum.stop();
		this.scrollBy(deltaX !== 0 ? deltaX : deltaY);
	}
	/**
	* Scrolls just far enough that `drawn` — a slot as it was last drawn, scroll already subtracted — sits wholly
	* inside the row's content rect: keyboard/pad focus moving onto a card that is off the edge of the strip
	* (`scenes/setup-deal.ts#onIntent`) brings it on screen rather than ringing a card the player can't see. A slot
	* already fully visible, or wider than the viewport, leaves the scroll where it is.
	*/
	scrollIntoView(drawn) {
		const rect = this.#contentRect;
		if (!rect || this.#maxScroll <= 0) return;
		const left = rect.x;
		const right = rect.x + rect.width;
		if (drawn.x < left) this.scrollBy(drawn.x - left);
		else if (drawn.x + drawn.width > right && drawn.width <= rect.width) this.scrollBy(drawn.x + drawn.width - right);
	}
	/**
	* During a draw, after `measure` and before `attach`: moves the scroll just far enough that `slot` (as laid out,
	* no scroll subtracted) sits wholly inside the row. Nothing is redrawn: the draw in progress reads `scrollX` next.
	*/
	reveal(slot) {
		const rect = this.#contentRect;
		if (!rect || this.#maxScroll <= 0) return;
		const left = slot.x - this.#scrollX;
		const right = left + slot.width;
		let next = this.#scrollX;
		if (left < rect.x) next += left - rect.x;
		else if (right > rect.x + rect.width && slot.width <= rect.width) next += right - (rect.x + rect.width);
		this.#scrollX = Math.min(this.#maxScroll, Math.max(0, next));
	}
};
export { addTapTarget as n, HandScroll as t };
