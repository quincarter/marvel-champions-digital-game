import { n as __toESM, t as __commonJSMin } from "./rolldown-runtime-CO0Nlsmt.js";
import { _ as __webpack_exports__TintModes, a as __webpack_exports__Class, b as __webpack_exports__VERSION, c as __webpack_exports__Filters, d as __webpack_exports__Geom, f as __webpack_exports__Math, g as __webpack_exports__Structs, h as __webpack_exports__Scenes, i as __webpack_exports__Cameras, l as __webpack_exports__Game, m as __webpack_exports__Scene, n as __webpack_exports__BlendModes, o as __webpack_exports__Display, p as __webpack_exports__Renderer, r as __webpack_exports__CANVAS, s as __webpack_exports__Events, t as __webpack_exports__Actions, u as __webpack_exports__GameObjects, v as __webpack_exports__Tweens, x as __webpack_exports__default, y as __webpack_exports__Utils } from "./phaser.esm-BDwlYpnm.js";
import { S as typeRole, _ as signal, a as accent, b as surface, d as hit, f as ink, g as selectionRing, o as border, p as minType, v as statHue, x as threatMeter, y as status } from "./tokens-73oS1jOt.js";
import { a as fontFamilyOf, c as skin, l as textStyle, n as cssOf, t as caseOf } from "./theme-Cwdm7LOU.js";
import { i as onColorSchemeChange, o as schemeCss, t as colorScheme } from "./color-scheme-CdFQ4fsx.js";
import { I as cardHoverFactor } from "./input-shortcuts-BDd0Axu9.js";
import { t as CHROME_SCENES } from "./keys-cAzz-xfx.js";
import { v as ribbonHeight } from "./layout-DGbpO-ga.js";
import { a as tapId, o as PressArm, r as registerTap, s as withinTapSlop, t as noteTapFired } from "./tap-Dadqy6dX.js";
import { t as inputDevice } from "./input-device-Dd1CTaHi.js";
/**
* The area the popover may use, or null when it must not show at all.
*
* Off on every form factor but desktop, for a touch pointer, with the setting off, and whenever any overlay is up over
* the table. The one exception is the villain phase while docked beside the table: the table stays live, and the
* popover keeps to the table's side of the panel.
*/
function hoverArea(gate) {
	if (gate.formFactor !== "desktop" || !gate.mouse || cardHoverFactor(gate.scale) === null) return null;
	const villain = gate.overlays.includes(gate.villainPhaseKey);
	if (gate.overlays.filter((key) => key !== gate.villainPhaseKey).length > 0) return null;
	if (!villain) return gate.viewport;
	const panel = gate.dockPanel;
	if (!panel) return null;
	const right = Math.min(gate.viewport.x + gate.viewport.width, panel.x);
	return right > gate.viewport.x ? {
		...gate.viewport,
		width: right - gate.viewport.x
	} : null;
}
/**
* The villain phase's own cards (the enemy, the revealed encounter card, the interrupt card, the recap's thumbnails):
* the same desktop-and-mouse rule, and nothing over the phase. The choice sheet does not count: while it is above the
* phase the phase takes no input, and while it is under the phase it is hidden. The popover may use the whole screen.
*/
function villainHoverArea(gate) {
	if (gate.formFactor !== "desktop" || !gate.mouse || cardHoverFactor(gate.scale) === null) return null;
	return gate.overlays.length > 0 ? null : gate.viewport;
}
/** Whether a card drawn at `onTable` is small enough to be worth a larger copy. */
function hoverWorthShowing(onTable) {
	return onTable.height < 230;
}
function rectContains(rect, x, y) {
	return x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;
}
function overlapRatio(a, b) {
	const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
	const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
	if (w <= 0 || h <= 0) return 0;
	const inter = w * h;
	return inter / (a.width * a.height + b.width * b.height - inter);
}
/**
* The card under the pointer. `topmost` is the bounds of the topmost interactive thing at the pointer (null when
* nothing interactive is there): a card only counts when that is its own tap target, so a card with a button, a
* sheet or another card drawn over it is not hovered through it. Where several cards' rects hold the point (a
* stack, a chip inside a panel), the one the topmost thing is shaped like wins.
*/
function hoverCandidateAt(x, y, hitRects, topmost) {
	if (!topmost) return null;
	let best = null;
	let bestRatio = .6;
	for (const [id, rect] of hitRects) {
		if (!rectContains(rect, x, y)) continue;
		const ratio = overlapRatio(rect, topmost);
		if (ratio > bestRatio) {
			best = id;
			bestRatio = ratio;
		}
	}
	return best;
}
/** A slot key for one place a card is drawn: stable across redraws and scrolls when `where` is (a row index, a grid index). */
var hoverSlotOf = (cardId, where) => `${cardId}@${where}`;
/** The popover's own key for a plain-card slot: it must never equal an instance id, so the two share one pending/shown slot. */
var CARD_KEY_PREFIX = "card-id:";
var hoverKeyOfCardId = (slot) => `${CARD_KEY_PREFIX}${slot}`;
/** The slot a `hoverKeyOfCardId` key names, or null for an instance key. */
var slotOfHoverKey = (key) => key.startsWith(CARD_KEY_PREFIX) ? key.slice(8) : null;
/**
* The part of a card's rect that is inside the viewport of the scrolling list (or region) it sits in, or null when none
* of it is: a card scrolled out of the list's window, or only its overscan row, has no popover, and the pointer is
* only "over" the part the player can see.
*/
function clipHoverRect(rect, viewport) {
	const x = Math.max(rect.x, viewport.x);
	const y = Math.max(rect.y, viewport.y);
	const right = Math.min(rect.x + rect.width, viewport.x + viewport.width);
	const bottom = Math.min(rect.y + rect.height, viewport.y + viewport.height);
	return right > x && bottom > y ? {
		x,
		y,
		width: right - x,
		height: bottom - y
	} : null;
}
/** Whether a `through` card may be hovered under the topmost interactive bounds: nothing there, or a host that holds it. */
function hoverThroughHost(card, topmost, slack = 2) {
	if (!topmost) return true;
	return topmost.x <= card.x + slack && topmost.y <= card.y + slack && topmost.x + topmost.width >= card.x + card.width - slack && topmost.y + topmost.height >= card.y + card.height - slack;
}
/**
* The slot of the plain card under the pointer. Cards that are their own tap target follow `hoverCandidateAt`'s shape rule; `through`
* cards (see `HoverCardIdRect`) are allowed to sit under their host's zone or under no zone at all.
*/
function hoverCardIdAt(x, y, cards, topmost) {
	const own = /* @__PURE__ */ new Map();
	for (const [id, rect] of cards) if (!rect.through) own.set(id, rect);
	const found = hoverCandidateAt(x, y, own, topmost);
	if (found !== null) return found;
	for (const [id, rect] of cards) if (rect.through && rectContains(rect, x, y) && hoverThroughHost(rect, topmost)) return id;
	return null;
}
/**
* The popover is always at least this many times the card as it is drawn on screen, so hovering a card that is
* already as big as the setting's size (a deck builder cell on a wide window, the hero panel) still enlarges it
* (the owner, 2026-10-27).
*/
var HOVER_MIN_GROWTH = 1.5;
/**
* The card drawn in a row or wide panel, `artWidth` across, for `hoverCardSize`: the row's own rect is far wider than the
* card. A row with no card drawn in it has nothing to grow from, and its 1px square keeps a shape while the scan loads.
*/
function cardRectInRow(row, artWidth) {
	return artWidth > 0 ? {
		...row,
		width: artWidth,
		height: row.height - 6
	} : {
		...row,
		width: 1,
		height: 1
	};
}
/**
* The popover card's size: a card whose long side is `HOVER_BASE_LONG_SIDE` times the setting, or `HOVER_MIN_GROWTH`
* times the long side it is drawn at when that is larger, in the scan's shape (a sideways scheme's long side is its
* width), never larger than the area less its margins. `aspect` is the scan's width over height; without one the
* on-table rect's own shape stands in.
*/
function hoverCardSize(cardRect, aspect, scale, area, margin = 8) {
	const factor = cardHoverFactor(scale) ?? 1;
	const ratio = aspect !== null && aspect > 0 ? aspect : cardRect.width / Math.max(1, cardRect.height);
	const onScreenLong = Math.max(cardRect.width, cardRect.height);
	const longSide = Math.max(168 * factor, onScreenLong * HOVER_MIN_GROWTH);
	let width = ratio >= 1 ? longSide : longSide * ratio;
	let height = width / ratio;
	const maxWidth = Math.max(1, area.width - margin * 2);
	const maxHeight = Math.max(1, area.height - margin * 2);
	const fit = Math.min(1, maxWidth / width, maxHeight / height);
	width *= fit;
	height *= fit;
	return {
		width,
		height
	};
}
/**
* Where the popover's top-left goes: beside the pointer on the right with a gap, flipped to the left when it would
* run off, centered on the pointer vertically, then clamped inside the area. The clamp is the last word, so nothing
* ever leaves the area; when it can't clear the pointer on either side it simply stays inside.
*/
function hoverPlacement(cursor, size, area, offset = 22, margin = 8) {
	const left = area.x + margin;
	const right = area.x + area.width - margin;
	const top = area.y + margin;
	const bottom = area.y + area.height - margin;
	let x = cursor.x + offset;
	if (x + size.width > right) x = cursor.x - offset - size.width;
	let y = cursor.y - size.height / 2;
	x = Math.max(left, Math.min(x, Math.max(left, right - size.width)));
	y = Math.max(top, Math.min(y, Math.max(top, bottom - size.height)));
	return {
		x,
		y
	};
}
/**
* The CSS `clip-path` that cuts a hover popover's rect out of a DOM text field, so the field stays in place and the
* card shows over it (a DOM element draws above the canvas). Empty when the popover misses the field. The hole is in
* percent of the field, so it holds whatever the canvas is scaled to.
*/
function fieldClipPath(field, popover) {
	if (!popover || field.width <= 0 || field.height <= 0) return "";
	const pct = (value, start, size) => Math.round(Math.max(0, Math.min(100, (value - start) / size * 100)) * 100) / 100;
	const left = pct(popover.x, field.x, field.width);
	const right = pct(popover.x + popover.width, field.x, field.width);
	const top = pct(popover.y, field.y, field.height);
	const bottom = pct(popover.y + popover.height, field.y, field.height);
	if (right <= left || bottom <= top) return "";
	return `polygon(evenodd, 0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 0%, ${`${left}% ${top}%, ${right}% ${top}%, ${right}% ${bottom}%, ${left}% ${bottom}%, ${left}% ${top}%`}, 0% 0%)`;
}
/** The state beside the popover card, one plain phrase each (never colour alone), in the order a player scans them. */
function hoverStateLines(state) {
	const lines = [];
	if (state.exhausted) lines.push("Exhausted");
	const damage = state.damageNote ?? (state.damage > 0 ? `${state.damage} damage` : null);
	if (damage) lines.push(damage);
	const threat = state.threatNote ?? (state.threat > 0 ? `${state.threat} threat` : null);
	if (threat) lines.push(threat);
	if (state.counterNote) lines.push(state.counterNote);
	for (const [name, count] of [
		["Stunned", state.statuses.stunned],
		["Confused", state.statuses.confused],
		["Tough", state.statuses.tough]
	]) if (count > 0) lines.push(count > 1 ? `${name} ×${count}` : name);
	if (state.attachments > 0) lines.push(`${state.attachments} attached`);
	return lines;
}
var DEFAULT_TALL_GROWTH = {
	up: 6,
	down: 0
};
/**
* A board scheme row's "tall" growth from the room it has: `freeAbove` between the text over the meter and the meter,
* `freeBelow` between the meter and the row's border. Upward first, as far as {@link TALL_METER_GROWTH}, then the rest
* downward; a slim side scheme row (its subtitle right on top of the meter) grows downward only.
*/
function tallGrowthFor(freeAbove, freeBelow) {
	const up = Math.max(0, Math.min(6, Math.floor(freeAbove)));
	return {
		up,
		down: Math.max(0, Math.min(6 - up, Math.floor(freeBelow)))
	};
}
/** The count's own box width in the "beside" style: about a third of the meter, never under 54px. */
function besideBoxWidth(meterWidth) {
	return Math.min(Math.max(54, Math.round(meterWidth * .3)), Math.round(meterWidth / 2));
}
/**
* The meter's parts for `style`. A chip's width depends on the drawn text, so `chipWidth` (the text's width plus its
* padding) is passed in once the count has been fitted; before that, pass 0 and read only `bar` and `countMaxWidth`.
*/
function threatMeterLayout(meter, style, chipWidth = 0, growth = DEFAULT_TALL_GROWTH) {
	if (style === "beside") {
		const boxWidth = besideBoxWidth(meter.width);
		const countBox = {
			x: meter.x + meter.width - boxWidth,
			y: meter.y,
			width: boxWidth,
			height: meter.height
		};
		return {
			bar: {
				...meter,
				width: Math.max(0, meter.width - boxWidth - 6)
			},
			countBox,
			countCenter: {
				x: countBox.x + boxWidth / 2,
				y: meter.y + meter.height / 2 - 1
			},
			countMaxWidth: boxWidth - 6,
			chip: false
		};
	}
	const bar = style === "tall" ? {
		...meter,
		y: meter.y - growth.up,
		height: meter.height + growth.up + growth.down
	} : { ...meter };
	const countCenter = {
		x: bar.x + bar.width / 2,
		y: bar.y + bar.height / 2 - 1
	};
	if (style === "outline") return {
		bar,
		countBox: null,
		countCenter,
		countMaxWidth: bar.width - 12,
		chip: false
	};
	const inset = (bar.height - (meter.height - 4)) / 2;
	const width = Math.min(bar.width - 4, chipWidth);
	return {
		bar,
		countBox: {
			x: bar.x + (bar.width - width) / 2,
			y: bar.y + inset,
			width,
			height: bar.height - inset * 2
		},
		countCenter,
		countMaxWidth: bar.width - 12,
		chip: true
	};
}
var HoldGesture = class {
	#options;
	#phase = "idle";
	#downX = 0;
	#downY = 0;
	/** Where the drag last was, and when — its own bookkeeping, never the framework's idea of "previous position". */
	#lastX = 0;
	#lastTimeMs = 0;
	#velocityPxPerMs = 0;
	/** This press became a drag. Outlives `up`, so the release speed can still be asked for after it. */
	#dragged = false;
	constructor(options) {
		this.#options = options;
	}
	/**
	* A press began on the control. `"inspect"`: inspect now (a right-click).
	* `"arm"`: start the hold timer. `"none"`: nothing to inspect, just wait for the release.
	*/
	down(x, y, rightButton) {
		this.#downX = x;
		this.#downY = y;
		this.#phase = "pressed";
		this.#dragged = false;
		this.#velocityPxPerMs = 0;
		if (!this.#options.canInspect) return "none";
		if (rightButton) {
			this.#phase = "inspected";
			return "inspect";
		}
		return "arm";
	}
	/**
	* The pressed pointer moved. True when this movement is part of a drag —
	* once a gesture reads as a drag it stays one for its whole length, so a
	* hold can't open Inspect out from under a scroll the player is mid-way through.
	*
	* With `y`, the axis is locked the way the table's own drag locks it (`TableDrag`): a press that travels further up
	* or down than sideways is the table's vertical scroll, and never also slides the row (or taps the control) on a
	* thumb's sideways drift.
	*/
	move(x, y) {
		if (this.#phase === "dragging") return true;
		if (this.#phase !== "pressed" || !this.#options.canDrag) return false;
		const dx = Math.abs(x - this.#downX);
		const dy = y === void 0 ? 0 : Math.abs(y - this.#downY);
		if (dx >= 12 && dx > dy) {
			this.#phase = "dragging";
			return true;
		}
		if (dy >= 12 && dy >= dx) this.#phase = "scrolled";
		return false;
	}
	/**
	* `move`, answering *how far*: the pixels the pointer traveled since the last call, or null when this movement
	* is not part of a drag. The drag starts from where it crossed the slop, so the row never jumps to catch up, and
	* every later call is measured from the one before — a reversal mid-gesture is just a delta of the other sign.
	*
	* Measured here rather than read off the framework's pointer: Phaser's `prevPosition` is per frame, and a phone
	* delivers several `touchmove`s in one, which double-counted some of a swipe and dropped the rest.
	*/
	dragDelta(x, timeMs, y) {
		const wasDragging = this.#phase === "dragging";
		if (!this.move(x, y)) return null;
		if (!wasDragging) {
			this.#dragged = true;
			this.#lastX = x;
			this.#lastTimeMs = timeMs;
			this.#velocityPxPerMs = 0;
			return 0;
		}
		const delta = x - this.#lastX;
		const dt = timeMs - this.#lastTimeMs;
		if (dt > 0) {
			const sample = delta / dt;
			this.#velocityPxPerMs = this.#velocityPxPerMs === 0 ? sample : this.#velocityPxPerMs * .4 + sample * .6;
			this.#lastTimeMs = timeMs;
		}
		this.#lastX = x;
		return delta;
	}
	/**
	* The drag's speed at release, in px/ms along x (signed like `dragDelta`) — 0 when the press was not a drag, or
	* the finger had already stopped (`idleMs` since its last movement) before it lifted: that is a placement, not a flick.
	*/
	releaseVelocity(timeMs, idleMs = 80) {
		if (!this.#dragged || timeMs - this.#lastTimeMs > idleMs) return 0;
		return this.#velocityPxPerMs;
	}
	/**
	* The hold timer fired. True when the press is still a hold: the same press
	* is still down, it never became a drag, and it is still within the slop of
	* where it began — wherever it wandered in between.
	*/
	holdElapsed(x, y, stillDown) {
		if (this.#phase !== "pressed") return false;
		if (!stillDown) {
			this.#phase = "idle";
			return false;
		}
		if (Math.hypot(x - this.#downX, y - this.#downY) > 12) return false;
		this.#phase = "inspected";
		return true;
	}
	/**
	* The press was released on the control. True when that release is a tap:
	* not a hold, not a right-click, not a drag, and not a touch the system took
	* away (`touchcancel` — a notification shade, a native long-press menu),
	* which the player never meant as anything. Given where it was released, a release past the slop from where the
	* press began is not a tap either: a control that cannot drag hears no moves, so a swipe across the table that
	* started on a card would otherwise read as a tap on it (and open Inspect on the hero card, under the tabbed board's
	* scroll).
	*/
	up(canceled, x, y) {
		const wandered = x !== void 0 && y !== void 0 && Math.hypot(x - this.#downX, y - this.#downY) > 12;
		const tapped = this.#phase === "pressed" && !canceled && !wandered;
		this.#phase = "idle";
		return tapped;
	}
	/**
	* True while the press is still undecided — it could yet be a tap, a hold or
	* a drag. Once it has resolved (inspected, dragging) it belongs to whatever
	* it became, wherever the pointer is released.
	*/
	get undecided() {
		return this.#phase === "pressed";
	}
	/** True between `down` and `up`. */
	get active() {
		return this.#phase !== "idle";
	}
};
// src/view/drag-gesture.ts
/**
* The pure geometry and timing behind touch/mouse drag-to-scroll —
* tap-vs-drag discrimination and momentum — kept out of `McVirtualList`
* (the Phaser class) so it's unit-testable without a canvas, the same
* boundary `ListScroll` already draws for scroll position.
*
* Two small pieces, used together by `ui/virtual-list.ts`:
* - `DragGesture` tracks one pointer's motion from press to release and
*   decides "was this a tap or a drag" and the release velocity.
* - `Momentum` takes that velocity and decays it every frame into a scroll
*   delta, until it's negligible or the list clamps at an end (the caller
*   stops it there — see `Momentum.stop`).
*/
var DEFAULT_TAP_THRESHOLD_PX = 6;
/**
* Tracks exactly one pointer at a time. A second pointer going down while the
* first is still dragging is ignored entirely (`start` returns false) — "a
* second touch mid-drag shouldn't jump the list."
*/
var DragGesture = class {
	#tapThresholdPx;
	#active = false;
	#pointerId = null;
	#startY = 0;
	#lastY = 0;
	#lastTimeMs = 0;
	#velocityPxPerMs = 0;
	#movedPastThreshold = false;
	/**
	* The press stopped being a scroll: it sat still for a long press (the finger is inspecting a card, not scrolling),
	* or a control under it took the drag (a slider going sideways). A held press never scrolls again until it lifts.
	*/
	#held = false;
	#startedAt = 0;
	constructor(options = {}) {
		this.#tapThresholdPx = options.tapThresholdPx ?? DEFAULT_TAP_THRESHOLD_PX;
	}
	get isDragging() {
		return this.#active;
	}
	/** True once the pointer currently (or most recently) tracked has moved past the tap threshold. */
	get movedPastThreshold() {
		return this.#movedPastThreshold;
	}
	/** A pointer went down. Returns false (and does nothing) if a different pointer is already being tracked. */
	start(pointerId, y, timeMs) {
		if (this.#active) return false;
		this.#active = true;
		this.#pointerId = pointerId;
		this.#startY = y;
		this.#lastY = y;
		this.#lastTimeMs = timeMs;
		this.#velocityPxPerMs = 0;
		this.#movedPastThreshold = false;
		this.#held = false;
		this.#startedAt = performance.now();
		return true;
	}
	/** A control under the press takes it over (a slider's sideways drag): the list stops following it. */
	hold() {
		if (this.#active) this.#held = true;
	}
	/**
	* The tracked pointer moved. Returns the scroll delta to apply (positive =
	* scroll forward/down — dragging a finger *up* reveals *later* content, the
	* same direction a real scrollbar thumb moves), or null when this isn't the
	* pointer being tracked (including "no drag in progress").
	*/
	move(pointerId, y, timeMs) {
		if (!this.#active || pointerId !== this.#pointerId) return null;
		if (!this.#movedPastThreshold && performance.now() - this.#startedAt >= 420) this.#held = true;
		if (this.#held) {
			this.#velocityPxPerMs = 0;
			this.#lastY = y;
			return 0;
		}
		const dy = y - this.#lastY;
		const dt = Math.max(1, timeMs - this.#lastTimeMs);
		this.#velocityPxPerMs = dy / dt;
		this.#lastY = y;
		this.#lastTimeMs = timeMs;
		if (Math.abs(y - this.#startY) > this.#tapThresholdPx) this.#movedPastThreshold = true;
		return -dy;
	}
	/**
	* The tracked pointer was released. Returns null when this isn't the
	* pointer being tracked. Otherwise ends the drag and reports whether it was
	* a tap and the release velocity (for `Momentum.start`).
	*/
	end(pointerId, _timeMs) {
		if (!this.#active || pointerId !== this.#pointerId) return null;
		const result = {
			wasTap: !this.#movedPastThreshold,
			velocityPxPerMs: -this.#velocityPxPerMs
		};
		this.#active = false;
		this.#pointerId = null;
		return result;
	}
	/** Drops the tracked pointer without reporting a result — the pointer left the canvas, or the list was rebuilt mid-drag. */
	cancel() {
		this.#active = false;
		this.#pointerId = null;
	}
};
var DEFAULT_DECAY_PER_MS = .006;
var DEFAULT_MIN_VELOCITY = .02;
/**
* A decaying scroll velocity after a flick. `tick` is called once per frame
* with the elapsed time and returns the pixel delta to apply that frame;
* `stop` is what the caller reaches for the instant a scroll hits an end (a
* `ListScroll.scrollByPx` that returned false, i.e. clamped) — momentum
* doesn't keep "pushing on the wall" for its own remaining decay.
*/
var Momentum = class {
	#decayPerMs;
	#minVelocityPxPerMs;
	#velocityPxPerMs = 0;
	constructor(options = {}) {
		this.#decayPerMs = options.decayPerMs ?? DEFAULT_DECAY_PER_MS;
		this.#minVelocityPxPerMs = options.minVelocityPxPerMs ?? DEFAULT_MIN_VELOCITY;
	}
	get active() {
		return Math.abs(this.#velocityPxPerMs) > this.#minVelocityPxPerMs;
	}
	/** Begins coasting at this release velocity (px/ms, signed — `DragGesture.end`'s `velocityPxPerMs`). Below the minimum, momentum simply never starts. */
	start(velocityPxPerMs) {
		this.#velocityPxPerMs = Math.abs(velocityPxPerMs) > this.#minVelocityPxPerMs ? velocityPxPerMs : 0;
	}
	stop() {
		this.#velocityPxPerMs = 0;
	}
	/** Advances by `dtMs`, decaying velocity, and returns the scroll delta (px) for this tick — 0 once stopped. */
	tick(dtMs) {
		if (!this.active) {
			this.#velocityPxPerMs = 0;
			return 0;
		}
		const delta = this.#velocityPxPerMs * dtMs;
		const decayFactor = Math.max(0, 1 - this.#decayPerMs * dtMs);
		this.#velocityPxPerMs *= decayFactor;
		if (Math.abs(this.#velocityPxPerMs) <= this.#minVelocityPxPerMs) this.#velocityPxPerMs = 0;
		return delta;
	}
};
/** Whether a point sits inside a rect — the "clip to the viewport" test both the drag/tap logic and `McButton`'s clip option share. */
function pointInRect(x, y, rect) {
	return x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;
}
// src/ui/hold-debug.ts
/**
* `?holddebug=1`: a log in the corner of what a press does, for a long press that only inspects once the finger lifts
* on a real phone (the owner, 2026-10-24; a phone emulator inspects mid-hold). It lists the browser's own touch and
* pointer events, Phaser's press, the hold timer firing (with whether the press still counted as down and how far it
* had moved) and Inspect opening, each with its time since the finger went down.
*
* Off unless asked for; `noteHold` is a no-op then.
*/
var log = null;
function holdDebugWanted(search) {
	return new URLSearchParams(search).get("holddebug") === "1";
}
/** A step of the hold gesture, from `ui/hold-target.ts`. */
function noteHold(line) {
	log?.(line);
}
function installHoldDebug(onSceneStart) {
	const box = document.createElement("div");
	box.style.cssText = "position:fixed;left:0;bottom:0;z-index:20;pointer-events:none;padding:2px 6px;max-width:90vw;font:11px/1.3 monospace;color:#0f0;background:rgba(0,0,0,0.8);white-space:pre";
	document.body.appendChild(box);
	const lines = [];
	let downAt = 0;
	let moves = 0;
	let startX = 0;
	let startY = 0;
	let far = 0;
	const write = (line) => {
		lines.push(`${Math.round(performance.now() - downAt).toString().padStart(5)} ms  ${line}`);
		while (lines.length > 14) lines.shift();
		box.textContent = lines.join("\n");
	};
	log = write;
	const opts = {
		capture: true,
		passive: true
	};
	window.addEventListener("touchstart", (event) => {
		downAt = performance.now();
		moves = 0;
		far = 0;
		const touch = event.touches[0];
		startX = touch?.clientX ?? 0;
		startY = touch?.clientY ?? 0;
		lines.length = 0;
		write("touchstart");
	}, opts);
	window.addEventListener("touchmove", (event) => {
		moves++;
		const touch = event.touches[0];
		if (touch) far = Math.max(far, Math.hypot(touch.clientX - startX, touch.clientY - startY));
		if (moves === 1 || moves % 10 === 0) write(`touchmove x${moves}, ${far.toFixed(1)} px from start`);
	}, opts);
	window.addEventListener("touchend", () => write(`touchend (${moves} moves, ${far.toFixed(1)} px)`), opts);
	window.addEventListener("touchcancel", () => write("touchcancel"), opts);
	window.addEventListener("pointercancel", () => write("pointercancel"), opts);
	window.addEventListener("contextmenu", () => write("contextmenu"), { capture: true });
	onSceneStart((key) => write(`scene start: ${key}`));
}
// src/ui/hold-target.ts
var livePresses = /* @__PURE__ */ new WeakMap();
function bindHoldTarget(scene, zone, handlers) {
	const { onInspect, onDrag, onDragEnd, key } = handlers;
	/** The press that began on this very zone, which it always has a claim on. */
	let own = null;
	/** The press in progress on `pointer`, when this zone has a claim on it. */
	const claim = (pointer) => {
		const press = livePresses.get(pointer);
		if (!press || press.downTime !== pointer.downTime) return null;
		if (press.gesture.undecided && press.gesture !== own && (key === void 0 || press.key !== key)) return null;
		return press.gesture;
	};
	zone.on("pointerdown", (pointer) => {
		const gesture = new HoldGesture({
			canInspect: onInspect !== void 0,
			canDrag: onDrag !== void 0
		});
		own = gesture;
		livePresses.set(pointer, {
			downTime: pointer.downTime,
			key,
			gesture
		});
		const began = gesture.down(pointer.x, pointer.y, pointer.rightButtonDown());
		noteHold(`phaser down (${began}${key ? `, ${key}` : ""})`);
		if (onDrag) followDrag(scene, pointer, gesture, onDrag, onDragEnd);
		if (began === "inspect") onInspect?.();
		if (began !== "arm") return;
		const { downTime } = pointer;
		scene.time.delayedCall(420, () => {
			const stillDown = pointer.isDown && pointer.downTime === downTime;
			const held = gesture.holdElapsed(pointer.x, pointer.y, stillDown);
			noteHold(`hold timer: down=${stillDown} inspect=${held} at ${Math.round(pointer.x)},${Math.round(pointer.y)}`);
			if (held) onInspect?.();
		});
	});
	zone.on("pointerup", (pointer) => {
		const gesture = claim(pointer);
		livePresses.delete(pointer);
		noteHold(`phaser up (${gesture ? "claimed" : "not this zone's"})`);
		if (!gesture) return;
		noteTapFired(scene, pointer);
		if (gesture.up(pointer.wasCanceled, pointer.x, pointer.y)) handlers.onTap();
	});
	const bounds = zone.getBounds();
	registerTap(scene, zone, () => key !== void 0 ? `hold:${key}` : tapId("hold", bounds), (pointer) => {
		const press = livePresses.get(pointer);
		if (press && press.downTime === pointer.downTime && press.key === key) {
			livePresses.delete(pointer);
			if (press.gesture.up(pointer.wasCanceled, pointer.x, pointer.y)) handlers.onTap();
			return;
		}
		if (pointer.button === 2) {
			onInspect?.();
			return;
		}
		if (pointer.upTime - pointer.downTime < 420) handlers.onTap();
	});
}
/**
* A drag-only surface under a scrollable row's controls: a sideways drag that starts anywhere on it (a gap between
* cards, the band above or below them, the caption) scrolls the row, and a press on it is never a tap. Drawn before
* the row's controls, so a press on a card or an arrow still goes to that control. The press is recorded like any
* card's, so a drag that ends over a card is that drag's, never the card's tap.
*/
function bindDragSurface(scene, zone, drag) {
	zone.on("pointerdown", (pointer) => {
		const gesture = new HoldGesture({
			canInspect: false,
			canDrag: true
		});
		livePresses.set(pointer, {
			downTime: pointer.downTime,
			key: void 0,
			gesture
		});
		gesture.down(pointer.x, pointer.y, pointer.rightButtonDown());
		const onDrag = (deltaX) => {
			noteTapFired(scene, pointer);
			drag.onDrag(deltaX);
		};
		followDrag(scene, pointer, gesture, onDrag, drag.onDragEnd);
	});
}
/**
* Follows one press's drag from the scene, not from the zone it began on.
*
* A zone only hears `pointermove` while the pointer is over it. Fed from the zones, a hand scroll stopped dead the
* moment a thumb drifted a few pixels above or below the row, or out past the last card, and picked up again — with
* a lurch — when it wandered back: swiping left, right and left again on a phone read as the row locking up. The
* scene hears every move wherever it lands, so the row follows the finger for the whole press, and the listeners go
* away with the release (or with the scene: `InputPlugin` drops every listener on shutdown).
*/
function followDrag(scene, pointer, gesture, onDrag, onDragEnd) {
	const { downTime } = pointer;
	const stop = () => {
		scene.input.off("pointermove", move);
		scene.input.off("pointerup", end);
		scene.input.off("pointerupoutside", end);
	};
	const move = (moved) => {
		if (moved !== pointer) return;
		if (pointer.downTime !== downTime || !pointer.isDown) return stop();
		const delta = gesture.dragDelta(pointer.x, scene.time.now, pointer.y);
		if (delta) onDrag(delta);
	};
	const end = (released) => {
		if (released !== pointer) return;
		stop();
		const velocity = gesture.releaseVelocity(scene.time.now);
		if (velocity !== 0) onDragEnd?.(velocity);
	};
	scene.input.on("pointermove", move);
	scene.input.on("pointerup", end);
	scene.input.on("pointerupoutside", end);
}
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/system/CheckPhaserVersion.js
var MainVersionNumber = 4;
var SubVersionNumber = 2;
var IsChecked = false;
var CheckPhaserVersion = function(minVersion) {
	if (IsChecked) return;
	if (minVersion === void 0) minVersion = SubVersionNumber;
	var version = __webpack_exports__VERSION.split(".");
	var mainVersion = parseInt(version[0]);
	if (mainVersion === MainVersionNumber) {
		var subVersion = parseInt(version[1]);
		if (subVersion < minVersion) console.error(`Minimum supported version : ${mainVersion}.${subVersion}`);
	} else console.error(`Can't supported version : ${mainVersion}`);
	IsChecked = true;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/renderer/WebGLRenderer.js
var SKIP_CHECK_BLEND_MODE$1 = __webpack_exports__BlendModes.SKIP_CHECK;
var WebGLRenderer$2 = function(renderer, container, drawingContext, parentMatrix, renderStep, displayList, displayListIndex) {
	var camera = drawingContext.camera;
	camera.addToRenderList(container);
	if (!container.layerRendererEnable) return;
	var rendererLayer = container.rendererLayer;
	if (!rendererLayer) return;
	var children = rendererLayer.list;
	var childCount = children.length;
	if (childCount === 0) return;
	var currentContext = drawingContext;
	rendererLayer.depthSort();
	var layerHasBlendMode = container.blendMode !== SKIP_CHECK_BLEND_MODE$1;
	var useStencilChildrenMask = container.childrenMaskGameObject && container.useStencilChildrenMask;
	if (!layerHasBlendMode && currentContext.blendMode !== 0) {
		currentContext = currentContext.getClone();
		currentContext.setBlendMode(0);
		currentContext.use();
	}
	if (useStencilChildrenMask) PushStencilMask(renderer, container.childrenMaskGameObject, currentContext);
	for (var i = 0; i < childCount; i++) {
		var child = children[i];
		if (!child.willRender(camera)) continue;
		if (!layerHasBlendMode && child.blendMode !== currentContext.blendMode && child.blendMode !== SKIP_CHECK_BLEND_MODE$1) {
			currentContext = currentContext.getClone();
			currentContext.setBlendMode(child.blendMode);
			currentContext.use();
		}
		child.renderWebGLStep(renderer, child, currentContext, void 0, void 0, children, i);
	}
	if (useStencilChildrenMask) PopStencilMask(renderer, container.childrenMaskGameObject, currentContext);
	if (currentContext !== drawingContext) currentContext.release();
};
var PushStencilMask = function(renderer, maskGameObject, drawingContext) {
	RenderStencilMask(renderer, maskGameObject, drawingContext, true);
};
var PopStencilMask = function(renderer, maskGameObject, drawingContext) {
	RenderStencilMask(renderer, maskGameObject, drawingContext, false);
};
var RenderStencilMask = function(renderer, maskGameObject, drawingContext, push) {
	var gl = renderer.gl;
	var opIncr = gl.INCR_WRAP;
	var opDecr = gl.DECR_WRAP;
	var fillOp = push ? opIncr : opDecr;
	var maskOp = push ? opDecr : opIncr;
	var currentContext = drawingContext.getClone();
	currentContext.setAlphaStrategy(renderer.config.stencilAlphaStrategy);
	currentContext.setColorWritemask(false, false, false, false);
	currentContext.setStencil(true, gl.ALWAYS, 0, 255, fillOp, fillOp, fillOp, 0, 255);
	currentContext.use();
	renderer.renderNodes.getNode("FillCamera").run(currentContext, 4278190080, drawingContext.useCanvas);
	currentContext = currentContext.getClone();
	currentContext.use();
	currentContext.setStencil(true, gl.ALWAYS, 0, 255, maskOp, maskOp, maskOp, 0, 255);
	maskGameObject.renderWebGLStep(renderer, maskGameObject, currentContext);
	currentContext.release();
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/renderer/CanvasRenderer.js
var CanvasRenderer$2 = function(renderer, container, camera) {
	camera.addToRenderList(container);
	if (!container.layerRendererEnable) return;
	var rendererLayer = container.rendererLayer;
	if (!rendererLayer) return;
	var children = rendererLayer.list;
	if (children.length === 0) return;
	rendererLayer.depthSort();
	var layerHasBlendMode = container.blendMode !== -1;
	if (!layerHasBlendMode) renderer.setBlendMode(0);
	if (container.mask) container.mask.preRenderCanvas(renderer, null, camera);
	for (var i = 0; i < children.length; i++) {
		var child = children[i];
		if (!child.willRender(camera)) continue;
		if (!layerHasBlendMode && child.blendMode !== renderer.currentBlendMode) renderer.setBlendMode(child.blendMode);
		child.renderCanvas(renderer, child, camera);
	}
	if (container.mask) container.mask.postRenderCanvas(renderer);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/renderer/Renderer.js
var Renderer_default = {
	renderWebGL: WebGLRenderer$2,
	renderCanvas: CanvasRenderer$2
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/renderer/ChildrenDisplayList.js
var List = __webpack_exports__Structs.List;
var StableSort = __webpack_exports__Utils.Array.StableSort;
var GameObjectEvents = __webpack_exports__GameObjects.Events;
var SceneEvents = __webpack_exports__Scenes.Events;
var ChildrenDisplayList = class extends List {
	constructor(parent) {
		super(parent.scene);
		this.parent = parent;
		this.scene = parent.scene;
		this.events = this.scene.sys.events;
		this.active = false;
		this.isRexContainerLiteLayer = true;
		this.sortChildrenFlag = false;
		this.addCallback = this.addChildCallback;
		this.removeCallback = this.removeChildCallback;
	}
	addChildCallback(gameObject) {
		var displayList = gameObject.displayList;
		if (displayList && displayList !== this) gameObject.removeFromDisplayList();
		if (gameObject.parentContainer) gameObject.parentContainer.remove(gameObject);
		if (!gameObject.displayList) {
			this.queueDepthSort();
			gameObject.displayList = this;
			gameObject.emit(GameObjectEvents.ADDED_TO_SCENE, gameObject, this.scene);
			this.events.emit(SceneEvents.ADDED_TO_SCENE, gameObject, this.scene);
		}
	}
	removeChildCallback(gameObject) {
		this.queueDepthSort();
		if (gameObject.displayList === this) gameObject.displayList = null;
		gameObject.emit(GameObjectEvents.REMOVED_FROM_SCENE, gameObject, this.scene);
		this.events.emit(SceneEvents.REMOVED_FROM_SCENE, gameObject, this.scene);
	}
	queueDepthSort() {
		this.sortChildrenFlag = true;
		return this;
	}
	depthSort() {
		if (!this.sortChildrenFlag || this.list.length < 2) {
			this.sortChildrenFlag = false;
			return this;
		}
		StableSort(this.list, this.sortByDepth);
		this.sortChildrenFlag = false;
		return this;
	}
	sortByDepth(childA, childB) {
		return childA._depth - childB._depth;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/utils/GetLocalState.js
var DegToRad$6 = __webpack_exports__Math.DegToRad;
var RadToDeg$3 = __webpack_exports__Math.RadToDeg;
var GetLocalState = function(gameObject) {
	if (!gameObject.hasOwnProperty("rexContainer")) {
		var rexContainer = {
			parent: null,
			self: null,
			layer: null,
			x: 0,
			y: 0,
			syncPosition: true,
			rotation: 0,
			syncRotation: true,
			scaleX: 0,
			scaleY: 0,
			syncScale: true,
			alpha: 0,
			syncAlpha: true,
			syncScrollFactor: true,
			syncCameraFilter: true,
			syncDisplayList: true,
			visible: true,
			active: true
		};
		Object.defineProperty(rexContainer, "angle", {
			get: function() {
				return RadToDeg$3(this.rotation);
			},
			set: function(value) {
				this.rotation = DegToRad$6(value);
			}
		});
		Object.defineProperty(rexContainer, "displayWidth", {
			get: function() {
				return gameObject.width * this.scaleX;
			},
			set: function(width) {
				this.scaleX = width / gameObject.width;
			}
		});
		Object.defineProperty(rexContainer, "displayHeight", {
			get: function() {
				return gameObject.height * this.scaleY;
			},
			set: function(height) {
				this.scaleY = height / gameObject.height;
			}
		});
		gameObject.rexContainer = rexContainer;
	}
	return gameObject.rexContainer;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/system/SortGameObjectsByDepth.js
var SortGameObjectsByDepth = function(gameObjects, descending) {
	if (gameObjects.length <= 1) return gameObjects;
	if (descending === void 0) descending = false;
	var itemList;
	for (var i = 0, cnt = gameObjects.length; i < cnt; i++) {
		var gameObject = gameObjects[i];
		if (gameObject.displayList) itemList = gameObject.displayList;
		else if (gameObject.parentContainer) itemList = gameObject.parentContainer.list;
		if (itemList) break;
	}
	if (!itemList) itemList = gameObject.scene.sys.displayList;
	if (itemList.depthSort) {
		itemList.depthSort();
		itemList = itemList.list;
	}
	if (descending) gameObjects.sort(function(childA, childB) {
		return itemList.indexOf(childB) - itemList.indexOf(childA);
	});
	else gameObjects.sort(function(childA, childB) {
		return itemList.indexOf(childA) - itemList.indexOf(childB);
	});
	return gameObjects;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/p3container/GetValidChildren.js
var GetSourceList = function(gameObject) {
	if (gameObject.displayList) return gameObject.displayList;
	else if (gameObject.parentContainer) return gameObject.parentContainer.list;
	return null;
};
var GetValidChildren = function(parent, includeParent) {
	if (includeParent === void 0) includeParent = true;
	var children = parent.getAllChildren(includeParent ? [parent] : void 0);
	var targetList = includeParent ? GetSourceList(parent) : null;
	children = children.filter(function(gameObject) {
		var sourceList = GetSourceList(gameObject);
		if (!sourceList) return false;
		if (!targetList) targetList = sourceList;
		return sourceList === targetList;
	});
	return children;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/p3container/AddToContainer.js
var SetLayerState = function(gameObjects, layer) {
	for (var i = 0, cnt = gameObjects.length; i < cnt; i++) GetLocalState(gameObjects[i]).layer = layer;
};
var AddToContainer = function(p3Container, config) {
	if (config === void 0) config = {};
	var { includeParent = false, setLayerState = false, clearDepthSort = false } = config;
	var gameObjects = GetValidChildren(this, includeParent);
	SortGameObjectsByDepth(gameObjects);
	p3Container.add(gameObjects);
	if (setLayerState) SetLayerState(gameObjects, p3Container);
	if (clearDepthSort) p3Container.sortChildrenFlag = false;
	return gameObjects;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/Base.js
CheckPhaserVersion();
var Zone$2 = __webpack_exports__GameObjects.Zone;
var AddItem = __webpack_exports__Utils.Array.Add;
var RemoveItem$8 = __webpack_exports__Utils.Array.Remove;
var SKIP_CHECK_BLEND_MODE = __webpack_exports__BlendModes.SKIP_CHECK;
var Base$4 = class extends Zone$2 {
	constructor(scene, x, y, width, height) {
		if (x === void 0) x = 0;
		if (y === void 0) y = 0;
		if (width === void 0) width = 1;
		if (height === void 0) height = 1;
		super(scene, x, y, width, height);
		this.children = [];
		this.layerRendererEnable = false;
		this.rendererLayer = void 0;
		this.setBlendMode(SKIP_CHECK_BLEND_MODE);
	}
	destroy(fromScene) {
		if (!this.scene || this.ignoreDestroy) return;
		if (fromScene) {
			var child;
			for (var i = this.children.length - 1; i >= 0; i--) {
				child = this.children[i];
				if (!child.parentContainer && (!child.displayList || child.displayList === this.rendererLayer)) child.destroy(fromScene);
			}
		}
		this.clear(!fromScene);
		super.destroy(fromScene);
		this.rendererLayer = void 0;
	}
	contains(gameObject) {
		return this.children.indexOf(gameObject) !== -1;
	}
	add(gameObjects) {
		AddItem(this.children, gameObjects, 0, function(gameObject) {
			gameObject.once("destroy", this.onChildDestroy, this);
			this.addChildCallback(gameObject);
		}, this);
		return this;
	}
	remove(gameObjects, destroyChild) {
		RemoveItem$8(this.children, gameObjects, function(gameObject) {
			gameObject.off("destroy", this.onChildDestroy, this);
			this.removeChildCallback(gameObject, destroyChild);
			if (destroyChild) gameObject.destroy();
		}, this);
		return this;
	}
	addChildCallback(gameObject) {
		var layer = this.rendererLayer;
		if (layer) layer.add(gameObject);
	}
	removeChildCallback(gameObject, destroyChild) {
		var layer = this.rendererLayer;
		if (layer) layer.remove(gameObject);
	}
	onChildDestroy(child, fromScene) {
		this.remove(child, false);
	}
	clear(destroyChild) {
		var gameObject;
		var children = this.children.slice();
		for (var i = 0, cnt = children.length; i < cnt; i++) {
			gameObject = children[i];
			if (!gameObject) continue;
			gameObject.off("destroy", this.onChildDestroy, this);
			this.removeChildCallback(gameObject, destroyChild);
			if (destroyChild) gameObject.destroy();
		}
		this.children.length = 0;
		return this;
	}
	enableLayerRenderer() {
		if (this.layerRendererEnable) return this;
		this.layerRendererEnable = true;
		var rendererLayer = new ChildrenDisplayList(this);
		this.rendererLayer = rendererLayer;
		AddToContainer.call(this, rendererLayer, {
			includeParent: false,
			setLayerState: true,
			clearDepthSort: true
		});
		return this;
	}
	enableFilters() {
		if (this.filterCamera || !this.scene.renderer.gl) return this;
		this.enableLayerRenderer();
		this.setFiltersFocusContext(true);
		super.enableFilters();
		return this;
	}
};
var Components$1 = __webpack_exports__GameObjects.Components;
__webpack_exports__Class.mixin(Base$4, [Components$1.Alpha, Components$1.Flip]);
Object.assign(Base$4.prototype, Renderer_default);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/GetParent.js
var GetParent$1 = function(gameObject, name) {
	var parent;
	if (name === void 0) {
		if (gameObject.hasOwnProperty("rexContainer")) parent = gameObject.rexContainer.parent;
	} else {
		parent = GetParent$1(gameObject);
		while (parent) {
			if (parent.name === name) break;
			parent = GetParent$1(parent);
		}
	}
	return parent;
};
var GetTopmostParent$1 = function(gameObject) {
	var parent = GetParent$1(gameObject);
	while (parent) {
		gameObject = parent;
		parent = GetParent$1(parent);
	}
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/Parent.js
var Parent_default = {
	setParent(gameObject, parent) {
		if (parent === void 0) parent = this;
		var localState = GetLocalState(gameObject);
		if (parent) {
			localState.parent = parent;
			localState.self = gameObject;
		} else {
			localState.parent = null;
			localState.self = null;
		}
		return this;
	},
	getParent(gameObject, name) {
		if (typeof gameObject === "string") {
			name = gameObject;
			gameObject = void 0;
		}
		if (gameObject === void 0) gameObject = this;
		return GetParent$1(gameObject, name);
	},
	getTopmostParent(gameObject) {
		if (gameObject === void 0) gameObject = this;
		return GetTopmostParent$1(gameObject);
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/AddChild.js
var GetValue$90 = __webpack_exports__Utils.Objects.GetValue;
var BaseAdd = Base$4.prototype.add;
var Add$3 = function(gameObject, config) {
	this.setParent(gameObject);
	var state = GetLocalState(gameObject);
	SetupSyncFlags(state, config);
	this.resetChildState(gameObject).updateChildVisible(gameObject).updateChildActive(gameObject).updateChildScrollFactor(gameObject).updateChildMask(gameObject).updateCameraFilter(gameObject);
	BaseAdd.call(this, gameObject);
	SyncDisplayList.call(this, gameObject, state);
	return this;
};
var AddLocal = function(gameObject, config) {
	this.setParent(gameObject);
	var state = GetLocalState(gameObject);
	SetupSyncFlags(state, config);
	state.x = gameObject.x;
	state.y = gameObject.y;
	state.rotation = gameObject.rotation;
	state.scaleX = gameObject.scaleX;
	state.scaleY = gameObject.scaleY;
	state.alpha = gameObject.alpha;
	state.visible = gameObject.visible;
	state.active = gameObject.active;
	this.updateChildPosition(gameObject).updateChildAlpha(gameObject).updateChildVisible(gameObject).updateChildActive(gameObject).updateChildScrollFactor(gameObject).updateChildMask(gameObject);
	BaseAdd.call(this, gameObject);
	SyncDisplayList.call(this, gameObject, state);
	return this;
};
var SetupSyncFlags = function(state, config) {
	if (config === void 0) config = true;
	if (typeof config === "boolean") {
		state.syncPosition = config;
		state.syncRotation = config;
		state.syncScale = config;
		state.syncAlpha = config;
		state.syncScrollFactor = config;
		state.syncCameraFilter = config;
		state.syncDisplayList = config;
	} else {
		state.syncPosition = GetValue$90(config, "syncPosition", true);
		state.syncRotation = GetValue$90(config, "syncRotation", true);
		state.syncScale = GetValue$90(config, "syncScale", true);
		state.syncAlpha = GetValue$90(config, "syncAlpha", true);
		state.syncScrollFactor = GetValue$90(config, "syncScrollFactor", true);
		state.syncCameraFilter = GetValue$90(config, "syncCameraFilter", true);
		state.syncDisplayList = GetValue$90(config, "syncDisplayList", true);
	}
};
var SyncDisplayList = function(gameObject, state) {
	this.addToParentContainer(gameObject);
	if (state.syncDisplayList) this.addToPatentLayer(gameObject);
};
var AddChild_default = {
	add(gameObject) {
		if (Array.isArray(gameObject)) this.addMultiple(gameObject);
		else Add$3.call(this, gameObject);
		return this;
	},
	pin(gameObject, config) {
		if (Array.isArray(gameObject)) this.addMultiple(gameObject, config);
		else Add$3.call(this, gameObject, config);
		return this;
	},
	addMultiple(gameObjects) {
		var args = Array.from(arguments);
		for (var i = 0, cnt = gameObjects.length; i < cnt; i++) {
			args[0] = gameObjects[i];
			this.add.apply(this, args);
		}
		return this;
	},
	addLocal(gameObject) {
		if (Array.isArray(gameObject)) this.addMultiple(gameObject);
		else AddLocal.call(this, gameObject);
		return this;
	},
	pinLocal(gameObject, config) {
		if (Array.isArray(gameObject)) this.addMultiple(gameObject, config);
		else AddLocal.call(this, gameObject, config);
		return this;
	},
	addLocalMultiple(gameObjects) {
		for (var i = 0, cnt = gameObjects.length; i < cnt; i++) AddLocal.call(this, gameObjects[i]);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/RemoveChild.js
var BaseRemove = Base$4.prototype.remove;
var BaseClear = Base$4.prototype.clear;
var RemoveChild_default = {
	remove(gameObject, destroyChild) {
		if (GetParent$1(gameObject) !== this) return this;
		this.setParent(gameObject, null);
		BaseRemove.call(this, gameObject, destroyChild);
		return this;
	},
	unpin(gameObject, destroyChild) {
		if (GetParent$1(gameObject) !== this) return this;
		this.setParent(gameObject, null);
		BaseRemove.call(this, gameObject, destroyChild);
		return this;
	},
	clear(destroyChild) {
		var children = this.children;
		for (var i = 0, cnt = children.length; i < cnt; i++) {
			var child = children[i];
			this.setParent(child, null);
		}
		BaseClear.call(this, destroyChild);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/ChildState.js
var ChildState_default = {
	getLocalState(gameObject) {
		return GetLocalState(gameObject);
	},
	resetChildState(gameObject) {
		this.resetChildPositionState(gameObject).resetChildVisibleState(gameObject).resetChildAlphaState(gameObject).resetChildActiveState(gameObject);
		return this;
	},
	resetChildrenState(gameObjects) {
		for (var i = 0, cnt = gameObjects.length; i < cnt; i++) this.resetChildState(gameObjects[i]);
		return this;
	},
	syncProperties() {
		this.syncPosition().syncVisible().syncAlpha().syncActive().syncScrollFactor().syncMask();
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/Transform.js
var Transform_default = {
	worldToLocal(point) {
		point.x -= this.x;
		point.y -= this.y;
		var c = Math.cos(-this.rotation);
		var s = Math.sin(-this.rotation);
		var tx = point.x;
		var ty = point.y;
		point.x = tx * c - ty * s;
		point.y = tx * s + ty * c;
		point.x /= this.scaleX;
		point.y /= this.scaleY;
		return point;
	},
	localToWorld(point) {
		point.x *= this.scaleX;
		point.y *= this.scaleY;
		var c = Math.cos(this.rotation);
		var s = Math.sin(this.rotation);
		var tx = point.x;
		var ty = point.y;
		point.x = tx * c - ty * s;
		point.y = tx * s + ty * c;
		point.x += this.x;
		point.y += this.y;
		return point;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/utils/GetScale.js
var GetScale = function(a, b) {
	if (a === b) return 1;
	else return a / b;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/Position.js
var Position_default = {
	updateChildPosition(child) {
		if (child.isRexContainerLite) child.syncChildrenEnable = false;
		var localState = GetLocalState(child);
		var parent = localState.parent;
		if (localState.syncPosition) {
			child.x = localState.x;
			child.y = localState.y;
			parent.localToWorld(child);
		}
		if (localState.syncRotation) child.rotation = localState.rotation + parent.rotation;
		if (localState.syncScale) {
			child.scaleX = localState.scaleX * parent.scaleX;
			child.scaleY = localState.scaleY * parent.scaleY;
		}
		if (child.isRexContainerLite) {
			child.syncChildrenEnable = true;
			child.syncPosition();
		}
		return this;
	},
	syncPosition() {
		if (this.syncChildrenEnable) this.children.forEach(this.updateChildPosition, this);
		return this;
	},
	resetChildPositionState(child) {
		var localState = GetLocalState(child);
		var parent = localState.parent;
		localState.x = child.x;
		localState.y = child.y;
		parent.worldToLocal(localState);
		localState.scaleX = GetScale(child.scaleX, parent.scaleX);
		localState.scaleY = GetScale(child.scaleY, parent.scaleY);
		localState.rotation = child.rotation - parent.rotation;
		return this;
	},
	setChildPosition(child, x, y) {
		child.x = x;
		child.y = y;
		this.resetChildPositionState(child);
		return this;
	},
	setChildLocalPosition(child, x, y) {
		var localState = GetLocalState(child);
		localState.x = x;
		localState.y = y;
		this.updateChildPosition(child);
		return this;
	},
	resetLocalPositionState() {
		var parent = GetLocalState(this).parent;
		if (parent) parent.resetChildPositionState(this);
		return this;
	},
	getChildLocalX(child) {
		return GetLocalState(child).x;
	},
	getChildLocalY(child) {
		return GetLocalState(child).y;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/Rotation.js
var DegToRad$5 = __webpack_exports__Math.DegToRad;
var Rotation_default = {
	updateChildRotation(child) {
		var localState = GetLocalState(child);
		var parent = localState.parent;
		if (localState.syncRotation) child.rotation = parent.rotation + localState.rotation;
		return this;
	},
	syncRotation() {
		if (this.syncChildrenEnable) this.children.forEach(this.updateChildRotation, this);
		return this;
	},
	resetChildRotationState(child) {
		var localState = GetLocalState(child);
		var parent = localState.parent;
		localState.rotation = child.rotation - parent.rotation;
		return this;
	},
	setChildRotation(child, rotation) {
		child.rotation = rotation;
		this.resetChildRotationState(child);
		return this;
	},
	setChildAngle(child, angle) {
		child.angle = angle;
		this.resetChildRotationState(child);
		return this;
	},
	setChildLocalRotation(child, rotation) {
		var localState = GetLocalState(child);
		localState.rotation = rotation;
		this.updateChildRotation(child);
		return this;
	},
	setChildLocalAngle(child, angle) {
		var localState = GetLocalState(child);
		localState.rotation = DegToRad$5(angle);
		this.updateChildRotation(child);
		return this;
	},
	resetLocalRotationState() {
		var parent = GetLocalState(this).parent;
		if (parent) parent.resetChildRotationState(this);
		return this;
	},
	getChildLocalRotation(child) {
		return GetLocalState(child).rotation;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/Scale.js
var Scale_default = {
	updateChildScale(child) {
		var state = GetLocalState(child);
		var parent = state.parent;
		if (state.syncScale) {
			child.scaleX = parent.scaleX * state.scaleX;
			child.scaleY = parent.scaleY * state.scaleY;
		}
		return this;
	},
	syncScale() {
		if (this.syncChildrenEnable) this.children.forEach(this.updateChildScale, this);
		return this;
	},
	resetChildScaleState(child) {
		var state = GetLocalState(child);
		var parent = state.parent;
		state.scaleX = GetScale(child.scaleX, parent.scaleX);
		state.scaleY = GetScale(child.scaleY, parent.scaleY);
		return this;
	},
	setChildScale(child, scaleX, scaleY) {
		if (scaleY === void 0) scaleY = scaleX;
		child.scaleX = scaleX;
		child.scaleY = scaleY;
		this.resetChildScaleState(child);
		return this;
	},
	setChildScaleX(child, scaleX) {
		child.scaleX = scaleX;
		this.resetChildScaleState(child);
		return this;
	},
	setChildScaleY(child, scaleY) {
		child.scaleY = scaleY;
		this.resetChildScaleState(child);
		return this;
	},
	setChildLocalScale(child, scaleX, scaleY) {
		if (scaleY === void 0) scaleY = scaleX;
		var state = GetLocalState(child);
		state.scaleX = scaleX;
		state.scaleY = scaleY;
		this.updateChildScale(child);
		return this;
	},
	setChildLocalScaleX(child, scaleX) {
		var state = GetLocalState(child);
		state.scaleX = scaleX;
		this.updateChildScale(child);
		return this;
	},
	setChildLocalScaleY(child, scaleY) {
		var state = GetLocalState(child);
		state.scaleY = scaleY;
		this.updateChildScale(child);
		return this;
	},
	setChildDisplaySize(child, width, height) {
		child.setDisplaySize(width, height);
		this.resetChildScaleState(child);
		return this;
	},
	resetLocalScaleState() {
		var parent = GetLocalState(this).parent;
		if (parent) parent.resetChildScaleState(this);
		return this;
	},
	getChildLocalScaleX(child) {
		return GetLocalState(child).scaleX;
	},
	getChildLocalScaleY(child) {
		return GetLocalState(child).scaleY;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/Visible.js
var Visible_default = {
	updateChildVisible(child) {
		var localState = GetLocalState(child);
		var parent = localState.parent;
		var maskVisible = localState.hasOwnProperty("maskVisible") ? localState.maskVisible : true;
		child.visible = (parent ? parent.visible : true) && localState.visible && maskVisible;
		return this;
	},
	syncVisible() {
		if (this.syncChildrenEnable) this.children.forEach(this.updateChildVisible, this);
		return this;
	},
	resetChildVisibleState(child) {
		var localState = GetLocalState(child);
		if (localState.hasOwnProperty("maskVisible")) delete localState.maskVisible;
		localState.visible = child.visible;
		return this;
	},
	setChildVisible(child, visible) {
		this.setChildLocalVisible(child, visible);
		return this;
	},
	setChildLocalVisible(child, visible) {
		if (visible === void 0) visible = true;
		var localState = GetLocalState(child);
		localState.visible = visible;
		this.updateChildVisible(child);
		return this;
	},
	setChildMaskVisible(child, visible) {
		if (visible === void 0) visible = true;
		var localState = GetLocalState(child);
		localState.maskVisible = visible;
		this.updateChildVisible(child);
		return this;
	},
	resetLocalVisibleState() {
		var parent = GetLocalState(this).parent;
		if (parent) parent.resetChildVisibleState(this);
		return this;
	},
	getChildLocalVisible(child) {
		return GetLocalState(child).visible;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/Alpha.js
var Alpha_default = {
	updateChildAlpha(child) {
		var state = GetLocalState(child);
		var parent = state.parent;
		if (state.syncAlpha) child.alpha = parent.alpha * state.alpha;
		return this;
	},
	syncAlpha() {
		if (this.syncChildrenEnable) this.children.forEach(this.updateChildAlpha, this);
		return this;
	},
	resetChildAlphaState(child) {
		var state = GetLocalState(child);
		var parent = state.parent;
		state.alpha = GetScale(child.alpha, parent.alpha);
		return this;
	},
	setChildAlpha(child, alpha) {
		child.alpha = alpha;
		this.resetChildAlphaState(child);
		return this;
	},
	setChildLocalAlpha(child, alpha) {
		var state = GetLocalState(child);
		state.alpha = alpha;
		this.updateChildAlpha(child);
		return this;
	},
	resetLocalAlphaState() {
		var parent = GetLocalState(this).parent;
		if (parent) parent.resetChildAlphaState(this);
		return this;
	},
	getChildLocalAlpha(child) {
		return GetLocalState(child).alpha;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/Active.js
var Active_default = {
	updateChildActive(child) {
		var localState = GetLocalState(child);
		child.active = localState.parent.active && localState.active;
		return this;
	},
	syncActive() {
		if (this.syncChildrenEnable) this.children.forEach(this.updateChildActive, this);
		return this;
	},
	resetChildActiveState(child) {
		var localState = GetLocalState(child);
		localState.active = child.active;
		return this;
	},
	setChildActive(child, active) {
		child.active = active;
		this.resetChildActiveState(child);
		return this;
	},
	setChildLocalActive(child, active) {
		if (active === void 0) active = true;
		var localState = GetLocalState(child);
		localState.active = active;
		this.updateChildActive(child);
		return this;
	},
	resetLocalActiveState() {
		var parent = GetLocalState(this).parent;
		if (parent) parent.resetChildActiveState(this);
		return this;
	},
	getChildLocalActive(child) {
		return GetLocalState(child).active;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/ScrollFactor.js
var ScrollFactor_default = {
	updateChildScrollFactor(child) {
		var localState = GetLocalState(child);
		var parent = localState.parent;
		if (localState.syncScrollFactor) {
			child.scrollFactorX = parent.scrollFactorX;
			child.scrollFactorY = parent.scrollFactorY;
		}
		return this;
	},
	syncScrollFactor() {
		if (this.syncChildrenEnable) this.children.forEach(this.updateChildScrollFactor, this);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/CameraFilter.js
var CameraFilter_default = {
	updateCameraFilter(child) {
		var state = GetLocalState(child);
		var parent = state.parent;
		if (state.syncCameraFilter) child.cameraFilter = parent.cameraFilter;
		return this;
	},
	syncCameraFilter() {
		if (this.syncChildrenEnable) this.children.forEach(this.updateCameraFilter, this);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/Mask.js
var Mask_default = {
	updateChildMask(child) {
		if (this.mask == null) return this;
		if ((this.mask.hasOwnProperty("geometryMask") ? this.mask.geometryMask : this.mask.bitmapMask) !== child) child.mask = this.mask;
		return this;
	},
	syncMask() {
		if (this.syncChildrenEnable) this.children.forEach(this.updateChildMask, this);
		return this;
	},
	setMask(mask) {
		this.mask = mask;
		return this;
	},
	clearChildrenMask() {
		var children = this.children;
		for (var i = 0, cnt = children.length; i < cnt; i++) {
			var child = children[i];
			if (child.clearMask) child.clearMask(false);
			if (!child.hasOwnProperty("isRexContainerLite")) this.setChildMaskVisible(child);
		}
		return this;
	},
	clearMask(destroyMask) {
		if (destroyMask === void 0) destroyMask = false;
		if (destroyMask && this.mask) mask.destroy();
		this._mask = null;
		this.setChildMaskVisible(this);
		this.clearChildrenMask();
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/system/FilterDisplayGameObjects.js
var FilterDisplayGameObjects = function(gameObjects, referanceGameObject) {
	var targetDisplayList = referanceGameObject ? referanceGameObject.displayList : void 0;
	var targetParentContainer = referanceGameObject ? referanceGameObject.parentContainer : void 0;
	return gameObjects.filter(function(gameObject) {
		var displayList = gameObject.displayList;
		var parentContainer = gameObject.parentContainer;
		if (!displayList && !parentContainer) return false;
		if (!referanceGameObject) return true;
		if (displayList) return displayList === targetDisplayList;
		if (parentContainer) return parentContainer === targetParentContainer;
		return false;
	});
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/Depth.js
var Depth_default = {
	setDepth(value, containerOnly) {
		this.depth = value;
		if (!this.layerRendererEnable) {
			if (!containerOnly && this.children) {
				var children = this.getAllChildren();
				for (var i = 0, cnt = children.length; i < cnt; i++) children[i].depth = value;
			}
		}
		return this;
	},
	swapDepth(containerB) {
		var depthA = this.depth;
		var depthB = containerB.depth;
		this.setDepth(depthB);
		containerB.setDepth(depthA);
		return this;
	},
	incDepth(inc) {
		this.depth += inc;
		if (!this.layerRendererEnable) {
			if (this.children) {
				var children = this.getAllChildren();
				for (var i = 0, cnt = children.length; i < cnt; i++) children[i].depth += inc;
			}
		}
		return this;
	},
	bringToTop() {
		var displayList = this.displayList;
		if (!displayList) return this;
		if (!this.layerRendererEnable) {
			var children = this.getAllChildren([this]);
			SortGameObjectsByDepth(children, false);
			for (var i = 0, cnt = children.length; i < cnt; i++) {
				var child = children[i];
				if (displayList.exists(child)) displayList.bringToTop(child);
			}
		} else if (displayList.exists(this)) displayList.bringToTop(this);
		return this;
	},
	bringMeToTop() {
		return this.bringToTop();
	},
	sendToBack() {
		var displayList = this.displayList;
		if (!displayList) return this;
		if (!this.layerRendererEnable) {
			var children = this.getAllChildren([this]);
			SortGameObjectsByDepth(children, true);
			for (var i = 0, cnt = children.length; i < cnt; i++) {
				var child = children[i];
				if (displayList.exists(child)) displayList.sendToBack(child);
			}
		} else if (displayList.exists(this)) displayList.sendToBack(this);
		return this;
	},
	sendMeToBack() {
		return this.sendToBack();
	},
	moveDepthBelow(gameObject) {
		var displayList = this.displayList;
		if (!displayList) return this;
		if (gameObject.displayList !== displayList) return this;
		if (!this.layerRendererEnable) {
			var children = this.getAllChildren([this]);
			SortGameObjectsByDepth(children, false);
			for (var i = 0, cnt = children.length; i < cnt; i++) {
				var child = children[i];
				if (displayList.exists(child)) {
					displayList.moveBelow(gameObject, child);
					break;
				}
			}
		} else if (displayList.exists(this)) displayList.moveBelow(gameObject, this);
		return this;
	},
	moveMyDepthBelow(gameObject) {
		return this.moveDepthBelow(gameObject);
	},
	moveDepthAbove(gameObject) {
		var displayList = this.displayList;
		if (!displayList) return this;
		if (gameObject.displayList !== displayList) return this;
		if (!this.layerRendererEnable) {
			var children = this.getAllChildren([this]);
			SortGameObjectsByDepth(children, true);
			for (var i = 0, cnt = children.length; i < cnt; i++) {
				var child = children[i];
				if (displayList.exists(child)) {
					displayList.moveAbove(gameObject, child);
					break;
				}
			}
		} else if (displayList.exists(this)) displayList.moveAbove(gameObject, this);
		return this;
	},
	moveMyDepthAbove(gameObject) {
		return this.moveDepthAbove(gameObject);
	},
	bringChildToTop(child) {
		if (child === this && this.layerRendererEnable) return this;
		var gameObjects;
		if (child !== this && child.isRexContainerLite && !child.layerRendererEnable) {
			gameObjects = child.getAllChildren([child]);
			gameObjects = FilterDisplayGameObjects(gameObjects, child);
			gameObjects = SortGameObjectsByDepth(gameObjects, false);
		} else gameObjects = [child];
		var topChild;
		if (!this.layerRendererEnable) {
			var children = this.getAllChildren([this]);
			children = FilterDisplayGameObjects(children, child);
			children = SortGameObjectsByDepth(children, false);
			topChild = children[children.length - 1];
		} else topChild = this;
		for (var i = 0, cnt = gameObjects.length; i < cnt; i++) {
			var gameObject = gameObjects[i];
			if (topChild === gameObject) continue;
			if (gameObject !== this && topChild.displayList !== gameObject.displayList) continue;
			topChild.displayList.moveAbove(gameObject, topChild);
			topChild = gameObject;
		}
		return this;
	},
	sendChildToBack(child) {
		if (child === this && this.layerRendererEnable) return this;
		var gameObjects;
		if (child !== this && child.isRexContainerLite && !child.layerRendererEnable) {
			gameObjects = child.getAllChildren([child]);
			gameObjects = FilterDisplayGameObjects(gameObjects, child);
			gameObjects = SortGameObjectsByDepth(gameObjects, false);
		} else gameObjects = [child];
		var bottomChild;
		if (!this.layerRendererEnable) {
			var children = this.getAllChildren([this]);
			children = FilterDisplayGameObjects(children, child);
			children = SortGameObjectsByDepth(children, false);
			bottomChild = children[0];
		} else bottomChild = this;
		for (var i = gameObjects.length - 1; i >= 0; i--) {
			var gameObject = gameObjects[i];
			if (bottomChild === gameObject) continue;
			if (gameObject !== this && bottomChild.displayList !== gameObject.displayList) continue;
			bottomChild.displayList.moveBelow(gameObject, bottomChild);
			bottomChild = gameObject;
		}
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/utils/Traversal.js
var DepthFirstSearch = function(root, callback) {
	if (!callback(root) && root.isRexContainerLite) {
		var children = root.children;
		for (var i = 0, cnt = children.length; i < cnt; i++) DepthFirstSearch(children[i], callback);
	}
};
var BreadthFirstSearch = function(root, callback) {
	var queue = [root];
	while (queue.length > 0) {
		var current = queue.shift();
		if (!callback(current) && current.isRexContainerLite) queue.push(...current.children);
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/Children.js
var ArrayUtils$1 = __webpack_exports__Utils.Array;
var Children_default = {
	getChildren(out) {
		if (!out) out = this.children;
		else for (var i = 0, cnt = this.children.length; i < cnt; i++) out.push(this.children[i]);
		return out;
	},
	getAllChildren(out) {
		if (out === void 0) out = [];
		var root = this;
		BreadthFirstSearch(root, function(child) {
			if (child === root) return;
			out.push(child);
		});
		return out;
	},
	getAllVisibleChildren(out) {
		if (out === void 0) out = [];
		var root = this;
		BreadthFirstSearch(root, function(child) {
			if (child === root) return;
			if (!child.visible) return true;
			out.push(child);
		});
		return out;
	},
	bfs(callback, root) {
		if (root === void 0) root = this;
		BreadthFirstSearch(root, callback);
		return this;
	},
	dfs(callback, root) {
		if (root === void 0) root = this;
		DepthFirstSearch(root, callback);
		return this;
	},
	contains(gameObject) {
		var parent = GetParent$1(gameObject);
		if (!parent) return false;
		else if (parent === this) return true;
		else return this.contains(parent);
	},
	getByName(name, recursive) {
		if (!recursive) return ArrayUtils$1.GetFirst(this.children, "name", name);
		else {
			var queue = [this];
			var parent, child;
			while (queue.length) {
				parent = queue.shift();
				for (var i = 0, cnt = parent.children.length; i < cnt; i++) {
					child = parent.children[i];
					if (child.name === name) return child;
					else if (child.isRexContainerLite) queue.push(child);
				}
			}
			return null;
		}
	},
	getRandom(startIndex, length) {
		return ArrayUtils$1.GetRandom(this.children, startIndex, length);
	},
	getFirst(property, value, startIndex, endIndex) {
		return ArrayUtils$1.GetFirstElement(this.children, property, value, startIndex, endIndex);
	},
	getAll(property, value, startIndex, endIndex) {
		return ArrayUtils$1.GetAll(this.children, property, value, startIndex, endIndex);
	},
	count(property, value, startIndex, endIndex) {
		return ArrayUtils$1.CountAllMatching(this.children, property, value, startIndex, endIndex);
	},
	swap(child1, child2) {
		ArrayUtils$1.Swap(this.children, child1, child2);
		return this;
	},
	setAll(property, value, startIndex, endIndex) {
		ArrayUtils$1.SetAll(this.children, property, value, startIndex, endIndex);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/Tween.js
var GetLocalStates = function(gameObjects) {
	var localStates = [];
	for (var i = 0, cnt = gameObjects.length; i < cnt; i++) {
		var gameObject = gameObjects[i];
		if (!gameObject.hasOwnProperty("rexContainer")) continue;
		localStates.push(gameObject.rexContainer);
	}
	return localStates;
};
var GetScene = function(gameObjects) {
	for (var i = 0, cnt = gameObjects.length; i < cnt; i++) {
		var scene = gameObjects[i].scene;
		if (scene) return scene;
	}
	return null;
};
var UpdateChild = function(tween, key, target) {
	if (!target.parent) {
		tween.remove();
		return;
	}
	var parent = target.parent;
	var child = target.self;
	switch (key) {
		case "x":
		case "y":
			parent.updateChildPosition(child);
			break;
		case "angle":
		case "rotation":
			parent.updateChildRotation(child);
			break;
		case "scaleX":
		case "scaleY":
		case "displayWidth":
		case "displayHeight":
			parent.updateChildScale(child);
			break;
		case "alpha":
			parent.updateChildAlpha(child);
			break;
		default:
			parent.updateChildPosition(child);
			parent.updateChildRotation(child);
			parent.updateChildScale(child);
			parent.updateChildAlpha(child);
	}
};
var Tween_default = {
	tweenChild(tweenConfig) {
		var targets = tweenConfig.targets;
		if (!Array.isArray(targets)) targets = [targets];
		var scene = this.scene || GetScene(targets);
		if (!scene) return;
		tweenConfig.targets = GetLocalStates(targets);
		var tween = scene.tweens.add(tweenConfig);
		tween.on("update", UpdateChild);
		return tween;
	},
	tweenSelf(tweenConfig) {
		tweenConfig.targets = [this];
		return this.tweenChild(tweenConfig);
	},
	createTweenChildConfig(tweenConfig) {
		var targets = tweenConfig.targets;
		if (targets) {
			if (!Array.isArray(targets)) targets = [targets];
			tweenConfig.targets = GetLocalStates(targets);
		}
		var onUpdate = tweenConfig.onUpdate;
		tweenConfig.onUpdate = function(tween, target) {
			if (onUpdate) onUpdate(tween, target);
			UpdateChild(tween, void 0, target);
		};
		return tweenConfig;
	},
	tween(tweenConfig) {
		var scene = this.scene;
		if (!tweenConfig.targets) tweenConfig.targets = this;
		return scene.tweens.add(tweenConfig);
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/p3container/RemoveFromContainer.js
var ClearLayerState = function(gameObjects, layer) {
	for (var i = 0, cnt = gameObjects.length; i < cnt; i++) {
		var gameObject = gameObjects[i];
		if (!gameObject.hasOwnProperty("rexContainer")) continue;
		var state = GetLocalState(gameObject);
		if (state.layer === layer) state.layer = null;
	}
};
var RemoveFromContainer = function(p3Container, descending, addToScene) {
	if (!this.scene) return;
	var gameObjects = GetValidChildren(this);
	SortGameObjectsByDepth(gameObjects, descending);
	p3Container.remove(gameObjects);
	ClearLayerState(gameObjects, p3Container);
	if (addToScene) gameObjects.forEach(function(gameObject) {
		gameObject.addToDisplayList();
	});
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/system/IsLayerGameObject.js
var LayerClass$1 = __webpack_exports__GameObjects.Layer;
var IsLayerGameObject = function(gameObject) {
	return gameObject instanceof LayerClass$1;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/P3Container.js
var IsLayer = function(gameObject) {
	return gameObject && (IsLayerGameObject(gameObject) || gameObject.isRexContainerLiteLayer);
};
var P3Container_default = {
	addToContainer(p3Container) {
		this._setParentContainerFlag = true;
		AddToContainer.call(this, p3Container, {
			includeParent: true,
			setLayerState: false,
			clearDepthSort: false
		});
		this._setParentContainerFlag = false;
		return this;
	},
	addToLayer(layer) {
		AddToContainer.call(this, layer, {
			includeParent: true,
			setLayerState: false,
			clearDepthSort: false
		});
		return this;
	},
	removeFromContainer() {
		if (!this.parentContainer) return this;
		this._setParentContainerFlag = true;
		RemoveFromContainer.call(this, this.parentContainer, true, false);
		this._setParentContainerFlag = false;
		return this;
	},
	removeFromLayer(addToScene) {
		if (addToScene === void 0) addToScene = true;
		if (!IsLayer(this.displayList)) return this;
		RemoveFromContainer.call(this, this.displayList, false, addToScene);
		return this;
	},
	getParentContainer() {
		if (this.parentContainer) return this.parentContainer;
		var parent = this.getParent();
		while (parent) {
			var p3Container = parent.parentContainer;
			if (p3Container) return p3Container;
			parent = parent.getParent();
		}
		return null;
	},
	addToParentContainer(gameObject) {
		if (!gameObject.displayList) return this;
		var p3Container = this.getParentContainer();
		if (!p3Container) return this;
		if (gameObject.isRexContainerLite) gameObject.addToContainer(p3Container);
		else p3Container.add(gameObject);
		return this;
	},
	addToPatentLayer(gameObject) {
		if (!gameObject.displayList) return this;
		var parentLayer = this.displayList;
		if (parentLayer === gameObject.displayList) return this;
		if (IsLayer(parentLayer)) {
			if (gameObject.isRexContainerLite) gameObject.addToLayer(parentLayer);
			else parentLayer.add(gameObject);
		}
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/RendererLayer.js
var GetRendererLayer = function() {
	if (this.rendererLayer) return this.rendererLayer;
	var parent = this.getParent();
	while (parent) {
		if (parent.rendererLayer) return parent.rendererLayer;
		parent = parent.getParent();
	}
	return null;
};
var RendererLayer_default = {
	hasLayer() {
		return this.layerRendererEnable;
	},
	enableLayer() {
		this.enableLayerRenderer();
		return this;
	},
	getLayer() {
		this.enableLayerRenderer();
		return this;
	},
	addChildCallback(gameObject) {
		if (!gameObject.displayList) return;
		var layer = GetRendererLayer.call(this);
		if (!layer) return;
		if (layer === gameObject.displayList) return;
		if (gameObject.isRexContainerLite) AddToContainer.call(gameObject, layer, {
			includeParent: true,
			setLayerState: true,
			clearDepthSort: false
		});
		else layer.add(gameObject);
		var state = GetLocalState(gameObject);
		state.layer = layer;
	},
	removeChildCallback(gameObject, destroyChild) {
		var state = GetLocalState(gameObject);
		var layer = state.layer;
		if (!layer) return;
		if (gameObject.isRexContainerLite) gameObject.removeFromLayer(true);
		else layer.remove(gameObject);
		state.layer = null;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/size/GetDisplaySize.js
var GetDisplayWidth = function(gameObject) {
	if (gameObject.displayWidth !== void 0) return gameObject.displayWidth;
	else return gameObject.width;
};
var GetDisplayHeight = function(gameObject) {
	if (gameObject.displayHeight !== void 0) return gameObject.displayHeight;
	else return gameObject.height;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/bounds/GetBounds.js
var Rectangle$5 = __webpack_exports__Geom.Rectangle;
var Vector2 = __webpack_exports__Math.Vector2;
var RotateAround$5 = __webpack_exports__Math.RotateAround;
var P3Container$1 = __webpack_exports__GameObjects.Container;
var GetBounds = function(gameObject, output) {
	if (output === void 0) output = new Rectangle$5();
	else if (output === true) {
		if (GlobRect$2 === void 0) GlobRect$2 = new Rectangle$5();
		output = GlobRect$2;
	}
	if (gameObject.getBounds && !(gameObject instanceof P3Container$1)) return gameObject.getBounds(output);
	var TLx, TLy, TRx, TRy, BLx, BLy, BRx, BRy;
	if (gameObject.parentContainer) {
		var parentMatrix = gameObject.parentContainer.getBoundsTransformMatrix();
		GetTopLeft(gameObject, output);
		parentMatrix.transformPoint(output.x, output.y, output);
		TLx = output.x;
		TLy = output.y;
		GetTopRight(gameObject, output);
		parentMatrix.transformPoint(output.x, output.y, output);
		TRx = output.x;
		TRy = output.y;
		GetBottomLeft(gameObject, output);
		parentMatrix.transformPoint(output.x, output.y, output);
		BLx = output.x;
		BLy = output.y;
		GetBottomRight(gameObject, output);
		parentMatrix.transformPoint(output.x, output.y, output);
		BRx = output.x;
		BRy = output.y;
	} else {
		GetTopLeft(gameObject, output);
		TLx = output.x;
		TLy = output.y;
		GetTopRight(gameObject, output);
		TRx = output.x;
		TRy = output.y;
		GetBottomLeft(gameObject, output);
		BLx = output.x;
		BLy = output.y;
		GetBottomRight(gameObject, output);
		BRx = output.x;
		BRy = output.y;
	}
	output.x = Math.min(TLx, TRx, BLx, BRx);
	output.y = Math.min(TLy, TRy, BLy, BRy);
	output.width = Math.max(TLx, TRx, BLx, BRx) - output.x;
	output.height = Math.max(TLy, TRy, BLy, BRy) - output.y;
	return output;
};
var GlobRect$2 = void 0;
var GetTopLeft = function(gameObject, output, includeParent) {
	if (output === void 0) output = new Vector2();
	else if (output === true) {
		if (GlobVector === void 0) GlobVector = new Vector2();
		output = GlobVector;
	}
	if (gameObject.getTopLeft) return gameObject.getTopLeft(output, includeParent);
	output.x = gameObject.x - GetDisplayWidth(gameObject) * gameObject.originX;
	output.y = gameObject.y - GetDisplayHeight(gameObject) * gameObject.originY;
	return PrepareBoundsOutput(gameObject, output, includeParent);
};
var GetTopRight = function(gameObject, output, includeParent) {
	if (output === void 0) output = new Vector2();
	else if (output === true) {
		if (GlobVector === void 0) GlobVector = new Vector2();
		output = GlobVector;
	}
	if (gameObject.getTopRight) return gameObject.getTopRight(output, includeParent);
	output.x = gameObject.x - GetDisplayWidth(gameObject) * gameObject.originX + GetDisplayWidth(gameObject);
	output.y = gameObject.y - GetDisplayHeight(gameObject) * gameObject.originY;
	return PrepareBoundsOutput(gameObject, output, includeParent);
};
var GetBottomLeft = function(gameObject, output, includeParent) {
	if (output === void 0) output = new Vector2();
	else if (output === true) {
		if (GlobVector === void 0) GlobVector = new Vector2();
		output = GlobVector;
	}
	if (gameObject.getBottomLeft) return gameObject.getBottomLeft(output, includeParent);
	output.x = gameObject.x - GetDisplayWidth(gameObject) * gameObject.originX;
	output.y = gameObject.y - GetDisplayHeight(gameObject) * gameObject.originY + GetDisplayHeight(gameObject);
	return PrepareBoundsOutput(gameObject, output, includeParent);
};
var GetBottomRight = function(gameObject, output, includeParent) {
	if (output === void 0) output = new Vector2();
	else if (output === true) {
		if (GlobVector === void 0) GlobVector = new Vector2();
		output = GlobVector;
	}
	if (gameObject.getBottomRight) return gameObject.getBottomRight(output, includeParent);
	output.x = gameObject.x - GetDisplayWidth(gameObject) * gameObject.originX + GetDisplayWidth(gameObject);
	output.y = gameObject.y - GetDisplayHeight(gameObject) * gameObject.originY + GetDisplayHeight(gameObject);
	return PrepareBoundsOutput(gameObject, output, includeParent);
};
var GlobVector = void 0;
var PrepareBoundsOutput = function(gameObject, output, includeParent) {
	if (includeParent === void 0) includeParent = false;
	if (gameObject.rotation !== 0) RotateAround$5(output, gameObject.x, gameObject.y, gameObject.rotation);
	if (includeParent && gameObject.parentContainer) gameObject.parentContainer.getBoundsTransformMatrix().transformPoint(output.x, output.y, output);
	return output;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/bounds/GetBoundsOfGameObjects.js
var Rectangle$4 = __webpack_exports__Geom.Rectangle;
var Union = __webpack_exports__Geom.Rectangle.Union;
var GetBoundsOfGameObjects = function(gameObjects, out) {
	if (out === void 0) out = new Rectangle$4();
	else if (out === true) {
		if (GlobRect$1 === void 0) GlobRect$1 = new Rectangle$4();
		out = GlobRect$1;
	}
	out.setTo(0, 0, 0, 0);
	var gameObject;
	var firstClone = true;
	for (var i = 0, cnt = gameObjects.length; i < cnt; i++) {
		gameObject = gameObjects[i];
		if (!gameObject.getBounds) continue;
		var boundsRect = GetBounds(gameObject, true);
		if (firstClone) {
			out.setTo(boundsRect.x, boundsRect.y, boundsRect.width, boundsRect.height);
			firstClone = false;
		} else Union(boundsRect, out, out);
	}
	return out;
};
var GlobRect$1;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/object/Clear.js
var Clear = function(obj) {
	if (typeof obj !== "object" || obj === null) return obj;
	if (Array.isArray(obj)) obj.length = 0;
	else for (var key in obj) delete obj[key];
	return obj;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/object/Clone.js
/**
* Shallow Object Clone. Will not out nested objects.
* @param {object} obj JSON object
* @param {object} ret JSON object to return, set null to return a new object
* @returns {object} this object
*/
var Clone = function(obj, out) {
	var objIsArray = Array.isArray(obj);
	if (out === void 0) out = objIsArray ? [] : {};
	else Clear(out);
	if (objIsArray) {
		out.length = obj.length;
		for (var i = 0, cnt = obj.length; i < cnt; i++) out[i] = obj[i];
	} else for (var key in obj) out[key] = obj[key];
	return out;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/system/IsGameObject.js
var GameObjectClass = __webpack_exports__GameObjects.GameObject;
var LayerClass = __webpack_exports__GameObjects.Layer;
var IsGameObject = function(object) {
	return object instanceof GameObjectClass || object instanceof LayerClass;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/rendertexture/Snapshot.js
var GetValue$89 = __webpack_exports__Utils.Objects.GetValue;
var Snapshot = function(config) {
	if (!config) return;
	var gameObjects = config.gameObjects;
	if (!Array.isArray(gameObjects)) gameObjects = [gameObjects];
	var renderTexture = config.renderTexture;
	var saveTexture = config.saveTexture;
	var x = GetValue$89(config, "x", void 0);
	var y = GetValue$89(config, "y", void 0);
	var width = GetValue$89(config, "width", void 0);
	var height = GetValue$89(config, "height", void 0);
	var originX = GetValue$89(config, "originX", 0);
	var originY = GetValue$89(config, "originY", 0);
	var padding = GetValue$89(config, "padding", 0);
	var scrollX, scrollY;
	if (width === void 0 || height === void 0 || x === void 0 || y === void 0) {
		var bounds = GetBoundsOfGameObjects(gameObjects, true);
		if (x !== void 0 && y !== void 0) {
			width = Math.max(x - bounds.left, bounds.right - x) * 2;
			height = Math.max(y - bounds.top, bounds.bottom - y) * 2;
			originX = .5;
			originY = .5;
		} else {
			x = bounds.x;
			y = bounds.y;
			width = bounds.width;
			height = bounds.height;
			originX = 0;
			originY = 0;
		}
		scrollX = bounds.x;
		scrollY = bounds.y;
	} else {
		scrollX = x + (0 - originX) * width;
		scrollY = y + (0 - originY) * height;
	}
	scrollX -= padding;
	scrollY -= padding;
	width += padding * 2;
	height += padding * 2;
	var scene = gameObjects[0].scene;
	var textureManager = scene.sys.textures;
	if (saveTexture && !renderTexture) renderTexture = textureManager.addDynamicTexture(saveTexture, width, height);
	if (!renderTexture) renderTexture = scene.add.renderTexture(0, 0, width, height);
	if (renderTexture.setPosition) renderTexture.setPosition(x, y);
	if (renderTexture.width !== width || renderTexture.height !== height) renderTexture.setSize(width, height);
	if (renderTexture.setOrigin) renderTexture.setOrigin(originX, originY);
	renderTexture.camera.setScroll(scrollX, scrollY);
	gameObjects = SortGameObjectsByDepth(Clone(gameObjects));
	renderTexture.draw(gameObjects).render();
	if (saveTexture) {
		if (IsGameObject(renderTexture)) renderTexture.saveTexture(saveTexture);
		else if (renderTexture.key !== saveTexture) textureManager.renameTexture(renderTexture.key, key);
	}
	return renderTexture;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/RenderTexture.js
var RenderTexture_default = { snapshot(config) {
	var scaleXSave = this.scaleX;
	var scaleYSave = this.scaleY;
	var scale1 = scaleXSave === 1 && scaleYSave === 1;
	if (!scale1) this.setScale(1);
	if (config === void 0) config = {};
	config.gameObjects = this.getAllVisibleChildren();
	config.x = this.x;
	config.y = this.y;
	config.originX = this.originX;
	config.originY = this.originY;
	var rt = Snapshot(config);
	var isValidRT = !!rt.scene;
	if (!scale1) {
		this.setScale(scaleXSave, scaleYSave);
		if (isValidRT) rt.setScale(scaleXSave, scaleYSave);
	}
	return isValidRT ? rt : this;
} };
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/bounds/DrawBounds.js
var GetValue$88 = __webpack_exports__Utils.Objects.GetValue;
var DrawBounds$2 = function(gameObjects, graphics, config) {
	var strokeColor, lineWidth, fillColor, fillAlpha, padding, includeParent;
	if (typeof config === "number") strokeColor = config;
	else {
		strokeColor = GetValue$88(config, "color");
		lineWidth = GetValue$88(config, "lineWidth");
		fillColor = GetValue$88(config, "fillColor");
		fillAlpha = GetValue$88(config, "fillAlpha");
		padding = GetValue$88(config, "padding");
		includeParent = GetValue$88(config, "includeParent");
	}
	if (strokeColor === void 0) strokeColor = 16777215;
	if (lineWidth === void 0) lineWidth = 1;
	if (fillColor === void 0) fillColor = null;
	if (fillAlpha === void 0) fillAlpha = 1;
	if (padding === void 0) padding = 0;
	if (includeParent === void 0) includeParent = true;
	if (Array.isArray(gameObjects)) for (var i = 0, cnt = gameObjects.length; i < cnt; i++) Draw(gameObjects[i], graphics, strokeColor, lineWidth, fillColor, fillAlpha, padding, includeParent);
	else Draw(gameObjects, graphics, strokeColor, lineWidth, fillColor, fillAlpha, padding, includeParent);
};
var Draw = function(gameObject, graphics, strokeColor, lineWidth, fillColor, fillAlpha, padding, includeParent) {
	if (!(gameObject.getBounds || gameObject.width !== void 0 && gameObject.height !== void 0)) return;
	var p0 = GetTopLeft(gameObject, Points[0], includeParent);
	p0.x -= padding;
	p0.y -= padding;
	var p1 = GetTopRight(gameObject, Points[1], includeParent);
	p1.x += padding;
	p1.y -= padding;
	var p2 = GetBottomRight(gameObject, Points[2], includeParent);
	p2.x += padding;
	p2.y += padding;
	var p3 = GetBottomLeft(gameObject, Points[3], includeParent);
	p3.x -= padding;
	p3.y += padding;
	if (fillColor !== null) graphics.fillStyle(fillColor, fillAlpha).fillPoints(Points, true, true);
	if (strokeColor !== null) graphics.lineStyle(lineWidth, strokeColor).strokePoints(Points, true, true);
};
var Points = [
	{
		x: 0,
		y: 0
	},
	{
		x: 0,
		y: 0
	},
	{
		x: 0,
		y: 0
	},
	{
		x: 0,
		y: 0
	}
];
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/DrawBounds.js
var GetValue$87 = __webpack_exports__Utils.Objects.GetValue;
var DrawBounds$1 = function(graphics, config) {
	var drawContainer = GetValue$87(config, "drawContainer", true);
	var gameObjects = GetValue$87(config, "children");
	if (gameObjects === void 0) gameObjects = this.getAllVisibleChildren([this]);
	if (!drawContainer) gameObjects = gameObjects.filter(function(gameObject) {
		return !gameObject.isRexContainerLite;
	});
	DrawBounds$2(gameObjects, graphics, config);
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/origin/ChangeOrigin.js
var RotateAround$4 = __webpack_exports__Math.RotateAround;
var ChangeOrigin$1 = function(gameObject, originX, originY) {
	if (originY === void 0) originY = originX;
	var deltaXY = {
		x: (originX - gameObject.originX) * gameObject.displayWidth,
		y: (originY - gameObject.originY) * gameObject.displayHeight
	};
	RotateAround$4(deltaXY, 0, 0, gameObject.rotation);
	gameObject.originX = originX;
	gameObject.originY = originY;
	gameObject.x = gameObject.x + deltaXY.x;
	gameObject.y = gameObject.y + deltaXY.y;
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/ChangeOrigin.js
var ChangeOrigin = function(originX, originY) {
	this.syncChildrenEnable = false;
	ChangeOrigin$1(this, originX, originY);
	this.syncChildrenEnable = true;
	var children = this.getAllChildren();
	for (var i = 0, cnt = children.length; i < cnt; i++) this.resetChildPositionState(children[i]);
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/Methods.js
var methods$10 = {
	changeOrigin: ChangeOrigin,
	drawBounds: DrawBounds$1
};
Object.assign(methods$10, Parent_default, AddChild_default, RemoveChild_default, ChildState_default, Transform_default, Position_default, Rotation_default, Scale_default, Visible_default, Alpha_default, Active_default, ScrollFactor_default, CameraFilter_default, Mask_default, Depth_default, Children_default, Tween_default, P3Container_default, RendererLayer_default, RenderTexture_default);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/ContainerLite.js
var ContainerLite = class extends Base$4 {
	constructor(scene, x, y, width, height, children) {
		if (Array.isArray(width)) {
			children = width;
			width = void 0;
			height = void 0;
		}
		super(scene, x, y, width, height);
		this.type = "rexContainerLite";
		this.isRexContainerLite = true;
		this.syncChildrenEnable = true;
		this._active = true;
		this._mask = null;
		this._scrollFactorX = 1;
		this._scrollFactorY = 1;
		this._cameraFilter = 0;
		if (children) this.add(children);
	}
	destroy(fromScene) {
		if (!this.scene || this.ignoreDestroy) return;
		this.syncChildrenEnable = false;
		super.destroy(fromScene);
	}
	resize(width, height) {
		this.setSize(width, height);
		return this;
	}
	get x() {
		return this._x;
	}
	set x(value) {
		if (this._x === value) return;
		this._x = value;
		this.syncPosition();
	}
	get y() {
		return this._y;
	}
	set y(value) {
		if (this._y === value) return;
		this._y = value;
		this.syncPosition();
	}
	get rotation() {
		return super.rotation;
	}
	set rotation(value) {
		if (this.rotation === value) return;
		super.rotation = value;
		this.syncPosition();
	}
	get scaleX() {
		return super.scaleX;
	}
	set scaleX(value) {
		if (this.scaleX === value) return;
		super.scaleX = value;
		this.syncPosition();
	}
	get scaleY() {
		return super.scaleY;
	}
	set scaleY(value) {
		if (this.scaleY === value) return;
		super.scaleY = value;
		this.syncPosition();
	}
	get scale() {
		return super.scale;
	}
	set scale(value) {
		if (this.scale === value) return;
		super.scale = value;
		this.syncPosition();
	}
	get visible() {
		return super.visible;
	}
	set visible(value) {
		if (super.visible === value) return;
		super.visible = value;
		this.syncVisible();
	}
	get alpha() {
		return super.alpha;
	}
	set alpha(value) {
		if (super.alpha === value) return;
		super.alpha = value;
		this.syncAlpha();
	}
	get active() {
		return this._active;
	}
	set active(value) {
		if (this._active === value) return;
		this._active = value;
		this.syncActive();
	}
	get mask() {
		return this._mask;
	}
	set mask(mask) {
		if (this._mask === mask) return;
		this._mask = mask;
		if (!this.layerRendererEnable) this.syncMask();
	}
	get scrollFactorX() {
		return this._scrollFactorX;
	}
	set scrollFactorX(value) {
		if (this._scrollFactorX === value) return;
		this._scrollFactorX = value;
		this.syncScrollFactor();
	}
	get scrollFactorY() {
		return this._scrollFactorY;
	}
	set scrollFactorY(value) {
		if (this._scrollFactorY === value) return;
		this._scrollFactorY = value;
		this.syncScrollFactor();
	}
	get cameraFilter() {
		return this._cameraFilter;
	}
	set cameraFilter(value) {
		if (this._cameraFilter === value) return;
		this._cameraFilter = value;
		this.syncCameraFilter();
	}
	get list() {
		return this.children;
	}
	static GetParent(child) {
		return GetParent$1(child);
	}
	get parentContainer() {
		return this._parentContainer;
	}
	set parentContainer(value) {
		if (!this._parentContainer && !value) {
			this._parentContainer = value;
			return;
		}
		if (this.setParentContainerFlag) {
			this._parentContainer = value;
			return;
		}
		if (this._parentContainer && !value) {
			this.removeFromContainer();
			this._parentContainer = value;
		} else if (value) {
			this._parentContainer = value;
			this.addToContainer(value);
		} else this._parentContainer = value;
	}
	get setParentContainerFlag() {
		if (this._setParentContainerFlag) return true;
		var parent = GetParent$1(this);
		return parent ? parent.setParentContainerFlag : false;
	}
};
Object.assign(ContainerLite.prototype, methods$10);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/container/Container.js
var Container_default = ContainerLite;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/GetSizerConfig.js
var GetSizerConfig = function(gameObject) {
	if (!gameObject.hasOwnProperty("rexSizer")) gameObject.rexSizer = {};
	return gameObject.rexSizer;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/GetSizerConfig.js
function GetSizerConfig_default(gameObject) {
	if (gameObject === void 0) gameObject = this;
	return GetSizerConfig(gameObject);
}
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/GetChildPrevState.js
var GetChildPrevState = function(child) {
	var childConfig = GetSizerConfig(child);
	if (!childConfig.hasOwnProperty("prevState")) childConfig.prevState = {};
	return childConfig.prevState;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/system/IsCameraObject.js
var CameraClass = __webpack_exports__Cameras.Scene2D.BaseCamera;
var IsCameraObject = function(object) {
	return object instanceof CameraClass;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/system/GetViewport.js
var Rectangle$3 = __webpack_exports__Geom.Rectangle;
var GetViewport = function(scene, camera, out) {
	if (!IsCameraObject(camera)) {
		out = camera;
		camera = void 0;
	}
	if (out === void 0) out = new Rectangle$3();
	else if (out === true) out = globRect;
	if (camera) return scene.scale.getViewPort(camera, out);
	else return scene.scale.getViewPort(out);
};
var globRect = new Rectangle$3();
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/PushIntoBounds.js
var PushIntoBounds = function(bounds) {
	if (bounds === void 0) bounds = GetViewport(this.scene);
	this.left = Math.max(this.left, bounds.left);
	this.right = Math.min(this.right, bounds.right);
	this.top = Math.max(this.top, bounds.top);
	this.bottom = Math.min(this.bottom, bounds.bottom);
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/actions/AlignConst.js
var ALIGN = __webpack_exports__Display.Align;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/AlignConst.js
var AlignConst_default = {
	center: ALIGN.CENTER,
	left: ALIGN.LEFT_CENTER,
	right: ALIGN.RIGHT_CENTER,
	top: ALIGN.TOP_CENTER,
	bottom: ALIGN.BOTTOM_CENTER,
	"left-top": ALIGN.TOP_LEFT,
	"top-left": ALIGN.TOP_LEFT,
	"left-center": ALIGN.LEFT_CENTER,
	"center-left": ALIGN.LEFT_CENTER,
	"left-bottom": ALIGN.BOTTOM_LEFT,
	"bottom-left": ALIGN.BOTTOM_LEFT,
	"center-top": ALIGN.TOP_CENTER,
	"top-center": ALIGN.TOP_CENTER,
	"center-center": ALIGN.CENTER,
	"center-bottom": ALIGN.BOTTOM_CENTER,
	"bottom-center": ALIGN.BOTTOM_CENTER,
	"right-top": ALIGN.TOP_RIGHT,
	"top-right": ALIGN.TOP_RIGHT,
	"right-center": ALIGN.RIGHT_CENTER,
	"center-right": ALIGN.RIGHT_CENTER,
	"right-bottom": ALIGN.BOTTOM_RIGHT,
	"bottom-right": ALIGN.BOTTOM_RIGHT
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/object/NOOP.js
var NOOP = function() {};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/actions/GlobZone.js
var globZone = new __webpack_exports__GameObjects.Zone({ sys: {
	queueDepthSort: NOOP,
	events: { once: NOOP }
} }, 0, 0, 1, 1);
globZone.setOrigin(0);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/align/align/const.js
var ALIGN_CONST = {
	/**
	* A constant representing a top-left alignment or position.
	* @constant
	* @name Phaser.Display.Align.TOP_LEFT
	* @since 3.0.0
	* @type {integer}
	*/
	TOP_LEFT: 0,
	/**
	* A constant representing a top-center alignment or position.
	* @constant
	* @name Phaser.Display.Align.TOP_CENTER
	* @since 3.0.0
	* @type {integer}
	*/
	TOP_CENTER: 1,
	/**
	* A constant representing a top-right alignment or position.
	* @constant
	* @name Phaser.Display.Align.TOP_RIGHT
	* @since 3.0.0
	* @type {integer}
	*/
	TOP_RIGHT: 2,
	/**
	* A constant representing a left-top alignment or position.
	* @constant
	* @name Phaser.Display.Align.LEFT_TOP
	* @since 3.0.0
	* @type {integer}
	*/
	LEFT_TOP: 3,
	/**
	* A constant representing a left-center alignment or position.
	* @constant
	* @name Phaser.Display.Align.LEFT_CENTER
	* @since 3.0.0
	* @type {integer}
	*/
	LEFT_CENTER: 4,
	/**
	* A constant representing a left-bottom alignment or position.
	* @constant
	* @name Phaser.Display.Align.LEFT_BOTTOM
	* @since 3.0.0
	* @type {integer}
	*/
	LEFT_BOTTOM: 5,
	/**
	* A constant representing a center alignment or position.
	* @constant
	* @name Phaser.Display.Align.CENTER
	* @since 3.0.0
	* @type {integer}
	*/
	CENTER: 6,
	/**
	* A constant representing a right-top alignment or position.
	* @constant
	* @name Phaser.Display.Align.RIGHT_TOP
	* @since 3.0.0
	* @type {integer}
	*/
	RIGHT_TOP: 7,
	/**
	* A constant representing a right-center alignment or position.
	* @constant
	* @name Phaser.Display.Align.RIGHT_CENTER
	* @since 3.0.0
	* @type {integer}
	*/
	RIGHT_CENTER: 8,
	/**
	* A constant representing a right-bottom alignment or position.
	* @constant
	* @name Phaser.Display.Align.RIGHT_BOTTOM
	* @since 3.0.0
	* @type {integer}
	*/
	RIGHT_BOTTOM: 9,
	/**
	* A constant representing a bottom-left alignment or position.
	* @constant
	* @name Phaser.Display.Align.BOTTOM_LEFT
	* @since 3.0.0
	* @type {integer}
	*/
	BOTTOM_LEFT: 10,
	/**
	* A constant representing a bottom-center alignment or position.
	* @constant
	* @name Phaser.Display.Align.BOTTOM_CENTER
	* @since 3.0.0
	* @type {integer}
	*/
	BOTTOM_CENTER: 11,
	/**
	* A constant representing a bottom-right alignment or position.
	* @constant
	* @name Phaser.Display.Align.BOTTOM_RIGHT
	* @since 3.0.0
	* @type {integer}
	*/
	BOTTOM_RIGHT: 12
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/align/bounds/GetBottom.js
var GetBottom = function(gameObject) {
	var height = GetDisplayHeight(gameObject);
	return gameObject.y + height - height * gameObject.originY;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/align/bounds/GetCenterX.js
var GetCenterX = function(gameObject) {
	var width = GetDisplayWidth(gameObject);
	return gameObject.x - width * gameObject.originX + width * .5;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/align/bounds/SetBottom.js
var SetBottom = function(gameObject, value) {
	var height = GetDisplayHeight(gameObject);
	gameObject.y = value - height + height * gameObject.originY;
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/align/bounds/SetCenterX.js
var SetCenterX = function(gameObject, x) {
	var width = GetDisplayWidth(gameObject);
	gameObject.x = x + width * gameObject.originX - width * .5;
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/align/align/in/BottomCenter.js
var BottomCenter = function(gameObject, alignIn, offsetX, offsetY) {
	if (offsetX === void 0) offsetX = 0;
	if (offsetY === void 0) offsetY = 0;
	SetCenterX(gameObject, GetCenterX(alignIn) + offsetX);
	SetBottom(gameObject, GetBottom(alignIn) + offsetY);
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/align/bounds/GetLeft.js
var GetLeft = function(gameObject) {
	var width = GetDisplayWidth(gameObject);
	return gameObject.x - width * gameObject.originX;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/align/bounds/SetLeft.js
var SetLeft = function(gameObject, value) {
	gameObject.x = value + GetDisplayWidth(gameObject) * gameObject.originX;
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/align/align/in/BottomLeft.js
var BottomLeft = function(gameObject, alignIn, offsetX, offsetY) {
	if (offsetX === void 0) offsetX = 0;
	if (offsetY === void 0) offsetY = 0;
	SetLeft(gameObject, GetLeft(alignIn) - offsetX);
	SetBottom(gameObject, GetBottom(alignIn) + offsetY);
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/align/bounds/GetRight.js
var GetRight = function(gameObject) {
	var width = GetDisplayWidth(gameObject);
	return gameObject.x + width - width * gameObject.originX;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/align/bounds/SetRight.js
var SetRight = function(gameObject, value) {
	var width = GetDisplayWidth(gameObject);
	gameObject.x = value - width + width * gameObject.originX;
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/align/align/in/BottomRight.js
var BottomRight = function(gameObject, alignIn, offsetX, offsetY) {
	if (offsetX === void 0) offsetX = 0;
	if (offsetY === void 0) offsetY = 0;
	SetRight(gameObject, GetRight(alignIn) + offsetX);
	SetBottom(gameObject, GetBottom(alignIn) + offsetY);
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/align/bounds/SetCenterY.js
var SetCenterY = function(gameObject, y) {
	var height = GetDisplayHeight(gameObject);
	gameObject.y = y + height * gameObject.originY - height * .5;
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/align/bounds/CenterOn.js
var CenterOn = function(gameObject, x, y) {
	SetCenterX(gameObject, x);
	return SetCenterY(gameObject, y);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/align/bounds/GetCenterY.js
var GetCenterY = function(gameObject) {
	var height = GetDisplayHeight(gameObject);
	return gameObject.y - height * gameObject.originY + height * .5;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/align/align/in/Center.js
var Center = function(gameObject, alignIn, offsetX, offsetY) {
	if (offsetX === void 0) offsetX = 0;
	if (offsetY === void 0) offsetY = 0;
	CenterOn(gameObject, GetCenterX(alignIn) + offsetX, GetCenterY(alignIn) + offsetY);
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/align/align/in/LeftCenter.js
var LeftCenter = function(gameObject, alignIn, offsetX, offsetY) {
	if (offsetX === void 0) offsetX = 0;
	if (offsetY === void 0) offsetY = 0;
	SetLeft(gameObject, GetLeft(alignIn) - offsetX);
	SetCenterY(gameObject, GetCenterY(alignIn) + offsetY);
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/align/align/in/RightCenter.js
var RightCenter = function(gameObject, alignIn, offsetX, offsetY) {
	if (offsetX === void 0) offsetX = 0;
	if (offsetY === void 0) offsetY = 0;
	SetRight(gameObject, GetRight(alignIn) + offsetX);
	SetCenterY(gameObject, GetCenterY(alignIn) + offsetY);
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/align/bounds/GetTop.js
var GetTop = function(gameObject) {
	var height = GetDisplayHeight(gameObject);
	return gameObject.y - height * gameObject.originY;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/align/bounds/SetTop.js
var SetTop = function(gameObject, value) {
	gameObject.y = value + GetDisplayHeight(gameObject) * gameObject.originY;
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/align/align/in/TopCenter.js
var TopCenter = function(gameObject, alignIn, offsetX, offsetY) {
	if (offsetX === void 0) offsetX = 0;
	if (offsetY === void 0) offsetY = 0;
	SetCenterX(gameObject, GetCenterX(alignIn) + offsetX);
	SetTop(gameObject, GetTop(alignIn) - offsetY);
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/align/align/in/TopLeft.js
var TopLeft = function(gameObject, alignIn, offsetX, offsetY) {
	if (offsetX === void 0) offsetX = 0;
	if (offsetY === void 0) offsetY = 0;
	SetLeft(gameObject, GetLeft(alignIn) - offsetX);
	SetTop(gameObject, GetTop(alignIn) - offsetY);
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/align/align/in/TopRight.js
var TopRight = function(gameObject, alignIn, offsetX, offsetY) {
	if (offsetX === void 0) offsetX = 0;
	if (offsetY === void 0) offsetY = 0;
	SetRight(gameObject, GetRight(alignIn) + offsetX);
	SetTop(gameObject, GetTop(alignIn) - offsetY);
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/align/align/in/QuickSet.js
var AlignInMap = [];
AlignInMap[ALIGN_CONST.BOTTOM_CENTER] = BottomCenter;
AlignInMap[ALIGN_CONST.BOTTOM_LEFT] = BottomLeft;
AlignInMap[ALIGN_CONST.BOTTOM_RIGHT] = BottomRight;
AlignInMap[ALIGN_CONST.CENTER] = Center;
AlignInMap[ALIGN_CONST.LEFT_CENTER] = LeftCenter;
AlignInMap[ALIGN_CONST.RIGHT_CENTER] = RightCenter;
AlignInMap[ALIGN_CONST.TOP_CENTER] = TopCenter;
AlignInMap[ALIGN_CONST.TOP_LEFT] = TopLeft;
AlignInMap[ALIGN_CONST.TOP_RIGHT] = TopRight;
var QuickSet = function(child, alignIn, position, offsetX, offsetY) {
	return AlignInMap[position](child, alignIn, offsetX, offsetY);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/actions/AlignIn.js
var AlignIn = function(child, x, y, width, height, align) {
	globZone.setPosition(x, y).setSize(width, height);
	QuickSet(child, globZone, align);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/DrawBounds.js
var GetValue$86 = __webpack_exports__Utils.Objects.GetValue;
var Group = __webpack_exports__GameObjects.Group;
var P3Container = __webpack_exports__GameObjects.Container;
var DrawBounds = function(graphics, config) {
	var scene = graphics.scene;
	var color, lineWidth;
	var createTextCallback, createTextCallbackScope, textAlign;
	if (typeof config === "number") color = config;
	else {
		color = GetValue$86(config, "color");
		lineWidth = GetValue$86(config, "lineWidth");
		var nameTextConfig = GetValue$86(config, "name", false);
		if (nameTextConfig) {
			createTextCallback = GetValue$86(nameTextConfig, "createTextCallback", DefaultCreateTextCallback);
			createTextCallbackScope = GetValue$86(nameTextConfig, "createTextCallbackScope", void 0);
			textAlign = GetValue$86(nameTextConfig, "align", "left-top");
			if (typeof textAlign === "string") textAlign = AlignConst_default[textAlign];
		}
	}
	if (color === void 0) color = 16777215;
	if (lineWidth === void 0) lineWidth = 1;
	if (createTextCallback && !graphics.children) {
		graphics.children = new Group(scene);
		graphics.once("destroy", function(graphics, fromScene) {
			graphics.children.destroy(!fromScene);
			graphics.children = void 0;
		});
		var graphicsClear = graphics.clear.bind(graphics);
		graphics.clear = function() {
			graphicsClear();
			graphics.children.clear(false, true);
		};
	}
	var children = this.getAllShownChildren([this]);
	GetP3ContainerChildren(children, children);
	var child;
	var nameText;
	for (var i = 0, cnt = children.length; i < cnt; i++) {
		child = children[i];
		if (child.getBounds || child.width !== void 0 && child.height !== void 0) GlobRect = GetBounds(child, GlobRect);
		else continue;
		if (color != null) graphics.lineStyle(lineWidth, color).strokeRectShape(GlobRect);
		if (child.name && createTextCallback) {
			if (createTextCallbackScope) nameText = createTextCallback.call(createTextCallbackScope, scene);
			else nameText = createTextCallback(scene);
			if (nameText) {
				nameText.setText(child.name);
				graphics.children.add(nameText);
				AlignIn(nameText, GlobRect.x, GlobRect.y, GlobRect.width, GlobRect.height, textAlign);
			}
		}
	}
	return this;
};
var DefaultCreateTextCallback = function(scene, child, childBoundsRect) {
	return scene.add.text(0, 0, "");
};
var GetP3ContainerChildren = function(gameObjects, output) {
	if (!Array.isArray(gameObjects)) gameObjects = [gameObjects];
	if (output === void 0) output = [];
	for (var i = 0, cnt = gameObjects.length; i < cnt; i++) {
		var gameObject = gameObjects[i];
		if (gameObject instanceof P3Container) {
			output.push(...gameObject.list);
			GetP3ContainerChildren(gameObject.list, output);
		}
	}
	return output;
};
var GlobRect = void 0;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/bounds/GetBoundsConfig.js
var GetValue$85 = __webpack_exports__Utils.Objects.GetValue;
var GetBoundsConfig = function(config, out) {
	if (config === void 0) config = 0;
	if (out === void 0) out = {};
	if (typeof config === "number") {
		out.left = config;
		out.right = config;
		out.top = config;
		out.bottom = config;
	} else {
		out.left = GetValue$85(config, "left", 0);
		out.right = GetValue$85(config, "right", 0);
		out.top = GetValue$85(config, "top", 0);
		out.bottom = GetValue$85(config, "bottom", 0);
	}
	return out;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/GetBoundsConfig.js
var GetBoundsConfig_default = GetBoundsConfig;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/utils/AddChild.js
var ContainerAdd = Container_default.prototype.add;
var AddChild$2 = function(gameObject) {
	ContainerAdd.call(this, gameObject);
	if (this.sizerEventsEnable) {
		gameObject.emit("sizer.add", gameObject, this);
		this.emit("add", gameObject, this);
	}
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/AddChildMethods.js
var AddChildMethods_default$2 = {
	addBackground(gameObject, paddingConfig, childKey) {
		if (this.backgroundChildren === void 0) this.backgroundChildren = [];
		if (typeof paddingConfig === "string") {
			childKey = paddingConfig;
			paddingConfig = void 0;
		}
		if (paddingConfig === void 0) paddingConfig = 0;
		AddChild$2.call(this, gameObject);
		this.backgroundChildren.push(gameObject);
		var config = this.getSizerConfig(gameObject);
		config.padding = GetBoundsConfig_default(paddingConfig);
		if (childKey !== void 0) this.addChildrenMap(childKey, gameObject);
		return this;
	},
	isBackground(gameObject) {
		if (this.backgroundChildren === void 0) return false;
		return this.backgroundChildren.indexOf(gameObject) !== -1;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/GetParentSizerMethods.js
var GetParent = function(gameObject, name) {
	var parent = null;
	if (name === void 0) {
		if (gameObject.hasOwnProperty("rexContainer")) {
			parent = gameObject.rexContainer.parent;
			if (parent) {
				if (!parent.isRexSizer) parent = GetParent(parent);
			} else parent = null;
		}
	} else {
		parent = GetParent(gameObject);
		while (parent) {
			if (parent.name === name) break;
			parent = GetParent(parent);
		}
	}
	return parent;
};
var GetTopmostParent = function(gameObject) {
	var parent = GetParent(gameObject);
	while (parent) {
		gameObject = parent;
		parent = GetParent(parent);
	}
	return gameObject;
};
var GetParentSizerMethods_default = {
	getParentSizer(gameObject, name) {
		if (typeof gameObject === "string") {
			name = gameObject;
			gameObject = void 0;
		}
		if (gameObject === void 0) gameObject = this;
		return GetParent(gameObject, name);
	},
	getTopmostSizer(gameObject) {
		if (gameObject === void 0) gameObject = this;
		return GetTopmostParent(gameObject);
	},
	hasParentSizer(parentGameObject, gameObject) {
		if (gameObject === void 0) gameObject = this;
		var parent = GetParent(gameObject);
		while (parent) {
			if (parent === parentGameObject) return true;
			parent = GetParent(parent);
		}
		return false;
	},
	hasChild(child, gameObject) {
		if (gameObject === void 0) gameObject = this;
		return this.hasParentSizer(gameObject, child);
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/utils/RemoveChild.js
var RemoveItem$7 = __webpack_exports__Utils.Array.Remove;
var ContainerRemove = Container_default.prototype.remove;
var GetParentSizer$1 = GetParentSizerMethods_default.getParentSizer;
var RemoveChild$1 = function(gameObject, destroyChild) {
	var parent = GetParentSizer$1(gameObject);
	while (parent) {
		if (parent.removeChildCallback) parent.removeChildCallback(gameObject, destroyChild);
		parent = GetParentSizer$1(parent);
	}
	if (this.isBackground(gameObject)) RemoveItem$7(this.backgroundChildren, gameObject);
	ContainerRemove.call(this, gameObject, destroyChild);
	if (!destroyChild && this.sizerEventsEnable) {
		gameObject.emit("sizer.remove", gameObject, this);
		this.emit("remove", gameObject, this);
	}
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/RemoveChildMethods.js
var RemoveItem$6 = __webpack_exports__Utils.Array.Remove;
var GetParentSizer = GetParentSizerMethods_default.getParentSizer;
var RemoveChildMethods_default$2 = {
	removeFromParentSizer() {
		var parent = GetParentSizer(gameObject);
		if (parent) parent.remove(this);
		return this;
	},
	removeBackground(gameObject, destroyChild) {
		if (this.backgroundChildren === void 0) return this;
		if (this.getParentSizer(gameObject) !== this) return this;
		RemoveItem$6(this.backgroundChildren, gameObject);
		RemoveChild$1.call(this, gameObject, destroyChild);
		return this;
	},
	removeAllBackgrounds(destroyChild) {
		if (this.backgroundChildren === void 0) return this;
		for (var i = this.backgroundChildren.length - 1; i >= 0; i--) this.remove(this.backgroundChildren[i], destroyChild);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/AddChildrenMap.js
var AddChildrenMap = function(key, gameObject) {
	if (typeof key === "string") this.childrenMap[key] = gameObject;
	else {
		var config = key;
		for (key in config) this.childrenMap[key] = config[key];
	}
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/RemoveChildrenMap.js
var RemoveChildrenMap = function(key) {
	if (typeof key === "object") {
		var gameObject = key;
		for (var key in this.childrenMap) if (this.childrenMap[key] === gameObject) {
			delete this.childrenMap[key];
			return this;
		}
	}
	delete this.childrenMap[key];
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/GetElement.js
var GetElement = function(mapNameList, recursive) {
	if (typeof mapNameList === "string") mapNameList = mapNameList.split(".");
	if (mapNameList.length === 0) return;
	if (recursive === void 0) recursive = false;
	var name = mapNameList.shift(), element = null;
	if (name.charAt(0) === "#") {
		name = name.substring(1);
		element = this.getByName(name, recursive);
	} else if (mapNameList.length === 0 && recursive) {
		var childrenMap = this.childrenMap;
		if (childrenMap) {
			var queue = [childrenMap];
			var child;
			while (queue.length) {
				childrenMap = queue.shift();
				for (var key in childrenMap) {
					child = childrenMap[key];
					if (key === name) {
						element = child;
						break;
					} else if (child && typeof child === "object" && child.childrenMap) queue.push(child.childrenMap);
				}
				if (element) break;
			}
		}
	} else if (name.indexOf("[") === -1) {
		if (this.childrenMap) element = this.childrenMap[name];
	} else {
		var innerMatch = name.match(RE_OBJ);
		if (innerMatch != null) {
			if (this.childrenMap) {
				var elements = this.childrenMap[innerMatch[1]];
				if (elements) element = elements[innerMatch[2]];
			}
		}
	}
	if (mapNameList.length === 0) return element;
	else if (element && element.childrenMap) return element.getElement(mapNameList);
	else return null;
};
var RE_OBJ = /(\S+)\[(\d+)\]/i;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/GetChildIndex.js
var GetChildIndex = function(child) {
	if (Array.isArray(this.sizerChildren)) {
		var index = this.sizerChildren.indexOf(child);
		if (index === -1) index = null;
		return index;
	} else {
		if (this.getParentSizer(child) !== this) return null;
		for (var key in this.sizerChildren) if (this.sizerChildre[key] === child) return key;
		return null;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/padding/PaddingMethods.js
var GetValue$84 = __webpack_exports__Utils.Objects.GetValue;
var GetPadding$1 = function(padding, key) {
	if (key === void 0) return padding;
	return padding[key];
};
var SetPadding$1 = function(padding, key, value) {
	if (padding === void 0) padding = {};
	if (key === void 0) key = 0;
	var keyType = typeof key;
	if (keyType === "string") padding[key] = value;
	else if (keyType === "number") {
		padding.left = key;
		padding.right = key;
		padding.top = key;
		padding.bottom = key;
	} else {
		padding.left = GetValue$84(key, "left", 0);
		padding.right = GetValue$84(key, "right", 0);
		padding.top = GetValue$84(key, "top", 0);
		padding.bottom = GetValue$84(key, "bottom", 0);
	}
	return padding;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/PaddingMethods.js
var PaddingMethods_default = {
	getInnerPadding(key) {
		return GetPadding$1(this.space, key);
	},
	setInnerPadding(key, value) {
		SetPadding$1(this.space, key, value);
		return this;
	},
	getOuterPadding(key) {
		return GetPadding$1(this.getSizerConfig(this).padding, key);
	},
	setOuterPadding(key, value) {
		SetPadding$1(this.getSizerConfig(this).padding, key, value);
		return this;
	},
	getChildOuterPadding(child, key) {
		if (typeof child === "string") child = this.getElement(child);
		return GetPadding$1(this.getSizerConfig(child).padding, key);
	},
	setChildOuterPadding(child, key, value) {
		if (typeof child === "string") child = this.getElement(child);
		SetPadding$1(this.getSizerConfig(child).padding, key, value);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/ResolveWidth.js
var ResolveWidth$3 = function(width) {
	var childrenWidth = this.childrenWidth;
	if (childrenWidth === void 0) return;
	var minWidth = this.minWidth !== void 0 ? this.minWidth * this.scaleX : 0;
	if (width === void 0) {
		width = Math.max(minWidth, childrenWidth);
		if (this.layoutWarnEnable) {
			if (minWidth > 0 && childrenWidth > minWidth) console.warn(`Layout width warn: ${this.constructor.name}'s minWidth (${minWidth}) < childrenWidth (${childrenWidth})`);
		}
	} else if (this.layoutWarnEnable) {
		if (minWidth > width || childrenWidth > width) console.warn(`Layout width warn: ${this.constructor.name}'s minWidth (${minWidth}) or childrenWidth (${childrenWidth} > targetWidth ${width})`);
	}
	return width;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/HasWidthWrap.js
var HasWidthWrap$1 = function() {
	var child;
	for (var i in this.sizerChildren) {
		child = this.sizerChildren[i];
		if (!child || child.isRexSizer && child.ignoreLayout || !child.runWidthWrap) continue;
		if (!child.hasWidthWrap || child.hasWidthWrap()) return true;
	}
	return false;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/ResolveChildrenWidth.js
var ResolveChildrenWidth$1 = function(parentWidth) {
	var child, expandedChildWidth, childWidth;
	for (var i in this.sizerChildren) {
		child = this.sizerChildren[i];
		if (child && child.isRexSizer && !child.ignoreLayout) {
			if (parentWidth !== void 0) {
				expandedChildWidth = this.getExpandedChildWidth(child, parentWidth);
				childWidth = child.resolveWidth(expandedChildWidth);
				if (childWidth === void 0) childWidth = expandedChildWidth;
				child.resolveChildrenWidth(childWidth);
			} else if (child.minWidth > 0) child.resolveChildrenWidth(child.minWidth);
		}
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/RunWidthWrap.js
var RunWidthWrap$2 = function(parentWidth) {
	var child, expandedChildWidth, childWidth;
	for (var i in this.sizerChildren) {
		child = this.sizerChildren[i];
		if (!child || child.isRexSizer && child.ignoreLayout || !child.runWidthWrap) continue;
		if (parentWidth !== void 0) {
			expandedChildWidth = this.getExpandedChildWidth(child, parentWidth);
			if (child.isRexSizer) {
				childWidth = child.resolveWidth(expandedChildWidth);
				if (childWidth === void 0) childWidth = expandedChildWidth;
			} else childWidth = expandedChildWidth;
			child.runWidthWrap(childWidth);
		} else if (child.minWidth > 0) child.runWidthWrap(child.minWidth);
	}
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/ResolveHeight.js
var ResolveHeight$3 = function(height) {
	var childrenHeight = this.childrenHeight;
	if (childrenHeight === void 0) return;
	var minHeight = this.minHeight !== void 0 ? this.minHeight * this.scaleY : 0;
	if (height === void 0) {
		height = Math.max(minHeight, childrenHeight);
		if (this.layoutWarnEnable) {
			if (minHeight > 0 && childrenHeight > minHeight) console.warn(`Layout height warn: ${this.constructor.name}'s minHeight (${minHeight}) < childrenHeight (${childrenHeight})`);
		}
	} else if (this.layoutWarnEnable) {
		if (minHeight > height || childrenHeight > height) console.warn(`Layout height warn: ${this.constructor.name}'s minHeight (${minHeight}) or childrenHeight (${childrenHeight}) > targetHeight (${height})`);
	}
	return height;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/HasHeightWrap.js
var HasHeightWrap$1 = function() {
	var child;
	for (var i in this.sizerChildren) {
		child = this.sizerChildren[i];
		if (!child || child.isRexSizer && child.ignoreLayout || !child.runHeightWrap) continue;
		if (!child.hasHeightWrap || child.hasHeightWrap()) return true;
	}
	return false;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/ResolveChildrenHeight.js
var ResolveChildrenHeight$1 = function(parentHeight) {
	var child, expandedChildHeight, childHeight;
	for (var i in this.sizerChildren) {
		child = this.sizerChildren[i];
		if (child && child.isRexSizer && !child.ignoreLayout) {
			if (parentHeight !== void 0) {
				expandedChildHeight = this.getExpandedChildHeight(child, parentHeight);
				childHeight = child.resolveHeight(expandedChildHeight);
				if (childHeight === void 0) childHeight = expandedChildHeight;
				child.resolveChildrenHeight(childHeight);
			} else if (child.minHeight > 0) child.resolveChildrenHeight(child.minHeight);
		}
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/RunHeightWrap.js
var RunHeightWrap$2 = function(parentHeight) {
	var child, expandedChildHeight, childHeight;
	for (var i in this.sizerChildren) {
		child = this.sizerChildren[i];
		if (!child || child.isRexSizer && child.ignoreLayout || !child.runHeightWrap) continue;
		if (parentHeight !== void 0) {
			expandedChildHeight = this.getExpandedChildHeight(child, parentHeight);
			if (child.isRexSizer) {
				childHeight = child.resolveHeight(expandedChildHeight);
				if (childHeight === void 0) childHeight = expandedChildHeight;
			} else childHeight = expandedChildHeight;
			child.runHeightWrap(childHeight);
		} else if (child.minHeight > 0) child.runHeightWrap(child.minHeight);
	}
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/GetChildWidth.js
var GetChildWidth = function(child) {
	var childWidth;
	if (child.isRexSizer) {
		var childrenWidth = child.childrenWidth;
		if (childrenWidth == void 0) return;
		var childMinWidth = child.minWidth * child.scaleX;
		childWidth = Math.max(childMinWidth, childrenWidth);
	} else if (child.minWidth !== void 0) childWidth = child.minWidth;
	else if (child._minWidth !== void 0) childWidth = child._minWidth;
	else childWidth = GetDisplayWidth(child);
	return childWidth;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/GetChildHeight.js
var GetChildHeight = function(child) {
	var childHeight;
	if (child.isRexSizer) {
		var childrenHeight = child.childrenHeight;
		if (childrenHeight === void 0) return;
		var childMinHeight = child.minHeight * child.scaleY;
		childHeight = Math.max(childMinHeight, childrenHeight);
	} else if (child.minHeight !== void 0) childHeight = child.minHeight;
	else if (child._minHeight !== void 0) childHeight = child._minHeight;
	else childHeight = GetDisplayHeight(child);
	return childHeight;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/GetExpandedChildWidth.js
var GetExpandedChildWidth$2 = function(child, parentWidth) {
	return parentWidth;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/GetExpandedChildHeight.js
var GetExpandedChildHeight$2 = function(child, parentHeight) {
	return parentHeight;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/GetChildrenWidth.js
var GetChildrenWidth$2 = function() {
	return 0;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/GetChildrenHeight.js
var GetChildrenHeight$2 = function() {
	return 0;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/GetAllChildrenSizers.js
var GetAllChildrenSizers = function(out) {
	if (out === void 0) out = [];
	var startIdx = out.length;
	var children = this.getChildrenSizers(out);
	var endIdx = out.length;
	for (var i = startIdx; i < endIdx; i++) children[i].getAllChildrenSizers(out);
	return out;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/GetChildrenSizers.js
var GetChildrenSizers$2 = function(out) {
	if (out === void 0) out = [];
	return out;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/GetShownChildrenMethods.js
var GetShownChildrenMethods_default = {
	getShownChildren(out) {
		if (out === void 0) out = [];
		var children = this.children, child;
		for (var i = 0, cnt = children.length; i < cnt; i++) {
			child = children[i];
			if (child.rexSizer && child.rexSizer.hidden) continue;
			out.push(child);
		}
		return out;
	},
	getAllShownChildren(out) {
		if (out === void 0) out = [];
		var queue = [this];
		while (queue.length > 0) {
			var current = queue.shift();
			if (current.rexSizer && current.rexSizer.hidden) continue;
			if (current !== this) out.push(current);
			if (current.isRexContainerLite) queue.push(...current.children);
		}
		return out;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/PreLayout.js
var PreLayout$2 = function() {
	this._childrenWidth = void 0;
	this._childrenHeight = void 0;
	var children = this.getChildrenSizers(), child;
	for (var i = 0, cnt = children.length; i < cnt; i++) {
		child = children[i];
		if (child.ignoreLayout) continue;
		child.preLayout();
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/Layout.js
var Layout = function() {
	this.runLayout();
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/size/HasResizeMethod.js
var HasResizeMethod = function(gameObject) {
	if (gameObject.resize) return true;
	if (!gameObject.setSize) return false;
	for (var i = 0, cnt = ExcludeClassList$1.length; i < cnt; i++) {
		var excludeClass = ExcludeClassList$1[i];
		if (excludeClass && gameObject instanceof excludeClass) return false;
	}
	return true;
};
var ExcludeClassList$1 = [
	__webpack_exports__GameObjects.Image,
	__webpack_exports__GameObjects.Sprite,
	__webpack_exports__GameObjects.Mesh,
	__webpack_exports__GameObjects.Shader,
	__webpack_exports__GameObjects.Video
];
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/size/CanSetDisplaySize.js
var CanSetDisplaySize = function(gameObject) {
	if (gameObject.displayWidth === void 0) return false;
	for (var i = 0, cnt = ExcludeClassList.length; i < cnt; i++) {
		var excludeClass = ExcludeClassList[i];
		if (excludeClass && gameObject instanceof excludeClass) return false;
	}
	return true;
};
var ExcludeClassList = [__webpack_exports__GameObjects.BitmapText];
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/size/ResizeGameObject.js
var ResizeGameObject = function(gameObject, newDisplayWidth, newDisplayHeight) {
	if (!gameObject || newDisplayWidth === void 0 && newDisplayHeight === void 0) return;
	if (HasResizeMethod(gameObject)) {
		var newWidth, newHeight;
		if (newDisplayWidth === void 0) newWidth = gameObject.width;
		else newWidth = newDisplayWidth / gameObject.scaleX;
		if (newDisplayHeight === void 0) newHeight = gameObject.height;
		else newHeight = newDisplayHeight / gameObject.scaleY;
		if (gameObject.resize) gameObject.resize(newWidth, newHeight);
		else gameObject.setSize(newWidth, newHeight);
	} else {
		var canSetDisplaySize = CanSetDisplaySize(gameObject);
		if (newDisplayWidth !== void 0) {
			if (canSetDisplaySize) gameObject.displayWidth = newDisplayWidth;
			else gameObject.scaleX = newDisplayWidth / gameObject.width;
		}
		if (newDisplayHeight !== void 0) {
			if (canSetDisplaySize) gameObject.displayHeight = newDisplayHeight;
			else gameObject.scaleY = newDisplayHeight / gameObject.height;
		}
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/RunLayout.js
var RunLayout = function(parent, newWidth, newHeight) {
	if (this.ignoreLayout) return this;
	var isTopmostParent = !parent;
	if (isTopmostParent) this.preLayout();
	var runWidthWrap, runHeightWrap;
	if (isTopmostParent || parent.runChildrenWrapFlag) {
		runWidthWrap = this.hasWidthWrap();
		runHeightWrap = this.hasHeightWrap();
	} else {
		runWidthWrap = false;
		runHeightWrap = false;
	}
	var size = ResolveSize(this, newWidth, newHeight, runWidthWrap, runHeightWrap);
	if (!size) console.error("Can't resolve size of ", this);
	var width = size.width;
	var height = size.height;
	ResizeGameObject(this, width, height);
	if (this.sizerEventsEnable) {
		if (this.layoutedChildren === void 0) this.layoutedChildren = [];
	}
	this.layoutChildren();
	this.layoutBackgrounds();
	if (this.sizerEventsEnable) {
		this.emit("postlayout", this.layoutedChildren, this);
		this.layoutedChildren.length = 0;
	}
	this.postLayout(parent, width, height);
	if (isTopmostParent) {
		if (this._anchor) this._anchor.updatePosition();
	}
	return this;
};
var ResolveSize = function(self, width, height, runWidthWrap, runHeightWrap) {
	var newWidth = ResolveWidth$2(self, width, runWidthWrap);
	var newHeight = ResolveHeight$2(self, height, runHeightWrap);
	if (newWidth === void 0) newWidth = ResolveWidth$2(self, width, runWidthWrap);
	if (newWidth !== void 0 && newHeight !== void 0) return {
		width: newWidth,
		height: newHeight
	};
	return false;
};
var ResolveWidth$2 = function(self, width, runWidthWrap) {
	var width = self.resolveWidth(width);
	if (runWidthWrap) {
		self.resolveChildrenWidth(width);
		self.runWidthWrap(width);
	}
	return width;
};
var ResolveHeight$2 = function(self, height, runHeightWrap) {
	var height = self.resolveHeight(height);
	if (runHeightWrap) {
		self.resolveChildrenHeight(height);
		self.runHeightWrap(height);
	}
	return height;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/LayoutChildren.js
var LayoutChildren$2 = function() {};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/PostLayout.js
var PostLayout = function(parent, newWidth, newHeight) {
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/eventemitter/EventEmitterMethods.js
var EventEmitterMethods_default = {
	setEventEmitter(eventEmitter, EventEmitterClass) {
		if (EventEmitterClass === void 0) EventEmitterClass = __webpack_exports__Events.EventEmitter;
		this._privateEE = eventEmitter === true || eventEmitter === void 0;
		this._eventEmitter = this._privateEE ? new EventEmitterClass() : eventEmitter;
		return this;
	},
	destroyEventEmitter() {
		if (this._eventEmitter && this._privateEE) this._eventEmitter.shutdown();
		return this;
	},
	getEventEmitter() {
		return this._eventEmitter;
	},
	on() {
		if (this._eventEmitter) this._eventEmitter.on.apply(this._eventEmitter, arguments);
		return this;
	},
	once() {
		if (this._eventEmitter) this._eventEmitter.once.apply(this._eventEmitter, arguments);
		return this;
	},
	off() {
		if (this._eventEmitter) this._eventEmitter.off.apply(this._eventEmitter, arguments);
		return this;
	},
	emit(event) {
		if (this._eventEmitter && event) this._eventEmitter.emit.apply(this._eventEmitter, arguments);
		return this;
	},
	addListener() {
		if (this._eventEmitter) this._eventEmitter.addListener.apply(this._eventEmitter, arguments);
		return this;
	},
	removeListener() {
		if (this._eventEmitter) this._eventEmitter.removeListener.apply(this._eventEmitter, arguments);
		return this;
	},
	removeAllListeners() {
		if (this._eventEmitter) this._eventEmitter.removeAllListeners.apply(this._eventEmitter, arguments);
		return this;
	},
	listenerCount() {
		if (this._eventEmitter) return this._eventEmitter.listenerCount.apply(this._eventEmitter, arguments);
		return 0;
	},
	listeners() {
		if (this._eventEmitter) return this._eventEmitter.listeners.apply(this._eventEmitter, arguments);
		return [];
	},
	eventNames() {
		if (this._eventEmitter) return this._eventEmitter.eventNames.apply(this._eventEmitter, arguments);
		return [];
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/system/IsSceneObject.js
var SceneClass = __webpack_exports__Scene;
var IsSceneObject = function(object) {
	return object instanceof SceneClass;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/system/GetSceneObject.js
var GetSceneObject = function(object) {
	if (object == null || typeof object !== "object") return null;
	else if (IsSceneObject(object)) return object;
	else if (object.scene && IsSceneObject(object.scene)) return object.scene;
	else if (object.parent && object.parent.scene && IsSceneObject(object.parent.scene)) return object.parent.scene;
	else return null;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/system/IsGame.js
var GameClass = __webpack_exports__Game;
var IsGame = function(object) {
	return object instanceof GameClass;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/system/GetGame.js
var GetGame = function(object) {
	if (object == null || typeof object !== "object") return null;
	else if (IsGame(object)) return object;
	else if (IsGame(object.game)) return object.game;
	else if (IsSceneObject(object)) return object.sys.game;
	else if (IsSceneObject(object.scene)) return object.scene.sys.game;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/componentbase/ComponentBase.js
var GetValue$83 = __webpack_exports__Utils.Objects.GetValue;
var ComponentBase = class {
	constructor(parent, config) {
		this.setParent(parent);
		this.isShutdown = false;
		this.setEventEmitter(GetValue$83(config, "eventEmitter", true));
		if (this.parent) {
			if (this.parent === this.scene) this.scene.sys.events.once("shutdown", this.onEnvDestroy, this);
			else if (this.parent === this.game) this.game.events.once("shutdown", this.onEnvDestroy, this);
			else if (this.parent.once) this.parent.once("destroy", this.onParentDestroy, this);
		}
	}
	shutdown(fromScene) {
		if (this.isShutdown) return;
		if (this.parent) {
			if (this.parent === this.scene) this.scene.sys.events.off("shutdown", this.onEnvDestroy, this);
			else if (this.parent === this.game) this.game.events.off("shutdown", this.onEnvDestroy, this);
			else if (this.parent.once) this.parent.off("destroy", this.onParentDestroy, this);
		}
		this.destroyEventEmitter();
		this.parent = void 0;
		this.scene = void 0;
		this.game = void 0;
		this.isShutdown = true;
	}
	destroy(fromScene) {
		this.shutdown(fromScene);
	}
	onEnvDestroy() {
		this.destroy(true);
	}
	onParentDestroy(parent, fromScene) {
		this.destroy(fromScene);
	}
	setParent(parent) {
		this.parent = parent;
		this.scene = GetSceneObject(parent);
		this.game = GetGame(parent);
		return this;
	}
};
Object.assign(ComponentBase.prototype, EventEmitterMethods_default);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/anchor/DefaultResizeCallback.js
var DefaultResizeCallback = function(width, height, gameObject, anchor) {
	ResizeGameObject(gameObject, width, height);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/anchor/Anchor.js
var GetValue$82 = __webpack_exports__Utils.Objects.GetValue;
var Anchor = class extends ComponentBase {
	constructor(gameObject, config) {
		super(gameObject, { eventEmitter: false });
		this.viewport = void 0;
		this.resetFromJSON(config);
	}
	shutdown(fromScene) {
		if (this.isShutdown) return;
		this.autoAnchor(false);
		this.viewport = void 0;
		this.onUpdateViewportCallback = void 0;
		this.onUpdateViewportCallbackScope = void 0;
		this.onResizeCallback = void 0;
		this.onResizeCallbackScope = void 0;
		super.shutdown(fromScene);
	}
	resetFromJSON(o) {
		if (o === void 0) o = {};
		var gameObject = this.parent;
		var alignX, configX;
		if (o.x !== void 0) {
			alignX = null;
			configX = o.x;
		} else if (o.left !== void 0) {
			alignX = 0;
			configX = o.left;
		} else if (o.right !== void 0) {
			alignX = 1;
			configX = o.right;
		} else if (o.centerX !== void 0) {
			alignX = .5;
			configX = o.centerX;
		}
		var alignY, configY;
		if (o.y !== void 0) {
			alignY = null;
			configY = o.y;
		} else if (o.top !== void 0) {
			alignY = 0;
			configY = o.top;
		} else if (o.bottom !== void 0) {
			alignY = 1;
			configY = o.bottom;
		} else if (o.centerY !== void 0) {
			alignY = .5;
			configY = o.centerY;
		}
		var percentageX, offsetX;
		if (configX !== void 0) {
			configX = configX.replace("left", "0%").replace("right", "100%").replace("center", "50%").split("%");
			percentageX = parseFloat(configX[0]) / 100;
			offsetX = configX[1] === "" ? 0 : parseFloat(configX[1]);
		}
		var percentageY, offsetY;
		if (configY !== void 0) {
			configY = configY.replace("top", "0%").replace("bottom", "100%").replace("center", "50%").split("%");
			percentageY = parseFloat(configY[0]) / 100;
			offsetY = configY[1] === "" ? 0 : parseFloat(configY[1]);
		}
		var configWidth = o.width;
		var percentageWidth, paddingWidth;
		if (configWidth !== void 0) {
			configWidth = configWidth.split("%");
			percentageWidth = parseFloat(configWidth[0]) / 100;
			paddingWidth = configWidth[1] === "" ? 0 : parseFloat(configWidth[1]);
		}
		var configHeight = o.height;
		var percentageHeight, paddingHeight;
		if (configHeight !== void 0) {
			configHeight = configHeight.split("%");
			percentageHeight = parseFloat(configHeight[0]) / 100;
			paddingHeight = configHeight[1] === "" ? 0 : parseFloat(configHeight[1]);
		}
		var aspectRatio = o.aspectRatio;
		if (aspectRatio === true) aspectRatio = gameObject.displayWidth / gameObject.displayHeight;
		this.setAlign(alignX, alignY);
		this.setPercentage(percentageX, percentageY);
		this.setOffset(offsetX, offsetY);
		this.setSizePercentage(percentageWidth, percentageHeight);
		this.setSizePadding(paddingWidth, paddingHeight);
		this.setAspectRatio(aspectRatio);
		var onResizeCallback = GetValue$82(o, "onResizeCallback", DefaultResizeCallback);
		var onResizeCallbackScope = GetValue$82(o, "onResizeCallbackScope");
		this.setResizeCallback(onResizeCallback, onResizeCallbackScope);
		var onUpdateViewportCallback = GetValue$82(o, "onUpdateViewportCallback");
		var onUpdateViewportCallbackScope = GetValue$82(o, "onUpdateViewportCallbackScope");
		this.setUpdateViewportCallback(onUpdateViewportCallback, onUpdateViewportCallbackScope);
		this.autoAnchor(o.enable);
		return this;
	}
	autoAnchor(enable) {
		if (enable === void 0) enable = true;
		enable = !!enable;
		if (this.autoAnchorEnable === enable) return this;
		if (enable) {
			this.scene.sys.scale.on("resize", this.anchor, this);
			this.anchor();
		} else this.scene.sys.scale.off("resize", this.anchor, this);
		this.autoAnchorEnable = enable;
		return this;
	}
	setAlign(x, y) {
		this.alignX = x;
		this.alignY = y;
		return this;
	}
	setPercentage(x, y) {
		this.percentageX = x;
		this.percentageY = y;
		return this;
	}
	setOffset(x, y) {
		this.offsetX = x;
		this.offsetY = y;
		return this;
	}
	setSizePercentage(width, height) {
		this.percentageWidth = width;
		this.percentageHeight = height;
		return this;
	}
	setSizePadding(width, height) {
		this.paddingWidth = width;
		this.paddingHeight = height;
		return this;
	}
	setAspectRatio(aspectRatio) {
		this.aspectRatio = aspectRatio;
		return this;
	}
	setResizeCallback(callback, scope) {
		this.onResizeCallback = callback;
		this.onResizeCallbackScope = scope;
		return this;
	}
	setUpdateViewportCallback(callback, scope) {
		this.onUpdateViewportCallback = callback;
		this.onUpdateViewportCallbackScope = scope;
		return this;
	}
	anchor() {
		this.updateViewport();
		this.updateSize();
		this.updatePosition();
		return this;
	}
	updateSize() {
		var callback = this.onResizeCallback, scope = this.onResizeCallbackScope;
		var newWidth = this.anchorWidth, newHeight = this.anchorHeight;
		if (newWidth === void 0 && newHeight === void 0 || !callback) return;
		var gameObject = this.parent;
		if (newWidth === void 0) {
			if (this.aspectRatio && newHeight) newWidth = this.aspectRatio * newHeight;
			else newWidth = gameObject.width;
		}
		if (newHeight === void 0) {
			if (this.aspectRatio && newWidth) newHeight = newWidth / this.aspectRatio;
			else newHeight = gameObject.height;
		}
		if (scope) callback.call(scope, newWidth, newHeight, gameObject, this);
		else callback(newWidth, newHeight, gameObject, this);
	}
	updatePosition() {
		var gameObject = this.parent;
		if (this.alignX === null) gameObject.x = this.anchorX;
		else if (this.alignX !== void 0) gameObject.x = this.anchorX + gameObject.displayWidth * (gameObject.originX - this.alignX);
		if (this.alignY === null) gameObject.y = this.anchorY;
		else if (this.alignY !== void 0) gameObject.y = this.anchorY + gameObject.displayHeight * (gameObject.originY - this.alignY);
		return this;
	}
	get anchorX() {
		return this.viewport.x + this.viewport.width * this.percentageX + this.offsetX;
	}
	get anchorY() {
		return this.viewport.y + this.viewport.height * this.percentageY + this.offsetY;
	}
	get anchorWidth() {
		if (this.percentageWidth === void 0) return;
		return this.viewport.width * this.percentageWidth + this.paddingWidth;
	}
	get anchorHeight() {
		if (this.percentageHeight === void 0) return;
		return this.viewport.height * this.percentageHeight + this.paddingHeight;
	}
	updateViewport() {
		var camera = this.parent.scene.cameras.main;
		this.viewport = GetViewport(this.scene, camera, this.viewport);
		var viewport = this.viewport;
		var callback = this.onUpdateViewportCallback, scope = this.onUpdateViewportCallbackScope;
		if (callback) {
			if (scope) callback.call(scope, viewport, this.parent, this);
			else callback(viewport, this.parent, this);
		}
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/anchor/Anchor.js
var Anchor_default = Anchor;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/SetAnchor.js
var SetAnchor = function(config) {
	if (config === void 0) config = {};
	var hasMinWidth = config.width !== void 0;
	var hasMinHeight = config.height !== void 0;
	if ((hasMinWidth || hasMinHeight) && !config.onResizeCallback) {
		var hasAspectRatio = config.aspectRatio === true || config.aspectRatio > 0;
		var resizeWidth = hasMinWidth || hasMinHeight && hasAspectRatio;
		var resizeHeight = hasMinHeight || hasMinWidth && hasAspectRatio;
		config.onResizeCallback = function(width, height, sizer) {
			if (resizeWidth) sizer.setMinWidth(width);
			if (resizeHeight) sizer.setMinHeight(height);
			sizer.layout();
		};
	}
	if (this._anchor === void 0) this._anchor = new Anchor_default(this, config);
	else this._anchor.resetFromJSON(config);
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/componentbase/TickTask.js
var GetValue$81 = __webpack_exports__Utils.Objects.GetValue;
var TickTask = class extends ComponentBase {
	constructor(parent, config) {
		super(parent, config);
		this._isRunning = false;
		this.isPaused = false;
		this.tickingState = false;
		this.setTickingMode(GetValue$81(config, "tickingMode", 1));
	}
	boot() {
		if (this.tickingMode === 2 && !this.tickingState) this.startTicking();
	}
	shutdown(fromScene) {
		if (this.isShutdown) return;
		this.stop();
		if (this.tickingState) this.stopTicking();
		super.shutdown(fromScene);
	}
	setTickingMode(mode) {
		if (typeof mode === "string") mode = TICKINGMODE[mode];
		this.tickingMode = mode;
	}
	startTicking() {
		this.tickingState = true;
	}
	stopTicking() {
		this.tickingState = false;
	}
	get isRunning() {
		return this._isRunning;
	}
	set isRunning(value) {
		if (this._isRunning === value) return;
		this._isRunning = value;
		if (this.tickingMode === 1 && value != this.tickingState) {
			if (value) this.startTicking();
			else this.stopTicking();
		}
	}
	start() {
		this.isPaused = false;
		this.isRunning = true;
		return this;
	}
	pause() {
		if (this.isRunning) {
			this.isPaused = true;
			this.isRunning = false;
		}
		return this;
	}
	resume() {
		if (this.isPaused) {
			this.isPaused = false;
			this.isRunning = true;
		}
		return this;
	}
	stop() {
		this.isPaused = false;
		this.isRunning = false;
		return this;
	}
	complete() {
		this.isPaused = false;
		this.isRunning = false;
		this.emit("complete", this.parent, this);
	}
};
var TICKINGMODE = {
	"no": 0,
	"lazy": 1,
	"always": 2
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/componentbase/SceneUpdateTickTask.js
var GetValue$80 = __webpack_exports__Utils.Objects.GetValue;
var SceneUpdateTickTask = class extends TickTask {
	constructor(parent, config) {
		super(parent, config);
		var defaultEventName = this.scene ? "update" : "step";
		this.tickEventName = GetValue$80(config, "tickEventName", defaultEventName);
		this.isSceneTicker = !IsGameUpdateEvent(this.tickEventName);
	}
	startTicking() {
		super.startTicking();
		if (this.isSceneTicker) this.scene.sys.events.on(this.tickEventName, this.update, this);
		else this.game.events.on(this.tickEventName, this.update, this);
	}
	stopTicking() {
		super.stopTicking();
		if (this.isSceneTicker && this.scene) this.scene.sys.events.off(this.tickEventName, this.update, this);
		else if (this.game) this.game.events.off(this.tickEventName, this.update, this);
	}
};
var IsGameUpdateEvent = function(eventName) {
	return eventName === "step" || eventName === "poststep";
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/componentbase/timerticktask/Timer.js
var GetValue$79 = __webpack_exports__Utils.Objects.GetValue;
var Clamp$6 = __webpack_exports__Math.Clamp;
var Timer = class {
	constructor(config) {
		this.resetFromJSON(config);
	}
	resetFromJSON(o) {
		this.state = GetValue$79(o, "state", IDLE$6);
		this.timeScale = GetValue$79(o, "timeScale", 1);
		this.delay = GetValue$79(o, "delay", 0);
		this.repeat = GetValue$79(o, "repeat", 0);
		this.repeatCounter = GetValue$79(o, "repeatCounter", 0);
		this.repeatDelay = GetValue$79(o, "repeatDelay", 0);
		this.duration = GetValue$79(o, "duration", 0);
		this.nowTime = GetValue$79(o, "nowTime", 0);
		this.justRestart = GetValue$79(o, "justRestart", false);
	}
	toJSON() {
		return {
			state: this.state,
			timeScale: this.timeScale,
			delay: this.delay,
			repeat: this.repeat,
			repeatCounter: this.repeatCounter,
			repeatDelay: this.repeatDelay,
			duration: this.duration,
			nowTime: this.nowTime,
			justRestart: this.justRestart
		};
	}
	destroy() {}
	setTimeScale(timeScale) {
		this.timeScale = timeScale;
		return this;
	}
	setDelay(delay) {
		if (delay === void 0) delay = 0;
		this.delay = delay;
		return this;
	}
	setDuration(duration) {
		this.duration = duration;
		return this;
	}
	setRepeat(repeat) {
		this.repeat = repeat;
		return this;
	}
	setRepeatInfinity() {
		this.repeat = -1;
		return this;
	}
	setRepeatDelay(repeatDelay) {
		this.repeatDelay = repeatDelay;
		return this;
	}
	start() {
		this.nowTime = this.delay > 0 ? -this.delay : 0;
		this.state = this.nowTime >= 0 ? COUNTDOWN : DELAY;
		this.repeatCounter = 0;
		return this;
	}
	stop() {
		this.state = IDLE$6;
		return this;
	}
	update(time, delta) {
		if (this.state === IDLE$6 || this.state === DONE || delta === 0 || this.timeScale === 0) return;
		this.nowTime += delta * this.timeScale;
		this.justRestart = false;
		if (this.nowTime >= this.duration) {
			if (this.repeat === -1 || this.repeatCounter < this.repeat) {
				this.repeatCounter++;
				this.justRestart = true;
				this.nowTime -= this.duration;
				if (this.repeatDelay > 0) {
					this.nowTime -= this.repeatDelay;
					this.state = REPEATDELAY;
				}
			} else {
				this.nowTime = this.duration;
				this.state = DONE;
			}
		} else if (this.nowTime >= 0) this.state = COUNTDOWN;
	}
	get t() {
		var t;
		switch (this.state) {
			case IDLE$6:
			case DELAY:
			case REPEATDELAY:
				t = 0;
				break;
			case COUNTDOWN:
				t = this.nowTime / this.duration;
				break;
			case DONE: t = 1;
		}
		return Clamp$6(t, 0, 1);
	}
	set t(value) {
		value = Clamp$6(value, -1, 1);
		if (value < 0) {
			this.state = DELAY;
			this.nowTime = -this.delay * value;
		} else {
			this.state = COUNTDOWN;
			this.nowTime = this.duration * value;
			if (value === 1 && this.repeat !== 0) this.repeatCounter++;
		}
	}
	setT(t) {
		this.t = t;
		return this;
	}
	get isIdle() {
		return this.state === IDLE$6;
	}
	get isDelay() {
		return this.state === DELAY;
	}
	get isCountDown() {
		return this.state === COUNTDOWN;
	}
	get isRunning() {
		return this.state === DELAY || this.state === COUNTDOWN;
	}
	get isDone() {
		return this.state === DONE;
	}
	get isOddIteration() {
		return (this.repeatCounter & 1) === 1;
	}
	get isEvenIteration() {
		return (this.repeatCounter & 1) === 0;
	}
};
var IDLE$6 = 0;
var DELAY = 1;
var COUNTDOWN = 2;
var REPEATDELAY = 3;
var DONE = -1;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/componentbase/timerticktask/TimerTask.js
var TimerTickTask = class extends SceneUpdateTickTask {
	constructor(parent, config) {
		super(parent, config);
		this.timer = new Timer();
	}
	shutdown(fromScene) {
		if (this.isShutdown) return;
		super.shutdown(fromScene);
		this.timer.destroy();
		this.timer = void 0;
	}
	start() {
		this.timer.start();
		super.start();
		return this;
	}
	stop() {
		this.timer.stop();
		super.stop();
		return this;
	}
	complete() {
		this.timer.stop();
		super.complete();
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/componentbase/tweentask/EaseValueTaskBase.js
var GetValue$78 = __webpack_exports__Utils.Objects.GetValue;
var GetAdvancedValue$3 = __webpack_exports__Utils.Objects.GetAdvancedValue;
var GetEaseFunction = __webpack_exports__Tweens.Builders.GetEaseFunction;
var EaseValueTaskBase = class extends TimerTickTask {
	resetFromJSON(o) {
		this.timer.resetFromJSON(GetValue$78(o, "timer"));
		this.setEnable(GetValue$78(o, "enable", true));
		this.setTarget(GetValue$78(o, "target", this.parent));
		this.setDelay(GetAdvancedValue$3(o, "delay", 0));
		this.setDuration(GetAdvancedValue$3(o, "duration", 1e3));
		this.setEase(GetValue$78(o, "ease", "Linear"));
		this.setRepeat(GetValue$78(o, "repeat", 0));
		return this;
	}
	setEnable(e) {
		if (e == void 0) e = true;
		this.enable = e;
		return this;
	}
	setTarget(target) {
		if (target === void 0) target = this.parent;
		this.target = target;
		return this;
	}
	setDelay(time) {
		this.delay = time;
		return this;
	}
	setDuration(time) {
		this.duration = time;
		return this;
	}
	setRepeat(repeat) {
		this.repeat = repeat;
		return this;
	}
	setRepeatDelay(repeatDelay) {
		this.repeatDelay = repeatDelay;
		return this;
	}
	setEase(ease) {
		if (ease === void 0) ease = "Linear";
		this.ease = ease;
		this.easeFn = GetEaseFunction(ease);
		return this;
	}
	start() {
		if (this.timer.isRunning) return this;
		super.start();
		return this;
	}
	restart() {
		this.timer.stop();
		this.start.apply(this, arguments);
		return this;
	}
	stop(toEnd) {
		if (toEnd === void 0) toEnd = false;
		super.stop();
		if (toEnd) {
			this.timer.setT(1);
			this.updateTarget(this.target, this.timer);
			this.complete();
		}
		return this;
	}
	update(time, delta) {
		if (!this.isRunning || !this.enable || this.parent.hasOwnProperty("active") && !this.parent.active) return this;
		var target = this.target, timer = this.timer;
		timer.update(time, delta);
		if (!timer.isDelay) this.updateTarget(target, timer);
		this.emit("update", target, this);
		if (timer.isDone) this.complete();
		return this;
	}
	updateTarget(target, timer) {}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/scale/Scale.js
var GetValue$77 = __webpack_exports__Utils.Objects.GetValue;
var GetAdvancedValue$2 = __webpack_exports__Utils.Objects.GetAdvancedValue;
var Linear$6 = __webpack_exports__Math.Linear;
var Scale$1 = class extends EaseValueTaskBase {
	constructor(gameObject, config) {
		super(gameObject, config);
		this.scaleStart = {};
		this.scaleEnd = {};
		this.resetFromJSON(config);
		this.boot();
	}
	resetFromJSON(o) {
		super.resetFromJSON(o);
		this.setMode(GetValue$77(o, "mode", 0));
		this.setScaleRange(GetAdvancedValue$2(o, "start", void 0), GetAdvancedValue$2(o, "end", 0));
		return this;
	}
	setMode(m) {
		if (typeof m === "string") m = MODE$3[m];
		this.mode = m;
		return this;
	}
	setScaleRange(start, end) {
		if (typeof start === "number") {
			this.startX = start;
			this.startY = start;
		} else {
			this.startX = GetAdvancedValue$2(start, "x", this.parent.scaleX);
			this.startY = GetAdvancedValue$2(start, "y", this.parent.scaleY);
		}
		if (typeof end === "number") {
			this.endX = end;
			this.endY = end;
		} else {
			this.endX = GetAdvancedValue$2(end, "x", void 0);
			this.endY = GetAdvancedValue$2(end, "y", void 0);
		}
		this.hasScaleX = this.startX !== void 0 && this.endX !== void 0;
		this.hasScaleY = this.startY !== void 0 && this.endY !== void 0;
		return this;
	}
	start() {
		if (this.timer.isRunning) return this;
		var gameObject = this.parent;
		if (this.hasScaleX) gameObject.scaleX = this.startX;
		if (this.hasScaleY) gameObject.scaleY = this.startY;
		var repeat = this.repeat;
		if (this.mode === 2) {
			if (repeat !== -1) repeat = (repeat + 1) * 2 - 1;
		}
		this.timer.setDelay(this.delay).setDuration(this.duration).setRepeat(repeat);
		super.start();
		return this;
	}
	updateTarget(gameObject, timer) {
		var t = timer.t;
		if (timer.isOddIteration) t = 1 - t;
		t = this.easeFn(t);
		if (this.hasScaleX) gameObject.scaleX = Linear$6(this.startX, this.endX, t);
		if (this.hasScaleY) gameObject.scaleY = Linear$6(this.startY, this.endY, t);
	}
	complete() {
		super.complete();
		if (this.mode === 1) this.parent.destroy();
		return this;
	}
};
var MODE$3 = {
	stop: 0,
	destroy: 1,
	yoyo: 2
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/scale/PopUp.js
var PopUp = function(gameObject, duration, orientation, ease, scale) {
	if (ease === void 0) ease = "Cubic";
	var start, end;
	switch (orientation) {
		case 0:
		case "x":
			start = { x: 0 };
			end = { x: gameObject.scaleX };
			break;
		case 1:
		case "y":
			start = { y: 0 };
			end = { y: gameObject.scaleY };
			break;
		default:
			start = 0;
			end = gameObject.scale;
	}
	var config = {
		mode: 0,
		start,
		end,
		duration,
		ease
	};
	if (scale === void 0) scale = new Scale$1(gameObject, config);
	else scale.resetFromJSON(config);
	scale.restart();
	return scale;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/popup.js
var popup_default = PopUp;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/scale/ScaleDownDestroy.js
var ScaleDownDestroy = function(gameObject, duration, orientation, ease, destroyMode, scale) {
	if (ease === void 0) ease = "Linear";
	if (destroyMode instanceof Scale$1) {
		scale = destroyMode;
		destroyMode = void 0;
	}
	if (destroyMode === void 0) destroyMode = true;
	var config = {};
	config.mode = destroyMode ? 1 : 0;
	switch (orientation) {
		case 0:
		case "x":
			config.end = { x: 0 };
			break;
		case 1:
		case "y":
			config.end = { y: 0 };
			break;
		default: config.end = 0;
	}
	config.duration = duration;
	config.ease = ease;
	if (scale === void 0) scale = new Scale$1(gameObject, config);
	else scale.resetFromJSON(config);
	scale.restart();
	return scale;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/scale-down-destroy.js
var scale_down_destroy_default = ScaleDownDestroy;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/scale/Yoyo.js
var Yoyo = function(gameObject, duration, peakValue, repeat, orientation, ease, scale) {
	if (peakValue === void 0) peakValue = 1.2;
	if (repeat === void 0) repeat = 0;
	if (ease === void 0) ease = "Cubic";
	var start, end;
	switch (orientation) {
		case 0:
		case "x":
			start = { x: gameObject.scaleX };
			end = { x: peakValue };
			break;
		case 1:
		case "y":
			start = { y: gameObject.scaleX };
			end = { y: peakValue };
			break;
		default:
			start = gameObject.scaleX;
			end = peakValue;
	}
	var config = {
		mode: 2,
		start,
		end,
		duration: duration / 2,
		ease,
		repeat
	};
	if (scale === void 0) scale = new Scale$1(gameObject, config);
	else scale.resetFromJSON(config);
	scale.restart();
	return scale;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/promise/WaitEvent.js
var WaitEvent = function(eventEmitter, eventName) {
	return new Promise(function(resolve, reject) {
		eventEmitter.once(eventName, function() {
			resolve();
		});
	});
};
var WaitComplete = function(eventEmitter) {
	return WaitEvent(eventEmitter, "complete");
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/scale/ScaleMethods.js
var IsPlainObject$19 = __webpack_exports__Utils.Objects.IsPlainObject;
var ScaleMethods_default = {
	onInitScale() {
		var gameObject = this;
		var scale = this._scaleBehavior;
		scale.completeEventName = void 0;
		scale.on("complete", function() {
			if (scale.completeEventName) {
				gameObject.emit(scale.completeEventName, gameObject);
				scale.completeEventName = void 0;
			}
		});
	},
	popUp(duration, orientation, ease) {
		if (IsPlainObject$19(duration)) {
			var config = duration;
			duration = config.duration;
			orientation = config.orientation;
			ease = config.ease;
		}
		var isInit = this._scaleBehavior === void 0;
		this._scaleBehavior = PopUp(this, duration, orientation, ease, this._scaleBehavior);
		if (isInit) this.onInitScale();
		this._scaleBehavior.completeEventName = "popup.complete";
		return this;
	},
	popUpPromise(duration, orientation, ease) {
		this.popUp(duration, orientation, ease);
		return WaitComplete(this._scaleBehavior);
	},
	isRunningPopUp() {
		return this._scaleBehavior && this._scaleBehavior.completeEventName === "popup.complete";
	},
	scaleDownDestroy(duration, orientation, ease, destroyMode) {
		if (IsPlainObject$19(duration)) {
			var config = duration;
			duration = config.duration;
			orientation = config.orientation;
			ease = config.ease;
			destroyMode = config.destroy;
		}
		var isInit = this._scaleBehavior === void 0;
		this._scaleBehavior = ScaleDownDestroy(this, duration, orientation, ease, destroyMode, this._scaleBehavior);
		if (isInit) this.onInitScale();
		this._scaleBehavior.completeEventName = "scaledown.complete";
		return this;
	},
	scaleDownDestroyPromise(duration, orientation, ease, destroyMode) {
		this.scaleDownDestroy(duration, orientation, ease, destroyMode);
		return WaitComplete(this._scaleBehavior);
	},
	scaleDown(duration, orientation, ease) {
		this.scaleDownDestroy(duration, orientation, ease, false);
		return this;
	},
	scaleDownPromise(duration, orientation, ease) {
		this.scaleDown(duration, orientation, ease);
		return WaitComplete(this._scaleBehavior);
	},
	isRunningScaleDown() {
		return this._scaleBehavior && this._scaleBehavior.completeEventName === "scaledown.complete";
	},
	scaleYoyo(duration, peakValue, repeat, orientation, ease) {
		if (IsPlainObject$19(duration)) {
			var config = duration;
			duration = config.duration;
			peakValue = config.peakValue;
			repeat = config.repeat;
			orientation = config.orientation;
			ease = config.ease;
		}
		var isInit = this._scaleBehavior === void 0;
		this._scaleBehavior = Yoyo(this, duration, peakValue, repeat, orientation, ease, this._scaleBehavior);
		if (isInit) this.onInitScale();
		this._scaleBehavior.completeEventName = "scaleyoyo.complete";
		return this;
	},
	scaleYoyoPromise(duration, peakValue, repeat, orientation, ease) {
		this.scaleYoyo(duration, peakValue, repeat, orientation, ease);
		return WaitComplete(this._scaleBehavior);
	},
	isRunningScaleYoyo() {
		return this._scaleBehavior && (this._scaleBehavior.completeEventName = "scaleyoyo.complete");
	},
	isRunningEaseScale() {
		return this.isRunningPopUp() || this.isRunningScaleDown() || this.isRunningScaleYoyo();
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/ScaleMethods.js
var methods$9 = {};
Object.assign(methods$9, ScaleMethods_default);
methods$9.onInitScale = function() {
	ScaleMethods_default.onInitScale.call(this);
	var gameObject = this;
	this._scaleBehavior.on("update", function() {
		var parent = GetParentSizerMethods_default.getParentSizer(gameObject);
		if (parent) parent.resetChildPositionState(gameObject);
	});
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/fade/Fade.js
var GetValue$76 = __webpack_exports__Utils.Objects.GetValue;
var GetAdvancedValue$1 = __webpack_exports__Utils.Objects.GetAdvancedValue;
var Linear$5 = __webpack_exports__Math.Linear;
var Fade = class extends EaseValueTaskBase {
	constructor(gameObject, config) {
		super(gameObject, config);
		this.resetFromJSON(config);
		this.boot();
	}
	resetFromJSON(o) {
		super.resetFromJSON(o);
		this.setMode(GetValue$76(o, "mode", 0));
		this.setAlphaRange(GetAdvancedValue$1(o, "start", this.parent.alpha), GetAdvancedValue$1(o, "end", 0));
		return this;
	}
	setMode(m) {
		if (typeof m === "string") m = MODE$2[m];
		this.mode = m;
		return this;
	}
	setAlphaRange(start, end) {
		this.alphaStart = start;
		this.alphaEnd = end;
		return this;
	}
	start() {
		if (this.timer.isRunning) return this;
		this.parent.setAlpha(this.alphaStart);
		this.timer.setDelay(this.delay).setDuration(this.duration).setRepeat(this.mode === 2 ? -1 : 0);
		super.start();
		return this;
	}
	updateTarget(gameObject, timer) {
		var t = timer.t;
		if (timer.isOddIteration) t = 1 - t;
		gameObject.alpha = Linear$5(this.alphaStart, this.alphaEnd, t);
	}
	complete() {
		super.complete();
		if (this.mode === 1) this.parent.destroy();
		return this;
	}
};
var MODE$2 = {
	stop: 0,
	destroy: 1,
	yoyo: 2
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/fade/FadeIn.js
var IsPlainObject$18 = __webpack_exports__Utils.Objects.IsPlainObject;
var FadeIn = function(gameObject, duration, alpha, fade) {
	var startAlpha, endAlpha;
	if (IsPlainObject$18(alpha)) {
		startAlpha = alpha.start;
		endAlpha = alpha.end;
	} else endAlpha = alpha;
	if (startAlpha === void 0) startAlpha = 0;
	if (endAlpha === void 0) endAlpha = 1;
	var config = {
		mode: 0,
		start: startAlpha,
		end: endAlpha,
		duration
	};
	if (fade === void 0) fade = new Fade(gameObject, config);
	else fade.resetFromJSON(config);
	fade.restart();
	return fade;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/fade-in.js
var fade_in_default = FadeIn;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/fade/FadeOutDestroy.js
var FadeOutDestroy = function(gameObject, duration, destroyMode, fade) {
	if (destroyMode instanceof Fade) {
		fade = destroyMode;
		destroyMode = void 0;
	}
	if (destroyMode === void 0) destroyMode = true;
	var config = {
		mode: destroyMode ? 1 : 0,
		end: 0,
		duration
	};
	if (fade === void 0) fade = new Fade(gameObject, config);
	else fade.resetFromJSON(config);
	fade.restart();
	return fade;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/fade-out-destroy.js
var fade_out_destroy_default = FadeOutDestroy;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/fade/FadeMethods.js
var IsPlainObject$17 = __webpack_exports__Utils.Objects.IsPlainObject;
var FadeMethods_default = {
	onInitFade() {
		var gameObject = this;
		var fade = this._fade;
		fade.completeEventName = void 0;
		fade.on("complete", function() {
			if (fade.completeEventName) {
				gameObject.emit(fade.completeEventName, gameObject);
				fade.completeEventName = void 0;
			}
		});
	},
	fadeIn(duration, alpha) {
		if (IsPlainObject$17(duration)) {
			var config = duration;
			duration = config.duration;
			alpha = config.alpha;
		}
		var isInit = this._fade === void 0;
		this._fade = FadeIn(this, duration, alpha, this._fade);
		if (isInit) this.onInitFade();
		this._fade.completeEventName = "fadein.complete";
		return this;
	},
	fadeInPromise(duration, alpha) {
		this.fadeIn(duration, alpha);
		return WaitComplete(this._fade);
	},
	isRunningFadeIn() {
		return this._fade && this._fade.completeEventName === "fadein.complete";
	},
	fadeOutDestroy(duration, destroyMode) {
		if (IsPlainObject$17(duration)) {
			var config = duration;
			duration = config.duration;
			destroyMode = config.destroy;
		}
		var isInit = this._fade === void 0;
		this._fade = FadeOutDestroy(this, duration, destroyMode, this._fade);
		if (isInit) this.onInitFade();
		this._fade.completeEventName = "fadeout.complete";
		return this;
	},
	fadeOutDestroyPromise(duration, destroyMode) {
		this.fadeOutDestroy(duration, destroyMode);
		return WaitComplete(this._fade);
	},
	fadeOut(duration) {
		this.fadeOutDestroy(duration, false);
		return this;
	},
	fadeOutPromise(duration) {
		this.fadeOut(duration);
		return WaitComplete(this._fade);
	},
	isRunningFadeOut() {
		return this._fade && this._fade.completeEventName === "fadeout.complete";
	},
	isRunningEaseFade() {
		return this.isRunningFadeIn() || this.isRunningFadeOut();
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/FadeMethods.js
var methods$8 = {};
Object.assign(methods$8, FadeMethods_default);
methods$8.onInitFade = function() {
	FadeMethods_default.onInitFade.call(this);
	var gameObject = this;
	this._fade.on("update", function() {
		var parent = GetParentSizerMethods_default.getParentSizer(gameObject);
		if (parent) parent.resetChildAlphaState(gameObject);
	});
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/easemove/EaseMove.js
var GetValue$75 = __webpack_exports__Utils.Objects.GetValue;
var GetAdvancedValue = __webpack_exports__Utils.Objects.GetAdvancedValue;
var Linear$4 = __webpack_exports__Math.Linear;
var EaseMove = class extends EaseValueTaskBase {
	constructor(gameObject, config) {
		super(gameObject, config);
		this.resetFromJSON(config);
		this.boot();
	}
	resetFromJSON(o) {
		super.resetFromJSON(o);
		this.setMode(GetValue$75(o, "mode", 0));
		if (o && (o.hasOwnProperty("x") || o.hasOwnProperty("y"))) {
			var endX = GetAdvancedValue(o, "x", void 0);
			var endY = GetAdvancedValue(o, "y", void 0);
			this.setTargetPosition(endX, endY);
		} else this.setTargetPosition(o);
		return this;
	}
	setMode(m) {
		if (typeof m === "string") m = MODE$1[m];
		this.mode = m;
		return this;
	}
	setTargetPosition(x, y) {
		if (typeof x === "number" || typeof y === "number") {
			this.startX = this.parent.x;
			this.startY = this.parent.y;
			this.endX = x;
			this.endY = y;
		} else {
			var config = x;
			this.startX = GetAdvancedValue(config, "startX", void 0);
			this.startY = GetAdvancedValue(config, "startY", void 0);
			this.endX = GetAdvancedValue(config, "endX", void 0);
			this.endY = GetAdvancedValue(config, "endY", void 0);
		}
		this.hasMoveX = this.startX !== void 0 && this.endX !== void 0;
		this.hasMoveY = this.startY !== void 0 && this.endY !== void 0;
		return this;
	}
	start() {
		if (this.timer.isRunning) return this;
		var gameObject = this.parent;
		if (this.hasMoveX) gameObject.x = this.startX;
		if (this.hasMoveY) gameObject.y = this.startY;
		this.timer.setDelay(this.delay).setDuration(this.duration).setRepeat(this.mode === 2 ? -1 : 0);
		super.start();
		return this;
	}
	updateTarget(gameObject, timer) {
		var t = timer.t;
		if (timer.isOddIteration) t = 1 - t;
		t = this.easeFn(t);
		if (this.hasMoveX) gameObject.x = Linear$4(this.startX, this.endX, t);
		if (this.hasMoveY) gameObject.y = Linear$4(this.startY, this.endY, t);
	}
	complete() {
		super.complete();
		if (this.mode === 1) this.parent.destroy();
		return this;
	}
};
var MODE$1 = {
	stop: 0,
	destroy: 1,
	yoyo: 2
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/easemove/ParseValue.js
var ParseValue = function(propertyValue, startValue) {
	if (typeof propertyValue === "number") return propertyValue;
	else {
		var op = propertyValue[0];
		var num = parseFloat(propertyValue.substr(2));
		switch (op) {
			case "+": return startValue + num;
			case "-": return startValue - num;
			case "*": return startValue * num;
			case "/": return startValue / num;
		}
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/easemove/EaseMoveTo.js
var EaseMoveTo = function(gameObject, duration, endX, endY, ease, destroyMode, easeMove) {
	if (destroyMode instanceof EaseMove) {
		easeMove = destroyMode;
		destroyMode = void 0;
	}
	if (destroyMode === void 0) destroyMode = false;
	var config = {};
	config.mode = destroyMode ? 1 : 0;
	if (endX !== void 0) {
		config.startX = gameObject.x;
		config.endX = ParseValue(endX, gameObject.x);
	}
	if (endY !== void 0) {
		config.startY = gameObject.y;
		config.endY = ParseValue(endY, gameObject.y);
	}
	config.duration = duration;
	config.ease = ease === void 0 ? "Linear" : ease;
	if (easeMove === void 0) easeMove = new EaseMove(gameObject, config);
	else easeMove.resetFromJSON(config);
	easeMove.restart();
	return easeMove;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/easemove/EaseMoveFrom.js
var EaseMoveFrom = function(gameObject, duration, startX, startY, ease, destroyMode, easeMove) {
	if (destroyMode instanceof EaseMove) {
		easeMove = destroyMode;
		destroyMode = void 0;
	}
	if (destroyMode === void 0) destroyMode = false;
	var config = {};
	config.mode = destroyMode ? 1 : 0;
	if (startX !== void 0) {
		config.startX = ParseValue(startX, gameObject.x);
		config.endX = gameObject.x;
	}
	if (startY !== void 0) {
		config.startY = ParseValue(startY, gameObject.y);
		config.endY = gameObject.y;
	}
	config.duration = duration;
	config.ease = ease === void 0 ? "Linear" : ease;
	if (easeMove === void 0) easeMove = new EaseMove(gameObject, config);
	else easeMove.resetFromJSON(config);
	easeMove.restart();
	return easeMove;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/easemove/EaseMoveMethods.js
var IsPlainObject$16 = __webpack_exports__Utils.Objects.IsPlainObject;
var DistanceBetween$5 = __webpack_exports__Math.Distance.Between;
var EaseMoveMethods_default = {
	onInitEaseMove() {
		var gameObject = this;
		var easeMove = this._easeMove;
		easeMove.completeEventName = void 0;
		easeMove.on("complete", function() {
			if (easeMove.completeEventName) {
				gameObject.emit(easeMove.completeEventName, gameObject);
				easeMove.completeEventName = void 0;
			}
		});
	},
	moveFrom(duration, x, y, ease, destroyMode) {
		if (IsPlainObject$16(duration)) {
			var config = duration;
			x = config.x;
			y = config.y;
			if (config.hasOwnProperty("speed")) duration = DistanceBetween$5(x, y, this.x, this.y) * 1e3 / config.speed;
			else duration = config.duration;
			ease = config.ease;
		}
		var isInit = this._easeMove === void 0;
		this._easeMove = EaseMoveFrom(this, duration, x, y, ease, destroyMode, this._easeMove);
		if (isInit) this.onInitEaseMove();
		this._easeMove.completeEventName = "movefrom.complete";
		return this;
	},
	moveFromPromise(duration, x, y, ease, destroyMode) {
		this.moveFrom(duration, x, y, ease, destroyMode);
		return WaitComplete(this._easeMove);
	},
	moveFromDestroy(duration, x, y, ease) {
		this.moveFrom(duration, x, y, ease, true);
		return this;
	},
	moveFromDestroyPromise(duration, x, y, ease) {
		this.moveFromDestroy(duration, x, y, ease);
		return WaitComplete(this._easeMove);
	},
	isRunningMoveFrom() {
		return this._easeMove && (this._easeMove.completeEventName = "movefrom.complete");
	},
	moveTo(duration, x, y, ease, destroyMode) {
		if (IsPlainObject$16(duration)) {
			var config = duration;
			x = config.x;
			y = config.y;
			if (config.hasOwnProperty("speed")) duration = DistanceBetween$5(x, y, this.x, this.y) * 1e3 / config.speed;
			else duration = config.duration;
			ease = config.ease;
		}
		var isInit = this._easeMove === void 0;
		this._easeMove = EaseMoveTo(this, duration, x, y, ease, destroyMode, this._easeMove);
		if (isInit) this.onInitEaseMove();
		this._easeMove.completeEventName;
		return this;
	},
	moveToPromise(duration, x, y, ease, destroyMode) {
		this.moveTo(duration, x, y, ease, destroyMode);
		return WaitComplete(this._easeMove);
	},
	moveToDestroy(duration, x, y, ease) {
		this.moveTo(duration, x, y, ease, true);
		return this;
	},
	moveToDestroyPromise(duration, x, y, ease) {
		this.moveToDestroy(duration, x, y, ease, true);
		return WaitComplete(this._easeMove);
	},
	isRunningMoveTo() {
		return this._easeMove && this._easeMove.completeEventName === "moveto.complete";
	},
	isRunningEaseMove() {
		return this.isRunningMoveFrom() || this.isRunningMoveTo();
	},
	moveStop(toEnd) {
		if (!this._easeMove) return this;
		this._easeMove.stop(toEnd);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/EaseMoveMethods.js
var methods$7 = {};
Object.assign(methods$7, EaseMoveMethods_default);
methods$7.onInitEaseMove = function() {
	EaseMoveMethods_default.onInitEaseMove.call(this);
	var gameObject = this;
	this._easeMove.on("update", function() {
		var parent = GetParentSizerMethods_default.getParentSizer(gameObject);
		if (parent) parent.resetChildPositionState(gameObject);
	});
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/shake/ShakePosition.js
var GetValue$74 = __webpack_exports__Utils.Objects.GetValue;
var ShakePosition = class extends TickTask {
	constructor(gameObject, config) {
		super(gameObject, config);
		this.timer = new Timer();
		this.resetFromJSON(config);
		this.boot();
	}
	resetFromJSON(o) {
		this.timer.resetFromJSON(GetValue$74(o, "timer"));
		this.setEnable(GetValue$74(o, "enable", true));
		this.setMode(GetValue$74(o, "mode", 1));
		this.isRunning = GetValue$74(o, "isRunning", false);
		this.setMagnitudeMode(GetValue$74(o, "magnitudeMode", 1));
		this.setAxisMode(GetValue$74(o, "axis", 0));
		this.setDuration(GetValue$74(o, "duration", 500));
		this.setMagnitude(GetValue$74(o, "magnitude", 10));
		this.ox = GetValue$74(o, "ox", void 0);
		this.oy = GetValue$74(o, "oy", void 0);
		return this;
	}
	toJSON() {
		return {
			timer: this.timer.toJSON(),
			enable: this.enable,
			mode: this.mode,
			isRunning: this.isRunning,
			magnitudeMode,
			duration: this.duration,
			magnitude: this.magnitude,
			ox: this.ox,
			oy: this.oy
		};
	}
	shutdown(fromScene) {
		if (this.isShutdown) return;
		super.shutdown(fromScene);
		this.timer.destroy();
		this.timer = void 0;
	}
	startTicking() {
		super.startTicking();
		if (this.mode === 0) {
			this.scene.game.events.on("poststep", this.update, this);
			this.scene.game.events.on("prestep", this.backToOrigin, this);
		} else this.scene.sys.events.on("preupdate", this.update, this);
	}
	stopTicking() {
		super.stopTicking();
		if (this.scene) {
			if (this.mode === 0) {
				this.scene.game.events.off("poststep", this.update, this);
				this.scene.game.events.off("prestep", this.backToOrigin, this);
			} else this.scene.sys.events.off("preupdate", this.update, this);
		}
	}
	setEnable(e) {
		if (e == void 0) e = true;
		this.enable = e;
		return this;
	}
	setMode(mode) {
		if (typeof mode === "string") mode = MODE[mode];
		this.mode = mode;
		return this;
	}
	setMagnitudeMode(magnitudeMode) {
		if (typeof magnitudeMode === "string") magnitudeMode = MANITUDEMODE[magnitudeMode];
		this.magnitudeMode = magnitudeMode;
		return this;
	}
	setAxisMode(m) {
		if (typeof m === "string") m = DIRECTIONNODE[m];
		this.axisMode = m;
		return this;
	}
	setDuration(duration) {
		this.duration = duration;
		return this;
	}
	setMagnitude(magnitude) {
		this.magnitude = magnitude;
		return this;
	}
	start(duration, magnitude) {
		if (typeof duration !== "number") {
			var config = duration;
			magnitude = GetValue$74(config, "magnitude", void 0);
			duration = GetValue$74(config, "duration", void 0);
		}
		if (magnitude !== void 0) this.setMagnitude(magnitude);
		if (duration !== void 0) this.setDuration(duration);
		this.timer.setDuration(this.duration).start();
		super.start();
		return this;
	}
	shake(duration, magnitude) {
		this.start(duration, magnitude);
		return this;
	}
	update(time, delta) {
		if (!this.isRunning || !this.enable) return this;
		var gameObject = this.parent;
		if (!gameObject.active) return this;
		this.timer.update(time, delta);
		if (this.timer.isDone) {
			this.backToOrigin();
			this.complete();
		} else {
			if (this.ox === void 0) {
				this.ox = gameObject.x;
				this.oy = gameObject.y;
			}
			var magnitude = this.magnitude;
			if (this.magnitudeMode === 1) magnitude *= 1 - this.timer.t;
			var a = Math.random() * Math.PI * 2;
			var x = this.ox + Math.cos(a) * magnitude;
			var y = this.oy + Math.sin(a) * magnitude;
			switch (this.axisMode) {
				case 1:
					gameObject.x = x;
					break;
				case 2:
					gameObject.y = y;
					break;
				default:
					gameObject.x = x;
					gameObject.y = y;
			}
		}
		return this;
	}
	backToOrigin() {
		if (!this.isRunning || !this.enable) return this;
		if (this.ox === void 0) return this;
		var gameObject = this.parent;
		switch (this.axisMode) {
			case 1:
				gameObject.x = this.ox;
				break;
			case 2:
				gameObject.y = this.oy;
				break;
			default:
				gameObject.x = this.ox;
				gameObject.y = this.oy;
		}
		this.ox = void 0;
		this.oy = void 0;
		return this;
	}
};
var MODE = {
	effect: 0,
	behavior: 1
};
var DIRECTIONNODE = {
	"both": 0,
	"h&v": 0,
	"x&y": 0,
	"horizontal": 1,
	"h": 1,
	"x": 1,
	"vertical": 2,
	"v": 2,
	"y": 2
};
var MANITUDEMODE = {
	constant: 0,
	decay: 1
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/shake/Shake.js
var Shake_default = ShakePosition;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/ShakeMethods.js
var IsPlainObject$15 = __webpack_exports__Utils.Objects.IsPlainObject;
var OnInitShake = function(gameObject, shake) {
	shake.on("complete", function() {
		gameObject.emit("shake.complete", gameObject);
	});
};
var ShakeMethods_default = {
	shake(duration, magnitude, magnitudeMode) {
		if (IsPlainObject$15(duration)) {
			var config = duration;
			duration = config.duration;
			magnitude = config.magnitude;
			magnitudeMode = config.magnitudeMode;
		}
		if (this._shake === void 0) {
			this._shake = new Shake_default(this, {
				mode: 0,
				magnitudeMode: 1
			});
			OnInitShake(this, this._shake);
		}
		if (duration !== void 0) this._shake.setDuration(duration);
		if (magnitude !== void 0) this._shake.setMagnitude(magnitude);
		if (magnitudeMode !== void 0) this._shake.setMagnitudeMode(magnitudeMode);
		this._shake.shake();
		return this;
	},
	shakePromise(duration, alpha) {
		this.shake(duration, alpha);
		return WaitComplete(this._shake);
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/ease/EaseValueTask.js
var GetValue$73 = __webpack_exports__Utils.Objects.GetValue;
var Linear$3 = __webpack_exports__Math.Linear;
var EaseValueTask = class extends EaseValueTaskBase {
	constructor(gameObject, config) {
		super(gameObject, config);
		this.resetFromJSON();
		this.boot();
	}
	start(config) {
		if (this.timer.isRunning) return this;
		var target = this.target;
		this.propertyKey = GetValue$73(config, "key", "value");
		var currentValue = target[this.propertyKey];
		this.fromValue = GetValue$73(config, "from", currentValue);
		this.toValue = GetValue$73(config, "to", currentValue);
		this.setEase(GetValue$73(config, "ease", this.ease));
		this.setDuration(GetValue$73(config, "duration", this.duration));
		this.setRepeat(GetValue$73(config, "repeat", 0));
		this.setDelay(GetValue$73(config, "delay", 0));
		this.setRepeatDelay(GetValue$73(config, "repeatDelay", 0));
		this.timer.setDuration(this.duration).setRepeat(this.repeat).setDelay(this.delay).setRepeatDelay(this.repeatDelay);
		target[this.propertyKey] = this.fromValue;
		super.start();
		return this;
	}
	updateTarget(target, timer) {
		var t = timer.t;
		t = this.easeFn(t);
		target[this.propertyKey] = Linear$3(this.fromValue, this.toValue, t);
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/easedata/EaseData.js
var IsPlainObject$14 = __webpack_exports__Utils.Objects.IsPlainObject;
var EaseData = class extends ComponentBase {
	constructor(parent, config) {
		super(parent, config);
		this.parent.setDataEnabled();
		this.easeTasks = {};
	}
	complete(key) {
		this.emit(`complete-${key}`, this.parent, this);
		this.emit("complete", key, this.parent, this);
	}
	getEaseTask(key) {
		var easeTask = this.easeTasks[key];
		if (easeTask === void 0) {
			easeTask = new EaseValueTask(this.parent);
			this.easeTasks[key] = easeTask;
			easeTask.setTarget(this.parent.data.values).on("complete", function() {
				this.complete(key);
			}, this);
		}
		return easeTask;
	}
	easeTo(key, value, duration, ease) {
		if (IsPlainObject$14(key)) {
			var config = key;
			key = config.key;
			value = config.value;
			duration = config.duration;
			ease = config.ease;
			var speed = config.speed;
			if (duration === void 0 && speed !== void 0) duration = Math.abs(value - this.parent.data.values[key]) / speed * 1e3;
		}
		if (duration === void 0) duration = 1e3;
		if (ease === void 0) ease = "Linear";
		this.getEaseTask(key).restart({
			key,
			to: value,
			duration,
			ease
		});
		return this;
	}
	easeFrom(key, value, duration, ease) {
		if (IsPlainObject$14(key)) {
			var config = key;
			key = config.key;
			value = config.value;
			duration = config.duration;
			ease = config.ease;
			var speed = config.speed;
			if (duration === void 0 && speed !== void 0) duration = Math.abs(value - this.parent.data.values[key]) / speed * 1e3;
		}
		if (duration === void 0) duration = 1e3;
		if (ease === void 0) ease = "Linear";
		this.getEaseTask(key).restart({
			key,
			from: value,
			duration,
			ease
		});
		return this;
	}
	stopEase(key, toEnd) {
		if (toEnd === void 0) toEnd = true;
		var easeTask = this.easeTasks[key];
		if (easeTask) easeTask.stop(toEnd);
		return this;
	}
	stopAll(toEnd) {
		if (toEnd === void 0) toEnd = true;
		for (var key in this.easeTasks) this.stopEase(key, toEnd);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/EaseDataMethods.js
var OnInitEaseData = function(gameObject, easeData) {
	easeData.on("complete", function(key) {
		gameObject.emit(`easedata.${key}.complete`, gameObject);
		gameObject.emit("easedata.complete", key, gameObject);
	});
};
var EaseDataMethods_default = {
	easeDataTo(key, value, duration, ease) {
		if (!this._easeData) {
			this._easeData = new EaseData(this);
			OnInitEaseData(this, this._easeData);
		}
		this._easeData.easeTo(key, value, duration, ease);
		return this;
	},
	easeDataToPromise(key, value, duration, ease) {
		this.easeDataTo(key, value, duration, ease);
		return WaitEvent(this._easeData, `complete-${key}`);
	},
	stopEaseData(key, toEnd) {
		if (!this._easeData) return this;
		this._easeData.stopEase(key, toEnd);
		return this;
	},
	stopAllEaseData(toEnd) {
		if (!this._easeData) return this;
		this._easeData.stopAll(toEnd);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/DelayCallMethods.js
var RemoveItem$5 = __webpack_exports__Utils.Array.Remove;
var OnInitDelayCallTimers = function(gameObject) {
	gameObject._delayCallTimers = [];
	gameObject.once("destroy", function() {
		var timers = gameObject._delayCallTimers;
		for (var i = 0, cnt = timers.length; i < cnt; i++) timers[i].remove();
		gameObject._delayCallTimers = void 0;
	});
};
var DelayCallMethods_default$1 = { delayCall(delay, callback, scope) {
	if (this._delayCallTimers === void 0) OnInitDelayCallTimers(this);
	var timer;
	var self = this;
	var OnTimeOut = function() {
		RemoveItem$5(self._delayCallTimers, timer);
		if (scope) callback.call(scope);
		else callback();
	};
	timer = this.scene.time.delayedCall(delay, OnTimeOut);
	this._delayCallTimers.push(timer);
	return this;
} };
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/Hide.js
var Show = function(gameObject) {
	_hide(gameObject, false);
};
var Hide = function(gameObject) {
	_hide(gameObject, true);
};
var IsShown = function(gameObject) {
	if (!gameObject) return false;
	return !GetSizerConfig(gameObject).hidden;
};
var _hide = function(gameObject, hidden) {
	if (!gameObject) return;
	var config = GetSizerConfig(gameObject);
	config.hidden = hidden;
	var parent = GetParent$1(gameObject);
	if (parent) parent.setChildVisible(gameObject, !hidden);
	else gameObject.setVisible(!hidden);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/HideMethods.js
var HideMethods_default = {
	show(gameObject) {
		if (gameObject === void 0) gameObject = this;
		Show(gameObject, false);
		return this;
	},
	hide(gameObject) {
		if (gameObject === void 0) gameObject = this;
		Hide(gameObject, true);
		return this;
	},
	isShow(gameObject) {
		if (gameObject === void 0) gameObject = this;
		return IsShown(gameObject);
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/eventemitter/EventEmitter.js
var import_eventemitter3 = /* @__PURE__ */ __toESM((/* @__PURE__ */ __commonJSMin(((exports, module) => {
	var has = Object.prototype.hasOwnProperty;
	var prefix = "~";
	/**
	* Constructor to create a storage for our `EE` objects.
	* An `Events` instance is a plain object whose properties are event names.
	*
	* @constructor
	* @private
	*/
	function Events() {}
	if (Object.create) {
		Events.prototype = Object.create(null);
		if (!new Events().__proto__) prefix = false;
	}
	/**
	* Representation of a single event listener.
	*
	* @param {Function} fn The listener function.
	* @param {*} context The context to invoke the listener with.
	* @param {Boolean} [once=false] Specify if the listener is a one-time listener.
	* @constructor
	* @private
	*/
	function EE(fn, context, once) {
		this.fn = fn;
		this.context = context;
		this.once = once || false;
	}
	/**
	* Add a listener for a given event.
	*
	* @param {EventEmitter} emitter Reference to the `EventEmitter` instance.
	* @param {(String|Symbol)} event The event name.
	* @param {Function} fn The listener function.
	* @param {*} context The context to invoke the listener with.
	* @param {Boolean} once Specify if the listener is a one-time listener.
	* @returns {EventEmitter}
	* @private
	*/
	function addListener(emitter, event, fn, context, once) {
		if (typeof fn !== "function") throw new TypeError("The listener must be a function");
		var listener = new EE(fn, context || emitter, once), evt = prefix ? prefix + event : event;
		if (!emitter._events[evt]) emitter._events[evt] = listener, emitter._eventsCount++;
		else if (!emitter._events[evt].fn) emitter._events[evt].push(listener);
		else emitter._events[evt] = [emitter._events[evt], listener];
		return emitter;
	}
	/**
	* Clear event by name.
	*
	* @param {EventEmitter} emitter Reference to the `EventEmitter` instance.
	* @param {(String|Symbol)} evt The Event name.
	* @private
	*/
	function clearEvent(emitter, evt) {
		if (--emitter._eventsCount === 0) emitter._events = new Events();
		else delete emitter._events[evt];
	}
	/**
	* Minimal `EventEmitter` interface that is molded against the Node.js
	* `EventEmitter` interface.
	*
	* @constructor
	* @public
	*/
	function EventEmitter() {
		this._events = new Events();
		this._eventsCount = 0;
	}
	/**
	* Return an array listing the events for which the emitter has registered
	* listeners.
	*
	* @returns {Array}
	* @public
	*/
	EventEmitter.prototype.eventNames = function eventNames() {
		var names = [], events, name;
		if (this._eventsCount === 0) return names;
		for (name in events = this._events) if (has.call(events, name)) names.push(prefix ? name.slice(1) : name);
		if (Object.getOwnPropertySymbols) return names.concat(Object.getOwnPropertySymbols(events));
		return names;
	};
	/**
	* Return the listeners registered for a given event.
	*
	* @param {(String|Symbol)} event The event name.
	* @returns {Array} The registered listeners.
	* @public
	*/
	EventEmitter.prototype.listeners = function listeners(event) {
		var evt = prefix ? prefix + event : event, handlers = this._events[evt];
		if (!handlers) return [];
		if (handlers.fn) return [handlers.fn];
		for (var i = 0, l = handlers.length, ee = new Array(l); i < l; i++) ee[i] = handlers[i].fn;
		return ee;
	};
	/**
	* Return the number of listeners listening to a given event.
	*
	* @param {(String|Symbol)} event The event name.
	* @returns {Number} The number of listeners.
	* @public
	*/
	EventEmitter.prototype.listenerCount = function listenerCount(event) {
		var evt = prefix ? prefix + event : event, listeners = this._events[evt];
		if (!listeners) return 0;
		if (listeners.fn) return 1;
		return listeners.length;
	};
	/**
	* Calls each of the listeners registered for a given event.
	*
	* @param {(String|Symbol)} event The event name.
	* @returns {Boolean} `true` if the event had listeners, else `false`.
	* @public
	*/
	EventEmitter.prototype.emit = function emit(event, a1, a2, a3, a4, a5) {
		var evt = prefix ? prefix + event : event;
		if (!this._events[evt]) return false;
		var listeners = this._events[evt], len = arguments.length, args, i;
		if (listeners.fn) {
			if (listeners.once) this.removeListener(event, listeners.fn, void 0, true);
			switch (len) {
				case 1: return listeners.fn.call(listeners.context), true;
				case 2: return listeners.fn.call(listeners.context, a1), true;
				case 3: return listeners.fn.call(listeners.context, a1, a2), true;
				case 4: return listeners.fn.call(listeners.context, a1, a2, a3), true;
				case 5: return listeners.fn.call(listeners.context, a1, a2, a3, a4), true;
				case 6: return listeners.fn.call(listeners.context, a1, a2, a3, a4, a5), true;
			}
			for (i = 1, args = new Array(len - 1); i < len; i++) args[i - 1] = arguments[i];
			listeners.fn.apply(listeners.context, args);
		} else {
			var length = listeners.length, j;
			for (i = 0; i < length; i++) {
				if (listeners[i].once) this.removeListener(event, listeners[i].fn, void 0, true);
				switch (len) {
					case 1:
						listeners[i].fn.call(listeners[i].context);
						break;
					case 2:
						listeners[i].fn.call(listeners[i].context, a1);
						break;
					case 3:
						listeners[i].fn.call(listeners[i].context, a1, a2);
						break;
					case 4:
						listeners[i].fn.call(listeners[i].context, a1, a2, a3);
						break;
					default:
						if (!args) for (j = 1, args = new Array(len - 1); j < len; j++) args[j - 1] = arguments[j];
						listeners[i].fn.apply(listeners[i].context, args);
				}
			}
		}
		return true;
	};
	/**
	* Add a listener for a given event.
	*
	* @param {(String|Symbol)} event The event name.
	* @param {Function} fn The listener function.
	* @param {*} [context=this] The context to invoke the listener with.
	* @returns {EventEmitter} `this`.
	* @public
	*/
	EventEmitter.prototype.on = function on(event, fn, context) {
		return addListener(this, event, fn, context, false);
	};
	/**
	* Add a one-time listener for a given event.
	*
	* @param {(String|Symbol)} event The event name.
	* @param {Function} fn The listener function.
	* @param {*} [context=this] The context to invoke the listener with.
	* @returns {EventEmitter} `this`.
	* @public
	*/
	EventEmitter.prototype.once = function once(event, fn, context) {
		return addListener(this, event, fn, context, true);
	};
	/**
	* Remove the listeners of a given event.
	*
	* @param {(String|Symbol)} event The event name.
	* @param {Function} fn Only remove the listeners that match this function.
	* @param {*} context Only remove the listeners that have this context.
	* @param {Boolean} once Only remove one-time listeners.
	* @returns {EventEmitter} `this`.
	* @public
	*/
	EventEmitter.prototype.removeListener = function removeListener(event, fn, context, once) {
		var evt = prefix ? prefix + event : event;
		if (!this._events[evt]) return this;
		if (!fn) {
			clearEvent(this, evt);
			return this;
		}
		var listeners = this._events[evt];
		if (listeners.fn) {
			if (listeners.fn === fn && (!once || listeners.once) && (!context || listeners.context === context)) clearEvent(this, evt);
		} else {
			for (var i = 0, events = [], length = listeners.length; i < length; i++) if (listeners[i].fn !== fn || once && !listeners[i].once || context && listeners[i].context !== context) events.push(listeners[i]);
			if (events.length) this._events[evt] = events.length === 1 ? events[0] : events;
			else clearEvent(this, evt);
		}
		return this;
	};
	/**
	* Remove all listeners, or those of the specified event.
	*
	* @param {(String|Symbol)} [event] The event name.
	* @returns {EventEmitter} `this`.
	* @public
	*/
	EventEmitter.prototype.removeAllListeners = function removeAllListeners(event) {
		var evt;
		if (event) {
			evt = prefix ? prefix + event : event;
			if (this._events[evt]) clearEvent(this, evt);
		} else {
			this._events = new Events();
			this._eventsCount = 0;
		}
		return this;
	};
	EventEmitter.prototype.off = EventEmitter.prototype.removeListener;
	EventEmitter.prototype.addListener = EventEmitter.prototype.on;
	EventEmitter.prefixed = prefix;
	EventEmitter.EventEmitter = EventEmitter;
	if ("undefined" !== typeof module) module.exports = EventEmitter;
})))());
var EventEmitter = class extends import_eventemitter3.default {
	shutdown() {
		this.removeAllListeners();
	}
	destroy() {
		this.removeAllListeners();
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/eventemitter/StandAloneEventEmitterMethods.js
var StandAloneEventEmitterMethods_default = {
	setEventEmitter(eventEmitter, EventEmitterClass) {
		if (EventEmitterClass === void 0) EventEmitterClass = EventEmitter;
		this._privateEE = eventEmitter === true || eventEmitter === void 0;
		this._eventEmitter = this._privateEE ? new EventEmitterClass() : eventEmitter;
		return this;
	},
	destroyEventEmitter() {
		if (this._eventEmitter && this._privateEE) this._eventEmitter.shutdown();
		return this;
	},
	getEventEmitter() {
		return this._eventEmitter;
	},
	on: function() {
		if (this._eventEmitter) this._eventEmitter.on.apply(this._eventEmitter, arguments);
		return this;
	},
	once: function() {
		if (this._eventEmitter) this._eventEmitter.once.apply(this._eventEmitter, arguments);
		return this;
	},
	off: function() {
		if (this._eventEmitter) this._eventEmitter.off.apply(this._eventEmitter, arguments);
		return this;
	},
	emit: function(event) {
		if (this._eventEmitter && event) this._eventEmitter.emit.apply(this._eventEmitter, arguments);
		return this;
	},
	addListener: function() {
		if (this._eventEmitter) this._eventEmitter.addListener.apply(this._eventEmitter, arguments);
		return this;
	},
	removeListener: function() {
		if (this._eventEmitter) this._eventEmitter.removeListener.apply(this._eventEmitter, arguments);
		return this;
	},
	removeAllListeners: function() {
		if (this._eventEmitter) this._eventEmitter.removeAllListeners.apply(this._eventEmitter, arguments);
		return this;
	},
	listenerCount: function() {
		if (this._eventEmitter) return this._eventEmitter.listenerCount.apply(this._eventEmitter, arguments);
		return 0;
	},
	listeners: function() {
		if (this._eventEmitter) return this._eventEmitter.listeners.apply(this._eventEmitter, arguments);
		return [];
	},
	eventNames: function() {
		if (this._eventEmitter) return this._eventEmitter.eventNames.apply(this._eventEmitter, arguments);
		return [];
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/object/GetValue.js
var GetValue$72 = function(source, key, defaultValue, altSource) {
	var isValidSource = source && (typeof source === "object" || typeof source === "function");
	var isValidAltSource = altSource && (typeof altSource === "object" || typeof altSource === "function");
	if (!isValidSource && !isValidAltSource) return defaultValue;
	var keyPath = String(key);
	if (isValidSource && keyPath in source) return source[keyPath];
	if (isValidAltSource && keyPath in altSource) return altSource[keyPath];
	if (keyPath.indexOf(".") === -1) return defaultValue;
	var keys = keyPath.split(".");
	if (isValidSource) {
		var sourceResult = WalkPath(source, keys, defaultValue);
		if (sourceResult.found) return sourceResult.value;
	}
	if (isValidAltSource) {
		var altSourceResult = WalkPath(altSource, keys, defaultValue);
		if (altSourceResult.found) return altSourceResult.value;
	}
	return defaultValue;
};
var WalkPath = function(source, keys, defaultValue) {
	var parent = source;
	var value = defaultValue;
	var found;
	for (var index = 0, cnt = keys.length; index < cnt; index++) {
		var partKey = keys[index];
		if (parent && (typeof parent === "object" || typeof parent === "function")) found = partKey in parent;
		else found = false;
		if (!found) {
			WalkPathResult.found = false;
			return WalkPathResult;
		}
		value = parent[partKey];
		parent = value;
	}
	WalkPathResult.found = true;
	WalkPathResult.value = value;
	return WalkPathResult;
};
var WalkPathResult = {};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/logic/fsm/FSMBase.js
var StateProperties$1 = [
	"next",
	"exit",
	"enter"
];
var FSM$1 = class {
	constructor(config) {
		var states = GetValue$72(config, "states", void 0);
		if (states) this.addStates(states);
		var extend = GetValue$72(config, "extend", void 0);
		if (extend) {
			for (var name in extend) if (!this.hasOwnProperty(name) || this[name] === void 0) this[name] = extend[name];
		}
		var eventEmitter = GetValue$72(config, "eventEmitter", void 0);
		var EventEmitterClass = GetValue$72(config, "EventEmitterClass", void 0);
		this.setEventEmitter(eventEmitter, EventEmitterClass);
		this._stateLock = false;
		this.resetFromJSON(config);
	}
	shutdown() {
		this.destroyEventEmitter();
	}
	destroy() {
		this.shutdown();
	}
	resetFromJSON(o) {
		this.setEnable(GetValue$72(o, "enable", true));
		this.start(GetValue$72(o, "start", void 0));
		var init = GetValue$72(o, "init", void 0);
		if (init) init.call(this);
		return this;
	}
	toJSON() {
		return {
			curState: this.state,
			prevState: this.prevState,
			enable: this.enable,
			start: this._start
		};
	}
	setEnable(e) {
		if (e === void 0) e = true;
		this.enable = e;
		return this;
	}
	toggleEnable() {
		this.setEnable(!this.enable);
		return this;
	}
	set state(newState) {
		if (!this.enable || this._stateLock) return;
		if (this._state === newState) return;
		this._prevState = this._state;
		this._state = newState;
		this._stateLock = true;
		this.emit("statechange", this);
		if (this._prevState != null) {
			var exitEventName = "exit_" + this._prevState;
			var exitCallback = this[exitEventName];
			if (exitCallback) exitCallback.call(this);
			this.emit(exitEventName, this);
		}
		this._stateLock = false;
		if (this._state != null) {
			var enterEventName = "enter_" + this._state;
			var enterCallback = this[enterEventName];
			if (enterCallback) enterCallback.call(this);
			this.emit(enterEventName, this);
		}
	}
	get state() {
		return this._state;
	}
	get prevState() {
		return this._prevState;
	}
	start(state) {
		this._start = state;
		this._prevState = void 0;
		this._state = state;
		return this;
	}
	goto(nextState) {
		if (nextState != null) this.state = nextState;
		return this;
	}
	next() {
		var nextState;
		var getNextState = this["next_" + this.state];
		if (getNextState) {
			if (typeof getNextState === "string") nextState = getNextState;
			else nextState = getNextState.call(this);
		}
		this.goto(nextState);
		return this;
	}
	get stateProperties() {
		return StateProperties$1;
	}
	addState(name, state) {
		if (typeof name !== "string") {
			state = name;
			name = state.name;
		}
		var stateProperties = this.stateProperties;
		for (var i = 0, cnt = stateProperties.length; i < cnt; i++) {
			var propertyName = stateProperties[i];
			var propertyValue = state[propertyName];
			if (propertyValue) this[`${propertyName}_${name}`] = propertyValue;
		}
		return this;
	}
	addStates(states) {
		if (Array.isArray(states)) for (var i = 0, cnt = states.length; i < cnt; i++) this.addState(states[i]);
		else for (var name in states) this.addState(name, states[name]);
		return this;
	}
	runMethod(methodName, a1, a2, a3, a4, a5) {
		var fn = this[methodName + "_" + this.state];
		if (!fn) return;
		var len = arguments.length;
		switch (len) {
			case 1: return fn.call(this);
			case 2: return fn.call(this, a1);
			case 3: return fn.call(this, a1, a2);
			case 4: return fn.call(this, a1, a2, a3);
			case 5: return fn.call(this, a1, a2, a3, a4);
			case 6: return fn.call(this, a1, a2, a3, a4, a5);
		}
		var args = new Array(len - 1);
		for (var i = 1; i < len; i++) args[i - 1] = arguments[i];
		return fn.apply(this, args);
	}
};
Object.assign(FSM$1.prototype, StandAloneEventEmitterMethods_default);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/eventemitter/HasListener.js
var HasListener = function(eventEmitter, eventName, fn, context, once) {
	if (once === void 0) once = false;
	var listeners = eventEmitter._events[eventName];
	if (!listeners) return false;
	for (var i = 0, cnt = listeners.length; i < cnt; i++) {
		var listener = listeners[i];
		if (listener.fn === fn && listener.context === context && listener.once === once) return true;
	}
	return false;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/logic/fsm/FSM.js
var StateProperties = [
	"next",
	"exit",
	"enter",
	"update",
	"preupdate",
	"postupdate"
];
var FSM = class extends FSM$1 {
	shutdown() {
		this.stopUpdate();
		this.stopPreUpdate();
		this.stopPostUpdate();
		this._scene = void 0;
		super.shutdown();
	}
	resetFromJSON(o) {
		super.resetFromJSON(o);
		this._scene = GetValue$72(o, "scene", void 0);
		return this;
	}
	get stateProperties() {
		return StateProperties;
	}
	update(time, delta) {
		this.runMethod("update", time, delta);
	}
	preupdate(time, delta) {
		this.runMethod("preupdate", time, delta);
	}
	postupdate(time, delta) {
		this.runMethod("postupdate", time, delta);
	}
	startUpdate(scene) {
		if (!scene) scene = this._scene;
		var eventEmitter = scene.sys.events;
		if (HasListener(eventEmitter, "update", this.update, this)) return this;
		this._scene = scene;
		eventEmitter.on("update", this.update, this);
		return this;
	}
	stopUpdate() {
		if (!this._scene) return this;
		this._scene.sys.events.off("update", this.update, this);
		return this;
	}
	startPreUpdate(scene) {
		if (!scene) scene = this._scene;
		var eventEmitter = scene.sys.events;
		if (HasListener(eventEmitter, "preupdate", this.preupdate, this)) return this;
		this._scene = scene;
		eventEmitter.on("preupdate", this.preupdate, this);
		return this;
	}
	stopPreUpdate() {
		if (!this._scene) return this;
		this._scene.sys.events.off("preupdate", this.preupdate, this);
		return this;
	}
	startPostUpdate(scene) {
		if (!scene) scene = this._scene;
		var eventEmitter = scene.sys.events;
		if (HasListener(eventEmitter, "postupdate", this.postupdate, this)) return this;
		this._scene = scene;
		eventEmitter.on("postupdate", this.postupdate, this);
		return this;
	}
	stopPostUpdate() {
		if (!this._scene) return this;
		this._scene.sys.events.off("postupdate", this.postupdate, this);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/fsm.js
var fsm_default = FSM;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/openclosetransition/State.js
var State$1 = class extends fsm_default {
	constructor(parent, config) {
		super(config);
		this.parent = parent;
		var initState = config.initState || "IDLE";
		this.start(initState);
	}
	init() {
		this.start("IDLE");
	}
	next_IDLE() {
		return "TRANS_OPNE";
	}
	next_TRANS_OPNE() {
		return "OPEN";
	}
	enter_TRANS_OPNE() {
		var transitionBehavior = this.parent;
		if (transitionBehavior.transitInTime > 0) {
			var delay = transitionBehavior.runTransitionInCallback();
			transitionBehavior.delayCall(delay, this.next, this);
		} else this.next();
	}
	exit_TRANS_OPNE() {
		this.parent.removeDelayCall();
	}
	next_OPEN() {
		return "TRANS_CLOSE";
	}
	enter_OPEN() {
		this.parent.onOpen();
	}
	exit_OPEN() {
		this.parent.removeDelayCall();
	}
	next_TRANS_CLOSE() {
		return "CLOSE";
	}
	enter_TRANS_CLOSE() {
		var transitionBehavior = this.parent;
		if (transitionBehavior.transitOutTime > 0) {
			var delay = transitionBehavior.runTransitionOutCallback();
			transitionBehavior.delayCall(delay, this.next, this);
		} else this.next();
	}
	exit_TRANS_CLOSE() {
		this.parent.removeDelayCall();
	}
	next_CLOSE() {
		return "TRANS_OPNE";
	}
	enter_CLOSE() {
		this.parent.onClose();
	}
	exit_CLOSE() {}
	canOpen() {
		return this.state === "IDLE" || this.state === "CLOSE";
	}
	canClose() {
		return this.state === "IDLE" || this.state === "OPEN";
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/time/PostStepDelayCall.js
var PostStepDelayCall = function(gameObject, delay, callback, scope, args) {
	var scene = GetSceneObject(gameObject);
	return scene.time.delayedCall(delay, function() {
		scene.game.events.once("poststep", function() {
			callback.call(scope, args);
		});
	});
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/openclosetransition/methods/DelayCallMethods.js
var DelayCallMethods_default = {
	delayCall(delay, callback, scope) {
		this.delayCallTimer = PostStepDelayCall(this, delay, callback, scope);
		return this;
	},
	removeDelayCall() {
		if (this.delayCallTimer) {
			this.delayCallTimer.remove(false);
			this.delayCallTimer = void 0;
		}
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/openclosetransition/methods/ConfigurationMethods.js
var ConfigurationMethods_default = {
	setTransitInTime(time) {
		this.transitInTime = time;
		return this;
	},
	setTransitOutTime(time) {
		this.transitOutTime = time;
		return this;
	},
	setTransitInCallback(callback) {
		if (!callback) callback = NOOP;
		this.transitInCallback = callback;
		return this;
	},
	setTransitOutCallback(callback) {
		if (!callback) callback = NOOP;
		this.transitOutCallback = callback;
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/openclosetransition/methods/OpenMethods.js
var OpenMethods_default = {
	runTransitionInCallback() {
		this.transitInCallback(this.parent, this.transitInTime);
		return this.transitInTime;
	},
	onOpen() {},
	requestOpen(openEventData, duration) {
		if (!this._state.canOpen()) return this;
		this.openEventData = arguments.length > 0 ? openEventData : this.parent;
		var transitionTimeSave = this.transitInTime;
		if (duration !== void 0) this.transitInTime = duration;
		this._state.goto("TRANS_OPNE");
		this.transitInTime = transitionTimeSave;
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/openclosetransition/methods/CloseMethods.js
var CloseMethods_default = {
	runTransitionOutCallback() {
		this.transitOutCallback(this.parent, this.transitOutTime);
		return this.transitOutTime;
	},
	onClose() {
		if (this.oneShotMode) this.parent.destroy();
	},
	requestClose(closeEventData, duration) {
		if (!this._state.canClose) return this;
		this.closeEventData = arguments.length > 0 ? closeEventData : this.parent;
		var transitionTimeSave = this.transitOutTime;
		if (duration !== void 0) this.transitOutTime = duration;
		this._state.goto("TRANS_CLOSE");
		this.transitOutTime = transitionTimeSave;
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/openclosetransition/methods/Methods.js
var methods$6 = {};
Object.assign(methods$6, DelayCallMethods_default, ConfigurationMethods_default, OpenMethods_default, CloseMethods_default);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/openclosetransition/OpenCloseTransition.js
var GetValue$71 = __webpack_exports__Utils.Objects.GetValue;
var OpenCloseTransition = class extends ComponentBase {
	constructor(gameObject, config) {
		super(gameObject, config);
		this.setTransitInTime(GetValue$71(config, "duration.in", 200));
		this.setTransitOutTime(GetValue$71(config, "duration.out", 200));
		this.setTransitInCallback(GetValue$71(config, "transitIn"));
		this.setTransitOutCallback(GetValue$71(config, "transitOut"));
		this.oneShotMode = GetValue$71(config, "destroy", false);
		this.delayCallTimer = void 0;
		this._state = new State$1(this, {
			eventEmitter: false,
			initState: GetValue$71(config, "initState", "IDLE")
		});
		this.openEventData = void 0;
		this.closeEventData = void 0;
	}
	get state() {
		return this._state.state;
	}
	shutdown(fromScene) {
		if (this.isShutdown) return;
		this.transitInCallback = void 0;
		this.transitOutCallback = void 0;
		this.openEventData = void 0;
		this.closeEventData = void 0;
		this.removeDelayCall();
		super.shutdown(fromScene);
	}
};
Object.assign(OpenCloseTransition.prototype, methods$6);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/system/GetLayer.js
var GetLayer = function(gameObject) {
	var layer = gameObject.displayList;
	if (!IsLayerGameObject(layer)) return null;
	return layer;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/system/GetRootGameObject.js
var GetRootGameObject = function(gameObject) {
	if (gameObject.parentContainer) return GetRootGameObject(gameObject.parentContainer);
	var layer = GetLayer(gameObject);
	if (layer) return GetRootGameObject(layer);
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/camera/GetFirstRenderCamera.js
var GetFirstRenderCamera = function(gameObject) {
	var cameraFilter = GetRootGameObject(gameObject).cameraFilter;
	var cameras = gameObject.scene.sys.cameras.cameras;
	var camera, isCameraIgnore;
	for (var i = 0, cnt = cameras.length; i < cnt; i++) {
		camera = cameras[i];
		isCameraIgnore = (cameraFilter & camera.id) > 0;
		if (!isCameraIgnore) return camera;
	}
	return null;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/fullwindow/FullWindow.js
var FullWindow = class extends ComponentBase {
	constructor(gameObject, config) {
		super(gameObject);
		this.targetCamera = void 0;
		this.boot();
	}
	boot() {
		this.scene.sys.events.on("prerender", this.resize, this);
	}
	destroy() {
		if (!this.scene) return;
		this.scene.sys.events.off("prerender", this.resize, this);
		super.destroy();
	}
	resize() {
		var scene = this.scene;
		var gameObject = this.parent;
		var camera = GetFirstRenderCamera(gameObject);
		if (!camera) return;
		gameObject.setScrollFactor(0).setOrigin(.5);
		var gameSize = scene.sys.scale.gameSize;
		var gameWidth = gameSize.width, gameHeight = gameSize.height, scale = 1 / camera.zoom;
		var x = gameWidth / 2, y = gameHeight / 2;
		var width = gameWidth * scale, height = gameHeight * scale;
		if (gameObject.x !== x || gameObject.y !== y) gameObject.setPosition(x, y);
		if (gameObject.width !== width || gameObject.height !== height) gameObject.setSize(width, height);
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/fullwindow/fullwindowrectangle/FullWindowRectangle.js
var Rectangle$2 = __webpack_exports__GameObjects.Rectangle;
var FullWindowRectangle$1 = class extends Rectangle$2 {
	constructor(scene, color, alpha) {
		super(scene, 0, 0, 2, 2, color, 1);
		this.fullWindow = new FullWindow(this);
		this.setAlpha(alpha);
	}
	get tint() {
		return this.fillColor;
	}
	set tint(value) {
		this.setFillStyle(value, this.fillAlpha);
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/fullwindowrectangle.js
var fullwindowrectangle_default = FullWindowRectangle$1;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/input/toucheventstop/TouchEventStop.js
var GetValue$70 = __webpack_exports__Utils.Objects.GetValue;
var TouchEventStop = class extends ComponentBase {
	constructor(gameObject, config) {
		super(gameObject, { eventEmitter: false });
		this.resetFromJSON(config);
		this.boot();
	}
	resetFromJSON(o) {
		this.setHitAreaMode(GetValue$70(o, "hitAreaMode", 0));
		this.setEnable(GetValue$70(o, "enable", true));
		this.setStopMode(GetValue$70(o, "stopAllLevels", true));
		return this;
	}
	boot() {
		this.parent.on("pointerdown", function(pointer, localX, localY, event) {
			if (this.stopAllLevels) event.stopPropagation();
		}, this).on("pointerup", function(pointer, localX, localY, event) {
			if (this.stopAllLevels) event.stopPropagation();
		}, this).on("pointermove", function(pointer, localX, localY, event) {
			if (this.stopAllLevels) event.stopPropagation();
		}, this).on("pointerover", function(pointer, localX, localY, event) {
			if (this.stopAllLevels) event.stopPropagation();
		}, this).on("pointerout", function(pointer, event) {
			if (this.stopAllLevels) event.stopPropagation();
		}, this);
	}
	setHitAreaMode(mode) {
		if (typeof mode === "string") mode = HitAreaMode[mode];
		var gameObject = this.parent;
		if (gameObject.input) gameObject.removeInteractive();
		if (mode === 0) gameObject.setInteractive();
		else gameObject.setInteractive({
			hitArea: {},
			hitAreaCallback: function() {
				return true;
			}
		});
		return this;
	}
	setEnable(e) {
		if (e === void 0) e = true;
		if (e) this.parent.setInteractive();
		else this.parent.disableInteractive();
		this.enable = e;
		return this;
	}
	setStopMode(allLevels) {
		if (allLevels === void 0) allLevels = true;
		this.stopAllLevels = allLevels;
		return this;
	}
	toggleEnable() {
		this.setEnable(!this.enable);
		return this;
	}
};
var HitAreaMode = {
	default: 0,
	fullWindow: 1
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/toucheventstop.js
var toucheventstop_default = TouchEventStop;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/shape/cover/Cover.js
var GetValue$69 = __webpack_exports__Utils.Objects.GetValue;
var Cover = class extends fullwindowrectangle_default {
	constructor(scene, config) {
		var fillColor = GetValue$69(config, "color", 0);
		var fillAlpha = GetValue$69(config, "alpha", .8);
		super(scene, fillColor, fillAlpha);
		this.touchEventStop = new toucheventstop_default(this, { hitAreaMode: 1 });
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/modal/CreateCover.js
var CreateCover = function(gameObject, config) {
	var scene = gameObject.scene;
	var cover = new Cover(scene, config);
	scene.add.existing(cover);
	if (gameObject.isRexContainerLite) {
		gameObject.pin(cover, {
			syncPosition: false,
			syncRotation: false,
			syncScale: false,
			syncAlpha: false,
			syncScrollFactor: false
		});
		gameObject.moveDepthBelow(cover);
	} else scene.children.moveBelow(cover, gameObject);
	return cover;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/modal/DefaultTransitCallbacks.js
var DefaultTransitCallbacks_default = {
	popUp(gameObject, duration) {
		if (gameObject._modalScaleSave !== void 0) {
			gameObject.scaleX = gameObject._modalScaleSave;
			gameObject.scaleY = gameObject._modalScaleSave;
		} else gameObject._modalScaleSave = gameObject.scaleX;
		popup_default(gameObject, duration);
	},
	scaleDown(gameObject, duration) {
		scale_down_destroy_default(gameObject, duration, void 0, void 0, false);
	},
	fadeIn(gameObject, duration) {
		if (gameObject._modalAlphaSave !== void 0) gameObject.alpha = gameObject._modalAlphaSave;
		else gameObject._modalAlphaSave = gameObject.alpha;
		fade_in_default(gameObject, duration);
	},
	fadeOut(gameObject, duration) {
		fade_out_destroy_default(gameObject, duration, false);
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/modal/DefaultCoverTransitCallbacks.js
var DefaultCoverTransitInCallback = function(cover, duration) {
	if (cover._modalAlphaSave !== void 0) cover.alpha = cover._modalAlphaSave;
	else cover._modalAlphaSave = cover.alpha;
	fade_in_default(cover, duration, cover.alpha);
};
var DefaultCoverTransitOutCallback = function(cover, duration) {
	fade_out_destroy_default(cover, duration, false);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/bounds/IsPointInBounds.js
var IsPointInBounds = function(gameObject, x, y, preTest, postTest) {
	if (!gameObject) return false;
	if (preTest && !preTest(gameObject, x, y)) return false;
	if (!GetBounds(gameObject, true).contains(x, y)) return false;
	if (postTest && !postTest(gameObject, x, y)) return false;
	return true;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/modal/Modal.js
var GetValue$68 = __webpack_exports__Utils.Objects.GetValue;
var Modal$1 = class extends OpenCloseTransition {
	constructor(gameObject, config) {
		if (config === void 0) config = {};
		if (config.transitIn == null) config.transitIn = TransitionMode.popUp;
		if (config.transitOut == null) config.transitOut = TransitionMode.scaleDown;
		config.destroy = GetValue$68(config, "destroy", true);
		super(gameObject, config);
		var coverConfig = GetValue$68(config, "cover");
		this.cover = coverConfig !== false ? CreateCover(gameObject, coverConfig) : void 0;
		if (this.cover) {
			this.setCoverTransitInCallback(GetValue$68(coverConfig, "transitIn", DefaultCoverTransitInCallback));
			this.setCoverTransitOutCallback(GetValue$68(coverConfig, "transitOut", DefaultCoverTransitOutCallback));
		}
		var touchOutsideClose = GetValue$68(config, "touchOutsideClose", false);
		var timeOutDuration = GetValue$68(config, "duration.hold", -1);
		var timeOutClose = GetValue$68(config, "timeOutClose", timeOutDuration >= 0);
		var anyTouchClose = GetValue$68(config, "anyTouchClose", false);
		if (GetValue$68(config, "manualClose", false)) {
			touchOutsideClose = false;
			anyTouchClose = false;
			timeOutClose = false;
		}
		if (anyTouchClose) touchOutsideClose = false;
		if (timeOutClose) this.setDisplayTime(timeOutDuration);
		else this.setDisplayTime(-1);
		if (anyTouchClose) this.once("open", this.anyTouchClose, this);
		else if (touchOutsideClose) this.once("open", this.touchOutsideClose, this);
		if (GetValue$68(config, "openOnStart", true)) this.delayCall(0, this.requestOpen, this);
	}
	shutdown(fromScene) {
		if (this.isShutdown) return;
		if (!this.cover) this.scene.input.off("pointerup", this.touchCloseCallback, this);
		if (this.cover && !fromScene) {
			this.cover.destroy();
			this.cover = void 0;
		}
		super.shutdown(fromScene);
	}
	touchOutsideClose() {
		if (this.cover) this.cover.on("pointerup", this.touchCloseCallback, this);
		else this.scene.input.on("pointerup", this.touchCloseCallback, this);
		this.clickOutsideTest = true;
		return this;
	}
	anyTouchClose() {
		if (this.cover) this.cover.once("pointerup", this.touchCloseCallback, this);
		else this.scene.input.once("pointerup", this.touchCloseCallback, this);
		return this;
	}
	touchCloseCallback(pointer) {
		if (this.clickOutsideTest && IsPointInBounds(this.parent, pointer.worldX, pointer.worldY)) return;
		this.requestClose();
	}
	runTransitionInCallback() {
		var duration = super.runTransitionInCallback();
		var cover = this.cover;
		if (cover && this.coverTransitInCallback) this.coverTransitInCallback(cover, duration);
		return duration;
	}
	runTransitionOutCallback() {
		var duration = super.runTransitionOutCallback();
		var cover = this.cover;
		if (cover && this.coverTransitOutCallback) this.coverTransitOutCallback(cover, duration);
		return duration;
	}
	onOpen() {
		var duration = this.displayTime;
		if (duration >= 0) this.delayCall(duration, this.requestClose, this);
		this.emit("open", this.parent, this);
		super.onOpen();
	}
	onClose() {
		this.emit("close", this.closeEventData);
		super.onClose();
	}
	setDisplayTime(time) {
		this.displayTime = time;
		return this;
	}
	setTransitInCallback(callback) {
		if (typeof callback === "string") callback = TransitionMode[callback];
		switch (callback) {
			case TransitionMode.popUp:
				callback = DefaultTransitCallbacks_default.popUp;
				break;
			case TransitionMode.fadeIn: callback = DefaultTransitCallbacks_default.fadeIn;
		}
		super.setTransitInCallback(callback);
		return this;
	}
	setTransitOutCallback(callback) {
		if (typeof callback === "string") callback = TransitionMode[callback];
		switch (callback) {
			case TransitionMode.scaleDown:
				callback = DefaultTransitCallbacks_default.scaleDown;
				break;
			case TransitionMode.fadeOut: callback = DefaultTransitCallbacks_default.fadeOut;
		}
		super.setTransitOutCallback(callback);
		return this;
	}
	setCoverTransitInCallback(callback) {
		this.coverTransitInCallback = callback;
		return this;
	}
	setCoverTransitOutCallback(callback) {
		this.coverTransitOutCallback = callback;
		return this;
	}
};
var TransitionMode = {
	popUp: 0,
	fadeIn: 1,
	scaleDown: 0,
	fadeOut: 1
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/modal/ModalPromise.js
var Modal = function(gameObject, config) {
	var modalBehavior = new Modal$1(gameObject, config);
	modalBehavior.on("open", function() {
		gameObject.emit("modal.open", modalBehavior);
	});
	modalBehavior.on("close", function(closeEventData) {
		gameObject.emit("modal.close", closeEventData, modalBehavior);
	});
	gameObject.on("modal.requestClose", modalBehavior.requestClose, modalBehavior);
	return modalBehavior;
};
var ModalClose = function(gameObject, closeEventData) {
	gameObject.emit("modal.requestClose", closeEventData);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/object/IsFunction.js
var IsFunction = function(obj) {
	return obj && typeof obj === "function";
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/ModalMethods.js
var ModalMethods_default = {
	modal(config, onClose) {
		if (IsFunction(config)) {
			onClose = config;
			config = void 0;
		}
		if (this._modalBehavior === void 0) {
			if (this.onCreateModalBehavior) this.onCreateModalBehavior(this, config);
			this._modalBehavior = Modal(this, config);
		}
		if (onClose) this._modalBehavior.once("close", onClose);
		this._modalBehavior.requestOpen();
		return this;
	},
	modalPromise(config) {
		var self = this;
		return new Promise(function(resolve, reject) {
			self.modal(config, resolve);
		});
	},
	modalClose(closeEventData) {
		ModalClose(this, closeEventData);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/gameobject/addevent/BindEventWithGameObject.js
var BindEventWithGameObject = function(gameObject, eventEmitter, eventName, callback, scope, once) {
	if (once === void 0) once = false;
	eventEmitter[once ? "once" : "on"](eventName, callback, scope);
	gameObject.once("destroy", function() {
		eventEmitter.off(eventName, callback, scope);
	});
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/BindEventMethods.js
var BindSceneEvent = function(eventName, gameObject, callback, scope, once) {
	if (IsFunction(gameObject)) {
		once = scope;
		scope = callback;
		callback = gameObject;
		gameObject = this;
	}
	var eventEmitter = this.scene.events;
	this.bindEvent(gameObject, eventEmitter, eventName, callback, scope, once);
	return this;
};
var BindEventMethods_default = {
	bindEvent(gameObject, eventEmitter, eventName, callback, scope, once) {
		if (typeof eventEmitter === "string") {
			once = scope;
			scope = callback;
			callback = eventName;
			eventName = eventEmitter;
			eventEmitter = gameObject;
			gameObject = this;
		}
		BindEventWithGameObject(gameObject, eventEmitter, eventName, callback, scope, once);
		return this;
	},
	bindScenePreupdateEvent(gameObject, callback, scope, once) {
		BindSceneEvent.call(this, "preupdate", gameObject, callback, scope, once);
		return this;
	},
	bindSceneUpdateEvent(gameObject, callback, scope, once) {
		BindSceneEvent.call(this, "update", gameObject, callback, scope, once);
		return this;
	},
	bindScenePostupdateEvent(gameObject, callback, scope, once) {
		BindSceneEvent.call(this, "postupdate", gameObject, callback, scope, once);
		return this;
	},
	bindSceneRenderEvent(gameObject, callback, scope, once) {
		BindSceneEvent.call(this, "render", gameObject, callback, scope, once);
		return this;
	},
	bindScenePauseEvent(gameObject, callback, scope, once) {
		BindSceneEvent.call(this, "pause", gameObject, callback, scope, once);
		return this;
	},
	bindSceneResumeEvent(gameObject, callback, scope, once) {
		BindSceneEvent.call(this, "resume", gameObject, callback, scope, once);
		return this;
	},
	bindSceneSleepEvent(gameObject, callback, scope, once) {
		BindSceneEvent.call(this, "sleep", gameObject, callback, scope, once);
		return this;
	},
	bindSceneWakeEvent(gameObject, callback, scope, once) {
		BindSceneEvent.call(this, "wake", gameObject, callback, scope, once);
		return this;
	},
	bindSceneShutdownEvent(gameObject, callback, scope, once) {
		BindSceneEvent.call(this, "shutdown", gameObject, callback, scope, once);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/input/GetPointerWorldXY.js
var GetPointerWorldXY = function(pointer, targetCamera, out) {
	var camera = pointer.camera;
	if (!camera) return null;
	if (out === void 0) out = {};
	else if (out === true) out = globalOut$1;
	if (camera === targetCamera) {
		out.x = pointer.worldX;
		out.y = pointer.worldY;
	} else camera.getWorldPoint(pointer.x, pointer.y, out);
	return out;
};
var globalOut$1 = {};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/input/PointerTest.js
var PointerTest = function(gameObject, pointer, mainTest, preTest, postTest) {
	var mainCamera = gameObject.scene.sys.cameras.main, worldXY;
	var useScreenXY = gameObject.scrollFactorX === 0 && gameObject.scrollFactorY === 0;
	if (pointer) {
		if (useScreenXY) return mainTest(gameObject, pointer.x, pointer.y, preTest, postTest);
		else {
			worldXY = GetPointerWorldXY(pointer, mainCamera, true);
			if (!worldXY) return false;
			return mainTest(gameObject, worldXY.x, worldXY.y, preTest, postTest);
		}
	} else {
		var inputManager = gameObject.scene.input.manager;
		var pointersTotal = inputManager.pointersTotal;
		var pointers = inputManager.pointers;
		for (var i = 0; i < pointersTotal; i++) {
			pointer = pointers[i];
			if (useScreenXY) {
				if (mainTest(gameObject, pointer.x, pointer.y, preTest, postTest)) return true;
			} else {
				worldXY = GetPointerWorldXY(pointer, mainCamera, true);
				if (!worldXY) continue;
				if (mainTest(gameObject, worldXY.x, worldXY.y, preTest, postTest)) return true;
			}
		}
		return false;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/input/IsPointerInBounds.js
var IsPointerInBounds = function(gameObject, pointer, preTest, postTest) {
	return PointerTest(gameObject, pointer, IsPointInBounds, preTest, postTest);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/IsInTouching.js
var IsInTouching = function(pointer, gameObject) {
	if (IsGameObject(pointer) || typeof pointer === "string") {
		gameObject = pointer;
		pointer = void 0;
	}
	if (gameObject === void 0) gameObject = this;
	else if (typeof gameObject === "string") gameObject = this.getElement(gameObject);
	return IsPointerInBounds(gameObject, pointer);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/object/IsArray.js
var IsArray = function(obj) {
	return Object.prototype.toString.call(obj) === "[object Array]";
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/ContainsPoint.js
var ContainsPoint$1 = function(gameObject, x, y, preTest, postTest) {
	return IsPointInBounds(gameObject, x, y, GetPreTestCallback(preTest), postTest);
};
var IsShownSizer = function(gameObject) {
	return !(gameObject.rexSizer && gameObject.rexSizer.hidden);
};
var GetPreTestCallback = function(preTest) {
	if (!preTest) return IsShownSizer;
	return function(gameObject, x, y) {
		if (!IsShownSizer(gameObject)) return false;
		preTest(gameObject, x, y);
		return true;
	};
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/PointToChild.js
var PointToChild = function(x, y, preTest, postTest, children) {
	if (!IsFunction(preTest)) {
		children = preTest;
		preTest = void 0;
		postTest = void 0;
	}
	if (children === void 0) {
		if (this.sizerChildren) children = this.sizerChildren;
		else if (this.isRexContainerLite) children = this.children;
		else children = this.list;
	}
	if (IsArray(children)) {
		var child;
		for (var i = 0, cnt = children.length; i < cnt; i++) {
			child = children[i];
			if (ContainsPoint$1(child, x, y, preTest, postTest)) return child;
		}
	} else {
		var child;
		for (var key in children) {
			child = children[key];
			if (ContainsPoint$1(child, x, y, preTest, postTest)) return child;
		}
	}
	return null;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/CopyState.js
var CopyState = function(gamObject, out) {
	if (out === void 0) out = {};
	else if (out === true) out = GlobState;
	out.x = gamObject.x;
	out.y = gamObject.y;
	out.scaleX = gamObject.scaleX;
	out.scaleY = gamObject.scaleY;
	out.width = gamObject.width;
	out.height = gamObject.height;
	out.displayWidth = gamObject.displayWidth;
	out.displayHeight = gamObject.displayHeight;
	return out;
};
var GlobState = {};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/utils/PreLayoutChild.js
var PreLayoutChild = function(child) {
	if (this.sizerEventsEnable) {
		CopyState(child, this.getChildPrevState(child));
		this.layoutedChildren.push(child);
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/utils/LayoutChild.js
var LayoutChild = function(child, x, y, width, height, align, offsetX, offsetY) {
	if (offsetX === void 0) offsetX = 0;
	if (offsetY === void 0) offsetY = 0;
	AlignIn(child, x, y, width, height, align);
	child.x += offsetX;
	child.y += offsetY;
	this.resetChildPositionState(child);
	if (this.sizerEventsEnable) child.emit("sizer.postlayout", child, this);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/LayoutBackgrounds.js
var ALIGN_CENTER$2 = __webpack_exports__Display.Align.CENTER;
var LayoutBackgrounds = function() {
	if (this.backgroundChildren === void 0) return;
	var backgrounds = this.backgroundChildren;
	var startX = this.left, startY = this.top;
	var parentWidth = this.width * this.scaleX, parentHeight = this.height * this.scaleY;
	var child, childConfig, padding, x, y, width, height;
	for (var i = 0, cnt = backgrounds.length; i < cnt; i++) {
		child = backgrounds[i];
		childConfig = child.rexSizer;
		if (childConfig.hidden) continue;
		padding = childConfig.padding;
		PreLayoutChild.call(this, child);
		x = startX + padding.left * this.scaleX;
		y = startY + padding.top * this.scaleY;
		width = parentWidth - (padding.left + padding.right) * this.scaleX;
		height = parentHeight - (padding.top + padding.bottom) * this.scaleY;
		ResizeGameObject(child, width, height);
		LayoutChild.call(this, child, x, y, width, height, ALIGN_CENTER$2, 0, 0);
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/SetDraggable.js
var IsPlainObject$13 = __webpack_exports__Utils.Objects.IsPlainObject;
var SetDraggable = function(sensor, draggable, dragTarget) {
	if (IsPlainObject$13(sensor)) {
		var config = sensor;
		sensor = config.sensor;
		dragTarget = config.target;
		draggable = config.draggable;
	} else if (typeof draggable !== "boolean") {
		dragTarget = draggable;
		draggable = void 0;
	}
	var sensorType = typeof sensor;
	if (sensorType === "string") {
		var sensorName = sensor;
		sensor = this.getElement(sensorName);
		if (!sensor) {
			console.error(`Can get element '${sensorName}'`);
			return this;
		}
	} else if (sensor === void 0 || sensorType != "object") {
		draggable = sensor;
		sensor = this;
	}
	if (draggable === void 0) draggable = true;
	if (sensor.input && sensor.input._rexUIDragSizer) sensor.input.draggable = draggable;
	else if (draggable) {
		sensor.setInteractive();
		sensor.scene.input.setDraggable(sensor);
		sensor.on("drag", function(pointer, dragX, dragY) {
			var currentDragTarget = dragTarget === void 0 ? this.getTopmostSizer() : dragTarget;
			currentDragTarget.x += dragX - sensor.x;
			currentDragTarget.y += dragY - sensor.y;
			currentDragTarget.emit("sizer.drag", pointer, dragX, dragY);
		}, this).on("dragstart", function(pointer, dragX, dragY) {
			(dragTarget === void 0 ? this.getTopmostSizer() : dragTarget).emit("sizer.dragstart", pointer, dragX, dragY);
		}, this).on("dragend", function(pointer, dragX, dragY, dropped) {
			(dragTarget === void 0 ? this.getTopmostSizer() : dragTarget).emit("sizer.dragend", pointer, dragX, dragY, dropped);
		}, this).on("drop", function(pointer, dropZone) {
			(dragTarget === void 0 ? this.getTopmostSizer() : dragTarget).emit("sizer.drop", pointer, dropZone);
		});
		sensor.input._rexUIDragSizer = true;
	}
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/input/button/Button.js
var GetValue$67 = __webpack_exports__Utils.Objects.GetValue;
var Button = class extends ComponentBase {
	constructor(gameObject, config) {
		super(gameObject, config);
		this._enable = void 0;
		gameObject.setInteractive(GetValue$67(config, "inputConfig", void 0));
		this.resetFromJSON(config);
		this.boot();
	}
	resetFromJSON(o) {
		this.pointer = void 0;
		this.lastClickTime = void 0;
		this.isDown = false;
		this.isOver = false;
		this.setEnable(GetValue$67(o, "enable", true));
		this.setMode(GetValue$67(o, "mode", 1));
		this.setClickInterval(GetValue$67(o, "clickInterval", 100));
		this.setDragThreshold(GetValue$67(o, "threshold", void 0));
		return this;
	}
	boot() {
		var gameObject = this.parent;
		gameObject.on("pointerdown", this.onPress, this);
		gameObject.on("pointerup", this.onRelease, this);
		gameObject.on("pointerout", this.onPointOut, this);
		gameObject.on("pointermove", this.onMove, this);
		gameObject.on("pointerover", this.onOver, this);
		gameObject.on("pointerout", this.onOut, this);
	}
	shutdown(fromScene) {
		if (this.isShutdown) return;
		this.pointer = null;
		super.shutdown(fromScene);
	}
	get enable() {
		return this._enable;
	}
	set enable(e) {
		if (this._enable === e) return;
		if (!e) this.cancel();
		this._enable = e;
		var eventName = e ? "enable" : "disable";
		this.emit(eventName, this, this.parent);
	}
	setEnable(e) {
		if (e === void 0) e = true;
		this.enable = e;
		return this;
	}
	toggleEnable() {
		this.setEnable(!this.enable);
		return this;
	}
	setMode(m) {
		if (typeof m === "string") m = CLICKMODE$1[m];
		this.mode = m;
		return this;
	}
	setClickInterval(interval) {
		this.clickInterval = interval;
		return this;
	}
	setDragThreshold(distance) {
		this.dragThreshold = distance;
		return this;
	}
	onPress(pointer, localX, localY, event) {
		if (this.pointer !== void 0) return;
		this.pointer = pointer;
		this.isDown = true;
		this.emit("down", this, this.parent, pointer, event);
		if (this.mode === 0) this.click(pointer.downTime, pointer, event);
	}
	onRelease(pointer, localX, localY, event) {
		if (this.pointer !== pointer) return;
		this.isDown = false;
		this.emit("up", this, this.parent, pointer, event);
		if (this.mode === 1) this.click(pointer.upTime, pointer, event);
		this.pointer = void 0;
	}
	onPointOut(pointer, event) {
		if (this.pointer !== pointer) return;
		this.cancel();
	}
	onMove(pointer, localX, localY, event) {
		if (this.pointer !== pointer) return;
		if (this.dragThreshold === void 0) return;
		if (this.mode === 1) {
			if (pointer.getDistance() >= this.dragThreshold) this.cancel();
		}
	}
	onOver(pointer, localX, localY, event) {
		if (!this.enable) return this;
		this.isOver = true;
		this.emit("over", this, this.parent, pointer, event);
		return this;
	}
	onOut(pointer, event) {
		if (!this.enable) return this;
		this.isOver = false;
		this.emit("out", this, this.parent, pointer, event);
		return this;
	}
	click(nowTime, pointer, event) {
		if (!this.enable) return this;
		if (nowTime === void 0) {
			this.emit("click", this, this.parent, pointer, event);
			return this;
		}
		this.pointer = void 0;
		var lastClickTime = this.lastClickTime;
		if (lastClickTime !== void 0 && nowTime - lastClickTime <= this.clickInterval) return this;
		this.lastClickTime = nowTime;
		this.emit("click", this, this.parent, pointer, event);
		return this;
	}
	cancel() {
		this.pointer = void 0;
		return this;
	}
};
var CLICKMODE$1 = {
	press: 0,
	pointerdown: 0,
	release: 1,
	pointerup: 1
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/click/Click.js
var Click_default = Button;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/ClickMethods.js
var GetClickController = function(gameObject, config) {
	if (gameObject._click === void 0) gameObject._click = new Click_default(gameObject, config);
	return gameObject._click;
};
var OnClick = function(gameObject, callback, scope, config) {
	GetClickController(gameObject, config).on("click", callback, scope);
};
var ClickMethods_default = {
	getClickController(gameObject, config) {
		if (!gameObject) gameObject = this;
		return GetClickController(gameObject, config);
	},
	onClick(gameObject, callback, scope, config) {
		if (typeof gameObject === "function") {
			config = scope;
			scope = callback;
			callback = gameObject;
			gameObject = this;
		}
		OnClick(gameObject, callback, scope, config);
		return this;
	},
	offClick(gameObject, callback, scope) {
		if (typeof gameObject === "function") {
			scope = callback;
			callback = gameObject;
			gameObject = this;
		}
		if (gameObject._click === void 0) return this;
		gameObject._click.off("click", callback, scope);
		return this;
	},
	enableClick(gameObject, enabled) {
		if (typeof gameObject === "boolean") {
			enabled = gameObject;
			gameObject = void 0;
		}
		if (gameObject === void 0) gameObject = this;
		if (gameObject._click === void 0) return this;
		gameObject._click.setEnable(enabled);
		return this;
	},
	disableClick(gameObject) {
		if (gameObject === void 0) gameObject = this;
		if (gameObject._click === void 0) return this;
		gameObject._click.setEnable(false);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/input/IsPointerInHitArea.js
var IsPointerInHitArea = function(gameObject, pointer, preTest, postTest, returnFirstPointer) {
	if (pointer) {
		if (preTest && !preTest(gameObject, pointer)) return false;
		if (!HitTest(gameObject, pointer)) return false;
		if (postTest && !postTest(gameObject, pointer)) return false;
		return true;
	} else {
		if (returnFirstPointer === void 0) returnFirstPointer = false;
		var inputManager = gameObject.scene.input.manager;
		var pointersTotal = inputManager.pointersTotal;
		var pointers = inputManager.pointers, pointer;
		for (var i = 0; i < pointersTotal; i++) {
			pointer = pointers[i];
			if (preTest && !preTest(gameObject, pointer)) continue;
			if (!HitTest(gameObject, pointer)) continue;
			if (postTest && !postTest(gameObject, pointer)) continue;
			if (returnFirstPointer) return pointer;
			return true;
		}
		return false;
	}
};
var HitTest = function(gameObject, pointer) {
	var scene = gameObject.scene;
	var cameras = scene.input.cameras.getCamerasBelowPointer(pointer);
	var inputManager = scene.input.manager;
	var gameObjects = [gameObject];
	for (var i = 0, len = cameras.length; i < len; i++) {
		inputManager.hitTest(pointer, gameObjects, cameras[i], HitTestResult);
		if (HitTestResult.length > 0) {
			HitTestResult.length = 0;
			return true;
		}
	}
	HitTestResult.length = 0;
	return false;
};
var HitTestResult = [];
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/input/clickoutside/ClickOutside.js
var GetValue$66 = __webpack_exports__Utils.Objects.GetValue;
var ClickOutside = class extends ComponentBase {
	constructor(gameObject, config) {
		super(gameObject, config);
		this._enable = void 0;
		var inputConfig = GetValue$66(config, "inputConfig", void 0);
		if (inputConfig) gameObject.setInteractive(inputConfig);
		this.resetFromJSON(config);
		this.boot();
	}
	resetFromJSON(o) {
		this.pointer = void 0;
		this.lastClickTime = void 0;
		this.setEnable(GetValue$66(o, "enable", true));
		this.setMode(GetValue$66(o, "mode", 1));
		this.setClickInterval(GetValue$66(o, "clickInterval", 100));
		this.setDragThreshold(GetValue$66(o, "threshold", void 0));
		return this;
	}
	boot() {
		var scene = this.parent.scene;
		scene.input.on("pointerdown", this.onPress, this);
		scene.input.on("pointerup", this.onRelease, this);
		scene.input.on("pointermove", this.onMove, this);
	}
	shutdown(fromScene) {
		if (this.isShutdown) return;
		var scene = this.parent.scene;
		scene.input.off("pointerdown", this.onPress, this);
		scene.input.off("pointerup", this.onRelease, this);
		scene.input.off("pointermove", this.onMove, this);
		this.pointer = null;
		super.shutdown(fromScene);
	}
	get enable() {
		return this._enable;
	}
	set enable(e) {
		if (this._enable === e) return;
		if (!e) this.cancel();
		this._enable = e;
		var eventName = e ? "enable" : "disable";
		this.emit(eventName, this, this.parent);
	}
	setEnable(e) {
		if (e === void 0) e = true;
		this.enable = e;
		return this;
	}
	toggleEnable() {
		this.setEnable(!this.enable);
		return this;
	}
	setMode(m) {
		if (typeof m === "string") m = CLICKMODE[m];
		this.mode = m;
		return this;
	}
	setClickInterval(interval) {
		this.clickInterval = interval;
		return this;
	}
	setDragThreshold(distance) {
		this.dragThreshold = distance;
		return this;
	}
	isPointerInside(pointer) {
		var gameObject = this.parent;
		return (gameObject.input ? IsPointerInHitArea : IsPointerInBounds)(gameObject, pointer);
	}
	onPress(pointer) {
		if (!this.parent.willRender(pointer.camera)) return;
		if (this.pointer !== void 0) return;
		if (this.isPointerInside(pointer)) return;
		this.pointer = pointer;
		if (this.mode === 0) {
			if (!this.isPointerInside(pointer)) this.click(pointer.downTime, pointer);
		}
	}
	onRelease(pointer) {
		if (!this.parent.willRender(pointer.camera)) return;
		if (this.pointer !== pointer) return;
		if (this.mode === 1) {
			if (!this.isPointerInside(pointer)) this.click(pointer.upTime, pointer);
		}
		this.pointer = void 0;
	}
	onMove(pointer, localX, localY, event) {
		if (this.pointer !== pointer) return;
		if (this.dragThreshold === void 0) return;
		if (this.mode === 1) {
			if (pointer.getDistance() >= this.dragThreshold || this.isPointerInside(pointer)) this.cancel();
		}
	}
	click(nowTime, pointer) {
		if (!this.enable) return this;
		if (nowTime === void 0) {
			this.emit("clickoutside", this, this.parent, pointer);
			return this;
		}
		this.pointer = void 0;
		var lastClickTime = this.lastClickTime;
		if (lastClickTime !== void 0 && nowTime - lastClickTime <= this.clickInterval) return this;
		this.lastClickTime = nowTime;
		this.emit("clickoutside", this, this.parent, pointer);
		return this;
	}
	cancel() {
		this.pointer = void 0;
		return this;
	}
};
var CLICKMODE = {
	press: 0,
	pointerdown: 0,
	release: 1,
	pointerup: 1
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/clickoutside/ClickOutside.js
var ClickOutside_default = ClickOutside;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/ClickOutsideMethods.js
var GetClickOutsideController = function(gameObject, config) {
	if (gameObject._clickOutside === void 0) gameObject._clickOutside = new ClickOutside_default(gameObject, config);
	return gameObject._clickOutside;
};
var OnClickOutside = function(gameObject, callback, scope, config) {
	GetClickOutsideController(gameObject, config).on("clickoutside", callback, scope);
};
var ClickOutsideMethods_default = {
	getClickOutsideController(gameObject, config) {
		if (!gameObject) gameObject = this;
		return GetClickOutsideController(gameObject, config);
	},
	onClickOutside(gameObject, callback, scope, config) {
		if (typeof gameObject === "function") {
			config = scope;
			scope = callback;
			callback = gameObject;
			gameObject = this;
		}
		OnClickOutside(gameObject, callback, scope, config);
		return this;
	},
	offClickOutside(gameObject, callback, scope) {
		if (typeof gameObject === "function") {
			scope = callback;
			callback = gameObject;
			gameObject = this;
		}
		if (gameObject._clickOutside === void 0) return this;
		gameObject._clickOutside.off("clickoutside", callback, scope);
		return this;
	},
	enableClickOutside(gameObject, enabled) {
		if (typeof gameObject === "boolean") {
			enabled = gameObject;
			gameObject = void 0;
		}
		if (gameObject === void 0) gameObject = this;
		if (gameObject._clickOutside === void 0) return this;
		gameObject._clickOutside.setEnable(enabled);
		return this;
	},
	disableClickOutside(gameObject) {
		if (gameObject === void 0) gameObject = this;
		if (gameObject._clickOutside === void 0) return this;
		gameObject._clickOutside.setEnable(false);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/time/cooldown/Cooldown.js
var Cooldown = class extends FSM {
	constructor() {
		super({ eventEmitter: false });
		this.goto("IDLE");
	}
	setCooldownTime(time) {
		this.cooldownTime = time;
		this.cooldownMode = time !== void 0;
		return this;
	}
	request() {
		return this.runMethod("request");
	}
	update_IDLE() {
		this.compensationTime = 0;
	}
	request_IDLE() {
		this.next();
		return true;
	}
	next_IDLE() {
		if (this.cooldownMode) return "COOLDOWN";
	}
	enter_COOLDOWN() {
		this.remainderTime = this.cooldownTime + this.compensationTime;
	}
	update_COOLDOWN(time, delta) {
		this.remainderTime -= delta;
		if (this.remainderTime < 0) {
			this.compensationTime = this.cooldownTime > delta ? -this.remainderTime : 0;
			this.goto("IDLE");
		}
	}
	request_COOLDOWN() {
		return false;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/input/intouching/InTouching.js
var GetValue$65 = __webpack_exports__Utils.Objects.GetValue;
var InTouching = class extends ComponentBase {
	constructor(gameObject, config) {
		super(gameObject, config);
		this._enable = void 0;
		this.cooldown = new Cooldown();
		this.parent.setInteractive(GetValue$65(config, "inputConfig", void 0));
		this.resetFromJSON(config);
		this.boot();
	}
	resetFromJSON(o) {
		this.pointer = void 0;
		this.prevIsInTouch = false;
		this.isInTouching = false;
		this.setEnable(GetValue$65(o, "enable", true));
		this.setCooldown(GetValue$65(o, "cooldown", void 0));
		return this;
	}
	boot() {
		var gameObject = this.parent;
		gameObject.on("pointerdown", this.onPointIn, this);
		gameObject.on("pointerover", this.onPointIn, this);
		gameObject.on("pointerup", this.onPointOut, this);
		gameObject.on("pointerout", this.onPointOut, this);
		this.scene.sys.events.on("preupdate", this.preupdate, this);
	}
	shutdown(fromScene) {
		if (this.isShutdown) return;
		this.scene.sys.events.off("preupdate", this.preupdate, this);
		this.pointer = void 0;
		super.shutdown(fromScene);
	}
	get enable() {
		return this._enable;
	}
	set enable(e) {
		if (this._enable === e) return;
		if (!e) {
			this.prevIsInTouch = false;
			this.isInTouching = false;
			this.pointer = void 0;
		}
		this._enable = e;
		return this;
	}
	setEnable(e) {
		if (e === void 0) e = true;
		this.enable = e;
		return this;
	}
	get cooldownTime() {
		return this.cooldown.cooldownTime;
	}
	set cooldownTime(time) {
		this.cooldown.setCooldownTime(time);
	}
	setCooldown(time) {
		this.cooldownTime = time;
		return this;
	}
	toggleEnable() {
		this.setEnable(!this.enable);
		return this;
	}
	onPointIn(pointer, localX, localY) {
		if (!this.enable || !pointer.isDown || this.pointer !== void 0) return;
		this.pointer = pointer;
		this.isInTouching = true;
	}
	onPointOut(pointer) {
		if (!this.enable || this.pointer !== pointer) return;
		this.pointer = void 0;
		this.isInTouching = false;
	}
	preupdate(time, delta) {
		this.cooldown.update(time, delta);
		if (!this.prevIsInTouch && this.isInTouching) this.emit("touchstart", this, this.parent);
		if (this.isInTouching && this.cooldown.request()) this.emit("intouch", this, this.parent, this.pointer);
		if (this.prevIsInTouch && !this.isInTouching) this.emit("touchend", this, this.parent);
		this.prevIsInTouch = this.isInTouching;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/intouching/InTouching.js
var InTouching_default = InTouching;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/TouchingMethods.js
var TouchingMethods_default = {
	isPointerInBounds(target) {
		if (target === void 0) target = this;
		else if (typeof target === "string") target = this.getElement(target);
		if (!target) return false;
		return IsPointerInBounds(target);
	},
	onTouching(gameObject, callback, scope, config) {
		if (!gameObject) return this;
		if (typeof gameObject === "function") {
			config = scope;
			scope = callback;
			callback = gameObject;
			gameObject = this;
		}
		if (gameObject._inTouching === void 0) gameObject._inTouching = new InTouching_default(gameObject, config);
		gameObject._inTouching.on("intouch", callback, scope);
		return this;
	},
	offTouching(gameObject, callback, scope) {
		if (typeof gameObject === "function") {
			scope = callback;
			callback = gameObject;
			gameObject = this;
		}
		if (gameObject._inTouching === void 0) return this;
		gameObject._inTouching.off("intouch", callback, scope);
		return this;
	},
	onTouchingEnd(gameObject, callback, scope, config) {
		if (!gameObject) return this;
		if (typeof gameObject === "function") {
			config = scope;
			scope = callback;
			callback = gameObject;
			gameObject = this;
		}
		if (gameObject._inTouching === void 0) gameObject._inTouching = new InTouching_default(gameObject, config);
		gameObject._inTouching.on("touchend", callback, scope);
		return this;
	},
	offTouchingEnd(gameObject, callback, scope) {
		if (typeof gameObject === "function") {
			scope = callback;
			callback = gameObject;
			gameObject = this;
		}
		if (gameObject._inTouching === void 0) return this;
		gameObject._inTouching.off("touchend", callback, scope);
		return this;
	},
	enableTouching(gameObject, enabled) {
		if (typeof gameObject === "boolean") {
			enabled = gameObject;
			gameObject = void 0;
		}
		if (gameObject === void 0) gameObject = this;
		if (gameObject._inTouching === void 0) return this;
		gameObject._inTouching.setEnable(enabled);
		return this;
	},
	disableTouching(gameObject) {
		if (gameObject === void 0) gameObject = this;
		if (gameObject._inTouching === void 0) return this;
		gameObject._inTouching.setEnable(false);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/HoverMethods.js
var HoverMethods_default = {
	onOver(gameObject, callback, scope) {
		if (!gameObject) return this;
		if (typeof gameObject === "function") {
			scope = callback;
			callback = gameObject;
			gameObject = this;
		}
		gameObject.setInteractive().on("pointerover", callback, scope);
		return this;
	},
	onOut(gameObject, callback, scope) {
		if (!gameObject) return this;
		if (typeof gameObject === "function") {
			scope = callback;
			callback = gameObject;
			gameObject = this;
		}
		gameObject.setInteractive().on("pointerout", callback, scope);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/setchildreninteractive/ContainsPoint.js
var ContainsPoint = function(targetMode, gameObjects, x, y) {
	if (targetMode === "parent") {
		var parent;
		for (var i = 0, cnt = gameObjects.length; i < cnt; i++) {
			parent = gameObjects[i];
			if (!ContainsPoint$1(parent, x, y)) continue;
			if (parent.pointToChild) return parent.pointToChild(x, y);
			else return PointToChild.call(parent, x, y);
		}
	} else for (var i = 0, cnt = gameObjects.length; i < cnt; i++) {
		var target = gameObjects[i];
		if (ContainsPoint$1(target, x, y)) return target;
	}
	return null;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/setchildreninteractive/EmitChildEvent.js
var EmitChildEvent = function(eventEmitter, eventName, targets, targetMode, worldX, worldY, pointer, event) {
	var child;
	if (worldY === void 0) child = worldX;
	else {
		var firstChild = targets[0];
		if (!firstChild) return;
		var camera = pointer.camera;
		child = ContainsPoint(targetMode, targets, worldX + camera.scrollX * (firstChild.scrollFactorX - 1), worldY + camera.scrollY * (firstChild.scrollFactorY - 1));
	}
	if (!child) return;
	eventEmitter.emit(eventName, child, pointer, event);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/setchildreninteractive/DownChild.js
var GetValue$64 = __webpack_exports__Utils.Objects.GetValue;
var DownChild = function(config) {
	var downConfig = GetValue$64(config, "down", void 0);
	if (downConfig === false) return;
	else if (downConfig === true) downConfig = void 0;
	this.on("pointerdown", OnDown, this);
};
var OnDown = function(pointer, localX, localY, event) {
	var childrenInteractive = this._childrenInteractive;
	EmitChildEvent(childrenInteractive.eventEmitter, `${childrenInteractive.eventNamePrefix}down`, childrenInteractive.targetSizers, childrenInteractive.targetMode, pointer.worldX, pointer.worldY, pointer, event);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/setchildreninteractive/UpChild.js
var GetValue$63 = __webpack_exports__Utils.Objects.GetValue;
var UpChild = function(config) {
	var upConfig = GetValue$63(config, "up", void 0);
	if (upConfig === false) return;
	else if (upConfig === true) upConfig = void 0;
	this.on("pointerup", OnUp, this);
};
var OnUp = function(pointer, localX, localY, event) {
	var childrenInteractive = this._childrenInteractive;
	EmitChildEvent(childrenInteractive.eventEmitter, `${childrenInteractive.eventNamePrefix}up`, childrenInteractive.targetSizers, childrenInteractive.targetMode, pointer.worldX, pointer.worldY, pointer, event);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/setchildreninteractive/OverChild.js
var GetValue$62 = __webpack_exports__Utils.Objects.GetValue;
var OverChild = function(config) {
	var overConfig = GetValue$62(config, "over", void 0);
	if (overConfig === false) return;
	else if (overConfig === true) overConfig = void 0;
	this.on("pointermove", OnMove, this).on("pointerover", OnMove, this).on("pointerout", OnOut, this);
};
var OnMove = function(pointer, localX, localY, event) {
	var childrenInteractive = this._childrenInteractive;
	var firstChild = childrenInteractive.targetSizers[0];
	if (!firstChild) return;
	var camera = pointer.camera;
	var px = pointer.worldX + camera.scrollX * (firstChild.scrollFactorX - 1);
	var py = pointer.worldY + camera.scrollY * (firstChild.scrollFactorY - 1);
	var child = ContainsPoint(childrenInteractive.targetMode, childrenInteractive.targetSizers, px, py);
	var preChild = childrenInteractive.lastOverChild;
	if (child && preChild && child === preChild) return;
	childrenInteractive.lastOverChild = child;
	EmitChildEvent(childrenInteractive.eventEmitter, `${childrenInteractive.eventNamePrefix}out`, childrenInteractive.targetSizers, childrenInteractive.targetMode, preChild, void 0, pointer, event);
	EmitChildEvent(childrenInteractive.eventEmitter, `${childrenInteractive.eventNamePrefix}over`, childrenInteractive.targetSizers, childrenInteractive.targetMode, child, void 0, pointer, event);
};
var OnOut = function(pointer, event) {
	var childrenInteractive = this._childrenInteractive;
	var child = childrenInteractive.lastOverChild;
	childrenInteractive.lastOverChild = null;
	EmitChildEvent(childrenInteractive.eventEmitter, `${childrenInteractive.eventNamePrefix}out`, childrenInteractive.targetSizers, childrenInteractive.targetMode, child, void 0, pointer, event);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/setchildreninteractive/ClickChild.js
var GetValue$61 = __webpack_exports__Utils.Objects.GetValue;
var ClickChild = function(config) {
	var clickConfig = GetValue$61(config, "click", void 0);
	if (clickConfig === false) return;
	else if (clickConfig === true) clickConfig = void 0;
	if (clickConfig === void 0) clickConfig = {};
	if (!clickConfig.hasOwnProperty("threshold")) clickConfig.threshold = 10;
	var childrenInteractive = this._childrenInteractive;
	this._click = new Button(this, clickConfig);
	this._click.on("click", function(button, gameObject, pointer, event) {
		EmitChildEvent(childrenInteractive.eventEmitter, `${childrenInteractive.eventNamePrefix}click`, childrenInteractive.targetSizers, childrenInteractive.targetMode, pointer.worldX, pointer.worldY, pointer, event);
	}, this);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/input/gestures/onepointertracer/OnePointerTracer.js
var GetValue$60 = __webpack_exports__Utils.Objects.GetValue;
var OnePointerTracer = class extends TickTask {
	constructor(gameObject, config) {
		var scene = GetSceneObject(gameObject);
		if (scene === gameObject) gameObject = void 0;
		super(scene, config);
		this.gameObject = gameObject;
		if (gameObject) gameObject.setInteractive(GetValue$60(config, "inputConfig", void 0));
		this._enable = void 0;
		this.resetFromJSON(config);
		this.boot();
	}
	resetFromJSON(o) {
		this.setEnable(GetValue$60(o, "enable", true));
		this.setDetectBounds();
		if (this.gameObject === void 0) this.setDetectBounds(GetValue$60(o, "bounds", void 0));
		else this.setDetectBounds();
		this.tracerState = TOUCH0$1;
		this.pointer = void 0;
		this.lastPointer = void 0;
		this.movedState = false;
		this.isTouchingAnyObject = false;
		return this;
	}
	boot() {
		super.boot();
		if (this.gameObject) this.gameObject.on("pointerdown", this.onPointerDown, this);
		else this.scene.input.on("pointerdown", this.onPointerDown, this);
		this.scene.input.on("pointerup", this.onPointerUp, this);
		this.scene.input.on("gameout", this.dragCancel, this);
		this.scene.input.on("pointermove", this.onPointerMove, this);
		this.scene.sys.events.once("shutdown", this.destroy, this);
	}
	shutdown(fromScene) {
		if (!this.scene) return;
		if (this.gameObject) {} else this.scene.input.off("pointerdown", this.onPointerDown, this);
		this.scene.input.off("pointerup", this.onPointerUp, this);
		this.scene.input.off("gameout", this.dragCancel, this);
		this.scene.input.off("pointermove", this.onPointerMove, this);
		this.scene.sys.events.off("shutdown", this.destroy, this);
		this.gameObject = void 0;
		this.bounds = void 0;
		this.pointer = void 0;
		this.lastPointer = void 0;
		this.movedState = false;
		super.shutdown(fromScene);
	}
	get enable() {
		return this._enable;
	}
	set enable(e) {
		if (this._enable === e) return;
		if (!e) this.dragCancel();
		this._enable = e;
		return this;
	}
	setEnable(e) {
		if (e === void 0) e = true;
		this.enable = e;
		return this;
	}
	setDetectBounds(bounds) {
		this.bounds = bounds;
		return this;
	}
	toggleEnable() {
		this.setEnable(!this.enable);
		return this;
	}
	onPointerDown(pointer, gameObjects) {
		if (!this.enable) return;
		if (this.pointer !== void 0) return;
		if (!(this.bounds ? this.bounds.contains(pointer.x, pointer.y) : true)) return;
		if (this.pointer === pointer) return;
		this.pointer = pointer;
		this.pointerCamera = pointer.camera;
		this.lastPointer = pointer;
		this.movedState = false;
		this.tracerState = TOUCH1$1;
		if (this.gameObject === void 0) this.isTouchingAnyObject = gameObjects.length > 0;
		this.onDragStart();
	}
	onPointerUp(pointer) {
		if (!this.enable) return;
		if (!(this.bounds ? this.bounds.contains(pointer.x, pointer.y) : true)) return;
		if (this.pointer !== pointer) return;
		this.pointer = void 0;
		this.pointerCamera = void 0;
		this.movedState = false;
		this.tracerState = TOUCH0$1;
		this.onDragEnd();
	}
	onPointerMove(pointer) {
		if (!this.enable) return;
		if (pointer.isDown) {
			var isInsideBounds = this.bounds ? this.bounds.contains(pointer.x, pointer.y) : true;
			var isCatchedPointer = this.pointer === pointer;
			if (!isCatchedPointer && isInsideBounds) {} else if (isCatchedPointer && !isInsideBounds) this.onPointerUp(pointer);
			else {
				if (!this.movedState) this.movedState = pointer.x !== pointer.downX || pointer.y !== pointer.downY;
				if (this.movedState) this.onDrag();
			}
		}
	}
	dragCancel() {
		if (this.tracerState === TOUCH1$1) this.onDragEnd();
		this.pointer = void 0;
		this.tracerState = TOUCH0$1;
		return this;
	}
	onDragStart() {
		this.emit("dragstart", this);
	}
	onDragEnd() {
		this.emit("dragend", this);
	}
	onDrag() {
		this.emit("drag", this);
	}
	preUpdate(time, delta) {}
	postUpdate(time, delta) {}
	startTicking() {
		super.startTicking();
		this.scene.sys.events.on("preupdate", this.preUpdate, this);
		this.scene.sys.events.on("postupdate", this.postUpdate, this);
	}
	stopTicking() {
		super.stopTicking();
		if (this.scene) {
			this.scene.sys.events.off("preupdate", this.preUpdate, this);
			this.scene.sys.events.off("postupdate", this.postUpdate, this);
		}
	}
	setRecongizedStateObject(stateObject) {
		this.recongizedState = stateObject;
		return this;
	}
	get state() {
		return this.recongizedState.state;
	}
	set state(newState) {
		this.recongizedState.state = newState;
	}
	cancel() {
		this.state = IDLE$5;
		return this;
	}
	isPointerInGameObject(gameObject, preTest, postTest) {
		var pointer = this.lastPointer;
		if (!pointer) return false;
		return IsPointerInBounds(gameObject, pointer, preTest, postTest);
	}
};
var TOUCH0$1 = 0;
var TOUCH1$1 = 1;
var IDLE$5 = "IDLE";
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/input/gestures/tap/Tap.js
var GetValue$59 = __webpack_exports__Utils.Objects.GetValue;
var DistanceBetween$4 = __webpack_exports__Math.Distance.Between;
var Tap = class extends OnePointerTracer {
	constructor(gameObject, config) {
		super(gameObject, config);
		var self = this;
		this.setRecongizedStateObject(new fsm_default({
			states: {
				IDLE: {
					enter: function() {
						self.stop();
						self.tapsCount = 0;
						self.x = 0;
						self.y = 0;
						self.worldX = 0;
						self.worldY = 0;
						self.lastPointer = void 0;
					},
					exit: function() {
						var pointer = self.lastPointer;
						self.x = pointer.x;
						self.y = pointer.y;
						self.worldX = pointer.worldX;
						self.worldY = pointer.worldY;
					}
				},
				BEGIN: { enter: function() {
					self.start();
					self.tapsCount = 0;
					self.emit("tappingstart", self, self.gameObject, self.lastPointer);
				} },
				RECOGNIZED: { enter: function() {
					self.start();
					self.emit("tap", self, self.gameObject, self.lastPointer);
					self.emit(`${self.tapsCount}tap`, self, self.gameObject, self.lastPointer);
				} }
			},
			init: function() {
				this.state = IDLE$4;
			},
			eventEmitter: false
		}));
	}
	resetFromJSON(o) {
		super.resetFromJSON(o);
		this.setHoldTime(GetValue$59(o, "time", 250));
		this.setTapInterval(GetValue$59(o, "tapInterval", 200));
		this.setDragThreshold(GetValue$59(o, "threshold", 9));
		this.setTapOffset(GetValue$59(o, "tapOffset", 10));
		var taps = GetValue$59(o, "taps", void 0);
		if (taps !== void 0) this.setTaps(taps);
		else {
			this.setMaxTaps(GetValue$59(o, "maxTaps", void 0));
			this.setMinTaps(GetValue$59(o, "minTaps", void 0));
		}
		return this;
	}
	onDragStart() {
		switch (this.state) {
			case IDLE$4:
				this.state = BEGIN$3;
				break;
			case BEGIN$3:
				var pointer = this.lastPointer;
				if (DistanceBetween$4(pointer.upX, pointer.upY, pointer.x, pointer.y) > this.tapOffset) {
					this.state = RECOGNIZED$3;
					this.state = BEGIN$3;
				}
				break;
			case RECOGNIZED$3: this.state = BEGIN$3;
		}
	}
	onDragEnd() {
		if (this.state === BEGIN$3) {
			this.tapsCount++;
			this.emit("tapping", this, this.gameObject, this.lastPointer);
			if (this.maxTaps !== void 0 && this.tapsCount === this.maxTaps) this.state = RECOGNIZED$3;
		}
	}
	onDrag() {
		if (this.state === IDLE$4) return;
		if (this.pointer.getDistance() > this.dragThreshold) this.state = IDLE$4;
	}
	preUpdate(time, delta) {
		if (!this.isRunning || !this.enable) return;
		if (this.state === BEGIN$3) {
			var pointer = this.lastPointer;
			if (pointer.isDown) {
				if (time - pointer.downTime > this.holdTime) this.state = IDLE$4;
			} else if (time - pointer.upTime > this.tapInterval) {
				if (this.minTaps === void 0 || this.tapsCount >= this.minTaps) this.state = RECOGNIZED$3;
				else this.state = IDLE$4;
			}
		}
	}
	postUpdate(time, delta) {
		if (!this.isRunning || !this.enable) return;
		if (this.state === RECOGNIZED$3) this.state = IDLE$4;
	}
	get isTapping() {
		return this.state === RECOGNIZED$3;
	}
	get isTapped() {
		return this.isTapping;
	}
	setHoldTime(time) {
		this.holdTime = time;
		return this;
	}
	setTapInterval(time) {
		this.tapInterval = time;
		return this;
	}
	setDragThreshold(distance) {
		this.dragThreshold = distance;
		return this;
	}
	setTapOffset(distance) {
		this.tapOffset = distance;
		return this;
	}
	setMaxTaps(taps) {
		this.maxTaps = taps;
		return this;
	}
	setMinTaps(taps) {
		this.minTaps = taps;
		return this;
	}
	setTaps(minTaps, maxTaps) {
		if (maxTaps === void 0) maxTaps = minTaps;
		this.setMinTaps(minTaps).setMaxTaps(maxTaps);
		return this;
	}
};
var IDLE$4 = "IDLE";
var BEGIN$3 = "BEGIN";
var RECOGNIZED$3 = "RECOGNIZED";
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/input/gestures/press/Press.js
var GetValue$58 = __webpack_exports__Utils.Objects.GetValue;
var Press = class extends OnePointerTracer {
	constructor(gameObject, config) {
		super(gameObject, config);
		var self = this;
		this.setRecongizedStateObject(new fsm_default({
			states: {
				IDLE: {
					enter: function() {
						self.x = 0;
						self.y = 0;
						self.worldX = 0;
						self.worldY = 0;
						self.lastPointer = void 0;
					},
					exit: function() {
						var pointer = self.lastPointer;
						self.x = pointer.x;
						self.y = pointer.y;
						self.worldX = pointer.worldX;
						self.worldY = pointer.worldY;
					}
				},
				BEGIN: {
					enter: function() {
						self.start();
					},
					exit: function() {
						self.stop();
					}
				},
				RECOGNIZED: {
					enter: function() {
						self.emit("pressstart", self, self.gameObject, self.lastPointer);
					},
					exit: function() {
						self.emit("pressend", self, self.gameObject, self.lastPointer);
					}
				}
			},
			init: function() {
				this.state = IDLE$3;
			},
			eventEmitter: false
		}));
	}
	resetFromJSON(o) {
		super.resetFromJSON(o);
		this.setDragThreshold(GetValue$58(o, "threshold", 9));
		this.setHoldTime(GetValue$58(o, "time", 251));
		return this;
	}
	onDragStart() {
		this.state = BEGIN$2;
		if (this.holdTime === 0) this.state = RECOGNIZED$2;
	}
	onDragEnd() {
		this.state = IDLE$3;
	}
	onDrag() {
		if (this.state === IDLE$3) return;
		if (this.pointer.getDistance() > this.dragThreshold) this.state = IDLE$3;
	}
	preUpdate(time, delta) {
		if (!this.isRunning || !this.enable) return;
		if (this.state === BEGIN$2) {
			if (time - this.pointer.downTime >= this.holdTime) this.state = RECOGNIZED$2;
		}
	}
	get isPressing() {
		return this.state === RECOGNIZED$2;
	}
	get isPressed() {
		return this.isPressing;
	}
	setHoldTime(time) {
		this.holdTime = time;
		return this;
	}
	setDragThreshold(distance) {
		this.dragThreshold = distance;
		return this;
	}
};
var IDLE$3 = "IDLE";
var BEGIN$2 = "BEGIN";
var RECOGNIZED$2 = "RECOGNIZED";
__webpack_exports__Utils.Objects.GetValue;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/system/GetTickDelta.js
var GetTickDelta = function(game) {
	return GetGame(game).loop.delta;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/input/gestures/swipe/VelocityMethods.js
var DistanceBetween$3 = __webpack_exports__Math.Distance.Between;
var AngleBetween$1 = __webpack_exports__Math.Angle.Between;
var VelocityMethods_default = {
	getDt: function() {
		return GetTickDelta(this.scene);
	},
	getVelocity: function() {
		var p1 = this.pointer.position;
		var p0 = this.pointer.prevPosition;
		return DistanceBetween$3(p0.x, p0.y, p1.x, p1.y) / (this.getDt() * .001);
	},
	getVelocityX: function() {
		var p1 = this.pointer.position;
		var p0 = this.pointer.prevPosition;
		return Math.abs(p1.x - p0.x) / (this.getDt() * .001);
	},
	getVelocityY: function() {
		var p1 = this.pointer.position;
		var p0 = this.pointer.prevPosition;
		return Math.abs(p1.y - p0.y) / (this.getDt() * .001);
	},
	getVelocityAngle: function() {
		var p1 = this.pointer.position;
		var p0 = this.pointer.prevPosition;
		return AngleBetween$1(p0.x, p0.y, p1.x, p1.y);
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/math/angle/angletodirections/Const.js
var Const_default = {
	"up&down": 0,
	"left&right": 1,
	"4dir": 2,
	"8dir": 3
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/math/angle/angletodirections/AngleToDirections.js
var AngleToDirections = function(angle, dirMode, out) {
	if (out === void 0) out = {};
	else if (out === true) out = globOut$1;
	out.left = false;
	out.right = false;
	out.up = false;
	out.down = false;
	angle = (angle + 360) % 360;
	switch (dirMode) {
		case 0:
			if (angle < 180) out.down = true;
			else out.up = true;
			break;
		case 1:
			if (angle > 90 && angle <= 270) out.left = true;
			else out.right = true;
			break;
		case 2:
			if (angle > 45 && angle <= 135) out.down = true;
			else if (angle > 135 && angle <= 225) out.left = true;
			else if (angle > 225 && angle <= 315) out.up = true;
			else out.right = true;
			break;
		case 3: if (angle > 22.5 && angle <= 67.5) {
			out.down = true;
			out.right = true;
		} else if (angle > 67.5 && angle <= 112.5) out.down = true;
		else if (angle > 112.5 && angle <= 157.5) {
			out.down = true;
			out.left = true;
		} else if (angle > 157.5 && angle <= 202.5) out.left = true;
		else if (angle > 202.5 && angle <= 247.5) {
			out.left = true;
			out.up = true;
		} else if (angle > 247.5 && angle <= 292.5) out.up = true;
		else if (angle > 292.5 && angle <= 337.5) {
			out.up = true;
			out.right = true;
		} else out.right = true;
	}
	return out;
};
var globOut$1 = {};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/input/gestures/swipe/Swipe.js
var GetValue$56 = __webpack_exports__Utils.Objects.GetValue;
var RadToDeg$2 = __webpack_exports__Math.RadToDeg;
var Swipe = class extends OnePointerTracer {
	constructor(gameObject, config) {
		super(gameObject, config);
		var self = this;
		this.setRecongizedStateObject(new fsm_default({
			states: {
				IDLE: {
					enter: function() {
						self.x = 0;
						self.y = 0;
						self.worldX = 0;
						self.worldY = 0;
					},
					exit: function() {
						var pointer = self.lastPointer;
						self.x = pointer.x;
						self.y = pointer.y;
						self.worldX = pointer.worldX;
						self.worldY = pointer.worldY;
					}
				},
				BEGIN: { enter: function() {
					self.validDrag = false;
				} },
				RECOGNIZED: {
					enter: function() {
						self.start();
						self.updateDirectionStates();
						self.emit("swipe", self, self.gameObject, self.lastPointer);
					},
					exit: function() {
						self.stop();
						self.clearDirectionStates();
					}
				}
			},
			init: function() {
				this.state = IDLE$2;
			},
			eventEmitter: false
		}));
		this.clearDirectionStates();
	}
	resetFromJSON(o) {
		super.resetFromJSON(o);
		this.setDragThreshold(GetValue$56(o, "threshold", 10));
		this.setVelocityThreshold(GetValue$56(o, "velocityThreshold", 1e3));
		this.setDirectionMode(GetValue$56(o, "dir", "8dir"));
		return this;
	}
	onDragStart() {
		this.state = BEGIN$1;
	}
	onDragEnd() {
		this.state = IDLE$2;
	}
	onDrag() {
		if (this.state === BEGIN$1) {
			if (!this.validDrag) this.validDrag = this.dragThreshold === 0 || this.pointer.getDistance() >= this.dragThreshold;
			if (this.validDrag && this.dragVelocity > this.velocityThreshold) this.state = RECOGNIZED$1;
		}
	}
	postUpdate(time, delta) {
		if (!this.isRunning || !this.enable) return;
		if (this.state === RECOGNIZED$1) this.state = IDLE$2;
	}
	get isSwiping() {
		return this.state === RECOGNIZED$1;
	}
	get isSwiped() {
		return this.isSwiping;
	}
	get dragVelocity() {
		var velocity;
		switch (this.dirMode) {
			case 0:
				velocity = this.getVelocityY();
				break;
			case 1:
				velocity = this.getVelocityX();
				break;
			default: velocity = this.getVelocity();
		}
		return velocity;
	}
	setDragThreshold(distance) {
		this.dragThreshold = distance;
		return this;
	}
	setVelocityThreshold(velocity) {
		this.velocityThreshold = velocity;
		return this;
	}
	setDirectionMode(m) {
		if (typeof m === "string") m = Const_default[m];
		this.dirMode = m;
		return this;
	}
	updateDirectionStates() {
		AngleToDirections(RadToDeg$2(this.getVelocityAngle()), this.dirMode, this);
		return this;
	}
	clearDirectionStates() {
		this.left = false;
		this.right = false;
		this.up = false;
		this.down = false;
		return this;
	}
};
Object.assign(Swipe.prototype, VelocityMethods_default);
var IDLE$2 = "IDLE";
var BEGIN$1 = "BEGIN";
var RECOGNIZED$1 = "RECOGNIZED";
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/input/gestures/twopointerstracer/TwoPointersTracer.js
var GetValue$55 = __webpack_exports__Utils.Objects.GetValue;
var SpliceOne = __webpack_exports__Utils.Array.SpliceOne;
var DistanceBetween$2 = __webpack_exports__Math.Distance.Between;
var AngleBetween = __webpack_exports__Math.Angle.Between;
var TwoPointersTracer = class {
	constructor(gameObject, config) {
		var scene = GetSceneObject(gameObject);
		if (scene === gameObject) gameObject = void 0;
		var amount = scene.input.manager.pointersTotal - 1;
		if (amount < 2) scene.input.addPointer(2 - amount);
		this.scene = scene;
		this.gameObject = gameObject;
		if (gameObject) gameObject.setInteractive(GetValue$55(config, "inputConfig", void 0));
		this.setEventEmitter(GetValue$55(config, "eventEmitter", void 0));
		this._enable = void 0;
		this.pointers = [];
		this.movedState = {};
		this.resetFromJSON(config);
		this.boot();
	}
	resetFromJSON(o) {
		this.setEnable(GetValue$55(o, "enable", true));
		this.bounds = GetValue$55(o, "bounds", void 0);
		this.tracerState = TOUCH0;
		this.pointers.length = 0;
		Clear(this.movedState);
		return this;
	}
	boot() {
		if (this.gameObject) this.gameObject.on("pointerdown", this.onPointerDown, this);
		else this.scene.input.on("pointerdown", this.onPointerDown, this);
		this.scene.input.on("pointerup", this.onPointerUp, this);
		this.scene.input.on("gameout", this.dragCancel, this);
		this.scene.input.on("pointermove", this.onPointerMove, this);
		this.scene.sys.events.once("shutdown", this.destroy, this);
	}
	shutdown() {
		if (!this.scene) return;
		this.destroyEventEmitter();
		this.pointers.length = 0;
		Clear(this.movedState);
		if (this.gameObject) {} else this.scene.input.off("pointerdown", this.onPointerDown, this);
		this.scene.input.off("pointerup", this.onPointerUp, this);
		this.scene.input.off("gameout", this.dragCancel, this);
		this.scene.input.off("pointermove", this.onPointerMove, this);
		this.scene.sys.events.off("shutdown", this.destroy, this);
		this.scene = void 0;
		this.gameObject = void 0;
	}
	destroy() {
		this.shutdown();
	}
	get enable() {
		return this._enable;
	}
	set enable(e) {
		if (this._enable === e) return;
		if (!e) this.dragCancel();
		this._enable = e;
		return this;
	}
	setEnable(e) {
		if (e === void 0) e = true;
		this.enable = e;
		return this;
	}
	toggleEnable() {
		this.setEnable(!this.enable);
		return this;
	}
	onPointerDown(pointer) {
		if (!this.enable) return;
		if (this.pointers.length === 2) return;
		if (!(this.bounds ? this.bounds.contains(pointer.x, pointer.y) : true)) return;
		if (this.pointers.indexOf(pointer) !== -1) return;
		this.movedState[pointer.id] = false;
		this.pointers.push(pointer);
		this.pointerCamera = pointer.camera;
		switch (this.tracerState) {
			case TOUCH0:
				this.tracerState = TOUCH1;
				this.onDrag1Start();
				break;
			case TOUCH1:
				this.tracerState = TOUCH2;
				this.onDrag2Start();
		}
	}
	onPointerUp(pointer) {
		if (!this.enable) return;
		if (!(this.bounds ? this.bounds.contains(pointer.x, pointer.y) : true)) return;
		var index = this.pointers.indexOf(pointer);
		if (index === -1) return;
		else {
			delete this.movedState[pointer.id];
			SpliceOne(this.pointers, index);
		}
		switch (this.tracerState) {
			case TOUCH1:
				this.tracerState = TOUCH0;
				this.onDrag1End();
				break;
			case TOUCH2:
				this.tracerState = TOUCH1;
				this.onDrag2End();
				this.onDrag1Start();
		}
	}
	onPointerMove(pointer) {
		if (!this.enable) return;
		if (pointer.isDown) {
			var isInsideBounds = this.bounds ? this.bounds.contains(pointer.x, pointer.y) : true;
			var isCatchedPointer = this.pointers.indexOf(pointer) !== -1;
			if (!isCatchedPointer && isInsideBounds) {} else if (isCatchedPointer && !isInsideBounds) this.onPointerUp(pointer);
			else {
				if (!this.movedState[pointer.id]) this.movedState[pointer.id] = pointer.x !== pointer.downX || pointer.y !== pointer.downY;
				if (this.movedState[pointer.id]) switch (this.tracerState) {
					case TOUCH1:
						this.onDrag1();
						break;
					case TOUCH2: this.onDrag2();
				}
			}
		}
	}
	dragCancel() {
		if (this.tracerState === TOUCH2) this.onDrag2End();
		this.pointers.length = 0;
		Clear(this.movedState);
		this.tracerState = TOUCH0;
		return this;
	}
	onDrag1Start() {
		this.emit("drag1start", this);
	}
	onDrag1End() {
		this.emit("drag1end", this);
	}
	onDrag1() {
		this.emit("drag1", this);
	}
	onDrag2Start() {
		this.emit("drag2start", this);
	}
	onDrag2End() {
		this.emit("drag2end", this);
	}
	onDrag2() {
		this.emit("drag2", this);
	}
	get distanceBetween() {
		if (this.tracerState !== TOUCH2) return 0;
		var p0 = this.pointers[0], p1 = this.pointers[1];
		return DistanceBetween$2(p0.x, p0.y, p1.x, p1.y);
	}
	get angleBetween() {
		if (this.tracerState !== TOUCH2) return 0;
		var p0 = this.pointers[0], p1 = this.pointers[1];
		return AngleBetween(p0.x, p0.y, p1.x, p1.y);
	}
	get drag1Vector() {
		var pointer = this.pointers[0];
		if (pointer && this.movedState[pointer.id]) {
			var p1 = pointer.position;
			var p0 = pointer.prevPosition;
			tmpDragVector.x = p1.x - p0.x;
			tmpDragVector.y = p1.y - p0.y;
		} else {
			tmpDragVector.x = 0;
			tmpDragVector.y = 0;
		}
		return tmpDragVector;
	}
	get centerX() {
		if (this.tracerState !== TOUCH2) return 0;
		var p0 = this.pointers[0].position;
		var p1 = this.pointers[1].position;
		return (p0.x + p1.x) / 2;
	}
	get centerY() {
		if (this.tracerState !== TOUCH2) return 0;
		var p0 = this.pointers[0].position;
		var p1 = this.pointers[1].position;
		return (p0.y + p1.y) / 2;
	}
	get prevCenterX() {
		if (this.tracerState !== TOUCH2) return 0;
		var preP0 = this.movedState[this.pointers[0].id] ? this.pointers[0].prevPosition : this.pointers[0].position;
		var preP1 = this.movedState[this.pointers[1].id] ? this.pointers[1].prevPosition : this.pointers[1].position;
		return (preP0.x + preP1.x) / 2;
	}
	get prevCenterY() {
		if (this.tracerState !== TOUCH2) return 0;
		var preP0 = this.movedState[this.pointers[0].id] ? this.pointers[0].prevPosition : this.pointers[0].position;
		var preP1 = this.movedState[this.pointers[1].id] ? this.pointers[1].prevPosition : this.pointers[1].position;
		return (preP0.y + preP1.y) / 2;
	}
	get movementCenterX() {
		return this.centerX - this.prevCenterX;
	}
	get movementCenterY() {
		return this.centerY - this.prevCenterY;
	}
	setRecongizedStateObject(stateObject) {
		this.recongizedState = stateObject;
		return this;
	}
	get state() {
		return this.recongizedState.state;
	}
	set state(newState) {
		this.recongizedState.state = newState;
	}
	cancel() {
		this.state = IDLE$1;
		return this;
	}
	isPointer0InGameObject(gameObject, preTest, postTest) {
		var pointer = this.pointers[0];
		if (!pointer) return false;
		return IsPointerInBounds(gameObject, pointer, preTest, postTest);
	}
	isPointer1InGameObject(gameObject, preTest, postTest) {
		var pointer = this.pointers[1];
		if (!pointer) return false;
		return IsPointerInBounds(gameObject, pointer, preTest, postTest);
	}
};
Object.assign(TwoPointersTracer.prototype, EventEmitterMethods_default);
var tmpDragVector = {};
var TOUCH0 = 0;
var TOUCH1 = 1;
var TOUCH2 = 2;
var IDLE$1 = "IDLE";
__webpack_exports__Utils.Objects.GetValue;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/actions/RotateObjectAround.js
var RotateAround$3 = __webpack_exports__Math.RotateAround;
var RotateObjectAround = function(gameObject, x, y, angle) {
	RotateAround$3(gameObject, x, y, angle);
	gameObject.rotation += angle;
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/position/ScreenXYToWorldXY.js
var ScreenXYToWorldXY = function(screenX, screenY, camera, out) {
	if (out === void 0) out = {};
	else if (out === true) out = globalOut;
	camera.getWorldPoint(screenX, screenY, out);
	return out;
};
var globalOut = {};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/input/gestures/rotate/SpinObject.js
var SpinObject = function(gameObject, camera) {
	if (!this.isRotation) return this;
	if (camera === void 0) camera = this.pointers[0].camera;
	var movementX = this.movementCenterX, movementY = this.movementCenterY;
	var worldXY = ScreenXYToWorldXY(this.centerX, this.centerY, camera, true);
	var centerWorldX = worldXY.x;
	var centerWorldY = worldXY.y;
	var angle = this.rotation;
	if (Array.isArray(gameObject)) {
		var gameObjects = gameObject;
		for (var i = 0, cnt = gameObjects.length; i < cnt; i++) {
			gameObject = gameObjects[i];
			gameObject.x += movementX;
			gameObject.y += movementY;
			RotateObjectAround(gameObject, centerWorldX, centerWorldY, angle);
		}
	} else {
		gameObject.x += movementX;
		gameObject.y += movementY;
		RotateObjectAround(gameObject, centerWorldX, centerWorldY, angle);
	}
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/input/gestures/rotate/Rotate.js
var GetValue$53 = __webpack_exports__Utils.Objects.GetValue;
var WrapDegrees = __webpack_exports__Math.Angle.WrapDegrees;
var ShortestBetween = __webpack_exports__Math.Angle.ShortestBetween;
var RadToDeg$1 = __webpack_exports__Math.RadToDeg;
var DegToRad$4 = __webpack_exports__Math.DegToRad;
var Rotate = class extends TwoPointersTracer {
	constructor(gameObject, config) {
		super(gameObject, config);
		var self = this;
		this.setRecongizedStateObject(new fsm_default({
			states: {
				IDLE: { enter: function() {
					self.prevAngle = void 0;
					self.angle = 0;
				} },
				BEGIN: {},
				RECOGNIZED: {
					enter: function() {
						self.emit("rotatestart", self);
					},
					exit: function() {
						self.emit("rotateend", self);
					}
				}
			},
			init: function() {
				this.state = IDLE;
			},
			eventEmitter: false
		}));
	}
	resetFromJSON(o) {
		super.resetFromJSON(o);
		this.setDragThreshold(GetValue$53(o, "threshold", 0));
		return this;
	}
	onDrag2Start() {
		this.prevAngle = WrapDegrees(RadToDeg$1(this.angleBetween));
		this.state = BEGIN;
		if (this.dragThreshold === 0) this.state = RECOGNIZED;
	}
	onDrag2End() {
		this.state = IDLE;
	}
	onDrag2() {
		switch (this.state) {
			case BEGIN:
				if (this.pointers[0].getDistance() >= this.dragThreshold && this.pointers[1].getDistance() >= this.dragThreshold) {
					var curAngle = WrapDegrees(RadToDeg$1(this.angleBetween));
					this.angle = ShortestBetween(this.prevAngle, curAngle);
					this.prevAngle = curAngle;
					this.state = RECOGNIZED;
				}
				break;
			case RECOGNIZED:
				var curAngle = WrapDegrees(RadToDeg$1(this.angleBetween));
				this.angle = ShortestBetween(this.prevAngle, curAngle);
				this.prevAngle = curAngle;
				this.emit("rotate", this);
		}
	}
	get isRotating() {
		return this.state === RECOGNIZED;
	}
	get isRotated() {
		return this.isRotating;
	}
	get rotation() {
		return DegToRad$4(this.angle);
	}
	setDragThreshold(distance) {
		this.dragThreshold = distance;
		return this;
	}
};
var methods$5 = { spinObject: SpinObject };
Object.assign(Rotate.prototype, methods$5);
var IDLE = "IDLE";
var BEGIN = "BEGIN";
var RECOGNIZED = "RECOGNIZED";
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/tap/Tap.js
var Tap_default = Tap;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/setchildreninteractive/TapChild.js
var GetValue$52 = __webpack_exports__Utils.Objects.GetValue;
var TapChild = function(config) {
	var tapConfig = GetValue$52(config, "tap", void 0);
	if (tapConfig === false) return;
	else if (tapConfig === true) tapConfig = void 0;
	var childrenInteractive = this._childrenInteractive;
	this._tap = new Tap_default(this, tapConfig);
	this._tap.on("tap", function(tap, gameObject, lastPointer) {
		EmitChildEvent(childrenInteractive.eventEmitter, `${childrenInteractive.eventNamePrefix}${tap.tapsCount}tap`, childrenInteractive.targetSizers, childrenInteractive.targetMode, tap.worldX, tap.worldY, lastPointer, tap);
		EmitChildEvent(childrenInteractive.eventEmitter, `${childrenInteractive.eventNamePrefix}tap`, childrenInteractive.targetSizers, childrenInteractive.targetMode, tap.worldX, tap.worldY, lastPointer, tap);
	}, this);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/press/Press.js
var Press_default = Press;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/setchildreninteractive/PressChild.js
var GetValue$51 = __webpack_exports__Utils.Objects.GetValue;
var PressChild = function(config) {
	var pressConfig = GetValue$51(config, "press", void 0);
	if (pressConfig === false) return;
	else if (pressConfig === true) pressConfig = void 0;
	var childrenInteractive = this._childrenInteractive;
	this._press = new Press_default(this, pressConfig);
	this._press.on("pressstart", function(press, gameObject, lastPointer) {
		EmitChildEvent(childrenInteractive.eventEmitter, `${childrenInteractive.eventNamePrefix}pressstart`, childrenInteractive.targetSizers, childrenInteractive.targetMode, press.worldX, press.worldY, lastPointer, press);
	}, this).on("pressend", function(press, gameObject, lastPointer) {
		EmitChildEvent(childrenInteractive.eventEmitter, `${childrenInteractive.eventNamePrefix}pressend`, childrenInteractive.targetSizers, childrenInteractive.targetMode, press.worldX, press.worldY, lastPointer, press);
	}, this);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/swipe/Swipe.js
var Swipe_default = Swipe;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/setchildreninteractive/SwipeChild.js
var GetValue$50 = __webpack_exports__Utils.Objects.GetValue;
var SwipeChild = function(config) {
	var swipeConfig = GetValue$50(config, "swipe", void 0);
	if (swipeConfig === false) return;
	else if (swipeConfig === true) swipeConfig = void 0;
	if (swipeConfig === void 0) swipeConfig = {};
	if (!swipeConfig.hasOwnProperty("dir")) swipeConfig.dir = "4dir";
	var childrenInteractive = this._childrenInteractive;
	this._swipe = new Swipe_default(this, swipeConfig);
	this._swipe.on("swipe", function(swipe, gameObject, lastPointer) {
		var dirName = swipe.left ? "left" : swipe.right ? "right" : swipe.up ? "up" : "down";
		EmitChildEvent(childrenInteractive.eventEmitter, `${childrenInteractive.eventNamePrefix}swipe${dirName}`, childrenInteractive.targetSizers, childrenInteractive.targetMode, swipe.worldX, swipe.worldY, lastPointer, swipe);
		EmitChildEvent(childrenInteractive.eventEmitter, `${childrenInteractive.eventNamePrefix}swipe`, childrenInteractive.targetSizers, childrenInteractive.targetMode, swipe.worldX, swipe.worldY, lastPointer, swipe);
	}, this);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/setchildreninteractive/SetChildrenInteractive.js
var GetValue$49 = __webpack_exports__Utils.Objects.GetValue;
var SetChildrenInteractive$1 = function(gameObject, config) {
	gameObject.setInteractive();
	if (GetValue$49(config, "dropZone", false)) gameObject.input.dropZone = true;
	gameObject._childrenInteractive = {
		targetSizers: GetValue$49(config, "targets", [gameObject]),
		targetMode: GetValue$49(config, "targetMode", "parent"),
		eventEmitter: GetValue$49(config, "eventEmitter", gameObject),
		eventNamePrefix: GetValue$49(config, "inputEventPrefix", "child.")
	};
	DownChild.call(gameObject, config);
	UpChild.call(gameObject, config);
	OverChild.call(gameObject, config);
	ClickChild.call(gameObject, config);
	TapChild.call(gameObject, config);
	PressChild.call(gameObject, config);
	SwipeChild.call(gameObject, config);
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/SetChildrenInteractive.js
var SetChildrenInteractiveWrap = function(config) {
	SetChildrenInteractive$1(this, config);
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/BroadcastEvent.js
var BroadcastEvent = function() {
	var gameObjects = this.getAllChildren([this]);
	for (var i = 0, cnt = gameObjects.length; i < cnt; i++) {
		var gameObject = gameObjects[i];
		gameObject.emit.apply(gameObject, arguments);
	}
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/Methods.js
var methods$4 = {
	getSizerConfig: GetSizerConfig_default,
	getChildPrevState: GetChildPrevState,
	pushIntoBounds: PushIntoBounds,
	drawBounds: DrawBounds,
	resolveWidth: ResolveWidth$3,
	hasWidthWrap: HasWidthWrap$1,
	resolveChildrenWidth: ResolveChildrenWidth$1,
	runWidthWrap: RunWidthWrap$2,
	resolveHeight: ResolveHeight$3,
	hasHeightWrap: HasHeightWrap$1,
	resolveChildrenHeight: ResolveChildrenHeight$1,
	runHeightWrap: RunHeightWrap$2,
	getChildWidth: GetChildWidth,
	getChildHeight: GetChildHeight,
	getExpandedChildWidth: GetExpandedChildWidth$2,
	getExpandedChildHeight: GetExpandedChildHeight$2,
	getChildrenWidth: GetChildrenWidth$2,
	getChildrenHeight: GetChildrenHeight$2,
	addChildrenMap: AddChildrenMap,
	addElement: AddChildrenMap,
	removeChildrenMap: RemoveChildrenMap,
	getElement: GetElement,
	getChildIndex: GetChildIndex,
	getAllChildrenSizers: GetAllChildrenSizers,
	getChildrenSizers: GetChildrenSizers$2,
	preLayout: PreLayout$2,
	layout: Layout,
	runLayout: RunLayout,
	layoutChildren: LayoutChildren$2,
	layoutBackgrounds: LayoutBackgrounds,
	postLayout: PostLayout,
	setAnchor: SetAnchor,
	isInTouching: IsInTouching,
	pointToChild: PointToChild,
	setDraggable: SetDraggable,
	setChildrenInteractive: SetChildrenInteractiveWrap,
	broadcastEvent: BroadcastEvent
};
Object.assign(methods$4, PaddingMethods_default, AddChildMethods_default$2, RemoveChildMethods_default$2, GetParentSizerMethods_default, methods$9, methods$8, methods$7, ShakeMethods_default, EaseDataMethods_default, DelayCallMethods_default$1, ClickMethods_default, ClickOutsideMethods_default, TouchingMethods_default, HoverMethods_default, HideMethods_default, ModalMethods_default, GetShownChildrenMethods_default, BindEventMethods_default);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/BaseSizer.js
var GetValue$48 = __webpack_exports__Utils.Objects.GetValue;
var Base$3 = class extends Container_default {
	constructor(scene, x, y, minWidth, minHeight, config) {
		super(scene, x, y, 1, 1);
		this.isRexSizer = true;
		var origin = GetValue$48(config, "origin", .5);
		var originX = GetValue$48(config, "originX", origin);
		var originY = GetValue$48(config, "originY", origin);
		this.setOrigin(originX, originY);
		this.setMinSize(minWidth, minHeight);
		this.setName(GetValue$48(config, "name", ""));
		this.rexSizer = {};
		this.space = {};
		this.backgroundChildren = void 0;
		this.sizerChildren = void 0;
		this.childrenMap = {};
		this.layoutedChildren = void 0;
		this.runChildrenWrapFlag = false;
		this.enableLayoutWarn(false);
		var anchorConfig = GetValue$48(config, "anchor", void 0);
		if (anchorConfig) this.setAnchor(anchorConfig);
		this.setInnerPadding(GetValue$48(config, "space", 0));
		var draggable = GetValue$48(config, "draggable", false);
		if (draggable) this.setDraggable(draggable);
		this.setSizerEventsEnable(GetValue$48(config, "sizerEvents", false));
		this.setDirty(true);
		if (GetValue$48(config, "enableLayer", false)) this.enableLayer();
	}
	destroy(fromScene) {
		if (!this.scene || this.ignoreDestroy) return;
		if (fromScene) {
			var sizers = this.getAllChildrenSizers([this]);
			for (var i = 0, cnt = sizers.length; i < cnt; i++) sizers[i].sizerEventsEnable = false;
		}
		super.destroy(fromScene);
		Clear(this.backgroundChildren);
		Clear(this.sizerChildren);
		this.childrenMap = void 0;
		this.space = void 0;
		this.rexSizer = void 0;
		this.layoutedChildren = void 0;
	}
	setMinSize(minWidth, minHeight) {
		this.setMinWidth(minWidth).setMinHeight(minHeight);
		return this;
	}
	setMinWidth(minWidth) {
		if (minWidth == null) minWidth = 0;
		this.minWidth = minWidth;
		return this;
	}
	setMinHeight(minHeight) {
		if (minHeight == null) minHeight = 0;
		this.minHeight = minHeight;
		return this;
	}
	setDirty(dirty) {
		if (dirty === void 0) dirty = true;
		this.dirty = dirty;
		return this;
	}
	setSizerEventsEnable(enable) {
		if (enable === void 0) enable = true;
		this.sizerEventsEnable = enable;
		return this;
	}
	enableLayoutWarn(enable) {
		if (enable === void 0) enable = true;
		this.layoutWarnEnable = enable;
		return this;
	}
	get ignoreLayout() {
		return this.rexSizer.hidden || !this.dirty;
	}
	get childrenWidth() {
		if (this._childrenWidth === void 0) this._childrenWidth = this.getChildrenWidth();
		return this._childrenWidth;
	}
	get childrenHeight() {
		if (this._childrenHeight === void 0) this._childrenHeight = this.getChildrenHeight();
		return this._childrenHeight;
	}
	get left() {
		return this.x - GetDisplayWidth(this) * this.originX;
	}
	set left(value) {
		this.x += value - this.left;
	}
	alignLeft(value) {
		this.left = value;
		return this;
	}
	get right() {
		return this.left + GetDisplayWidth(this);
	}
	set right(value) {
		this.x += value - this.right;
	}
	alignRight(value) {
		this.right = value;
		return this;
	}
	get centerX() {
		return this.left + GetDisplayWidth(this) / 2;
	}
	set centerX(value) {
		this.x += value - this.centerX;
	}
	alignCenterX(value) {
		this.centerX = value;
		return this;
	}
	get top() {
		return this.y - GetDisplayHeight(this) * this.originY;
	}
	set top(value) {
		this.y += value - this.top;
	}
	alignTop(value) {
		this.top = value;
		return this;
	}
	get bottom() {
		return this.top + GetDisplayHeight(this);
	}
	set bottom(value) {
		this.y += value - this.bottom;
	}
	alignBottom(value) {
		this.bottom = value;
		return this;
	}
	get centerY() {
		return this.top + GetDisplayHeight(this) / 2;
	}
	set centerY(value) {
		this.y += value - this.centerY;
	}
	alignCenterY(value) {
		this.centerY = value;
		return this;
	}
	get innerLeft() {
		return this.left + this.space.left * this.scaleX;
	}
	get innerRight() {
		return this.right - this.space.right * this.scaleX;
	}
	get innerTop() {
		return this.top + this.space.top * this.scaleY;
	}
	get innerBottom() {
		return this.bottom - this.space.bottom * this.scaleY;
	}
	get innerWidth() {
		return (this.width - this.space.left - this.space.right) * this.scaleX;
	}
	get innerHeight() {
		return (this.height - this.space.top - this.space.bottom) * this.scaleY;
	}
	get minInnerWidth() {
		var result = (this.minWidth - this.space.left - this.space.right) * this.scaleX;
		return Math.max(result, 0);
	}
	get minInnerHeight() {
		var result = (this.minHeight - this.space.top - this.space.bottom) * this.scaleY;
		return Math.max(result, 0);
	}
};
Object.assign(Base$3.prototype, methods$4);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/sizer/GetChildrenWidth.js
var GetChildrenWidth$1 = function(minimumMode) {
	if (this.rexSizer.hidden) return 0;
	if (minimumMode === void 0) minimumMode = true;
	var result = 0;
	var children = this.sizerChildren;
	var child, sizerConfig, proportion, padding, childWidth;
	var hasUnknownChildWidth = false;
	this.childrenProportion;
	if (this.orientation === 0) {
		var isFirstChild = true;
		for (var i = 0, cnt = children.length; i < cnt; i++) {
			child = children[i];
			if (!child.hasOwnProperty("rexSizer")) continue;
			sizerConfig = child.rexSizer;
			if (sizerConfig.hidden) continue;
			proportion = sizerConfig.proportion;
			if (proportion === 0 || minimumMode) {
				childWidth = this.getChildWidth(child);
				if (sizerConfig.fitRatio > 0 && !sizerConfig.resolved) childWidth = void 0;
				if (childWidth === void 0) {
					if (proportion !== 0 && !this.hasProportion0Child) childWidth = 0;
					else hasUnknownChildWidth = true;
				}
			} else childWidth = 0;
			if (hasUnknownChildWidth) continue;
			padding = child.rexSizer.padding;
			childWidth += (padding.left + padding.right) * this.scaleX;
			if (isFirstChild) isFirstChild = false;
			else childWidth += this.space.item * this.scaleX;
			result += childWidth;
		}
	} else for (var i = 0, cnt = children.length; i < cnt; i++) {
		child = children[i];
		if (!child.hasOwnProperty("rexSizer")) continue;
		sizerConfig = child.rexSizer;
		if (sizerConfig.hidden) continue;
		childWidth = this.getChildWidth(child);
		if (childWidth === void 0) hasUnknownChildWidth = true;
		if (hasUnknownChildWidth) continue;
		padding = sizerConfig.padding;
		childWidth += (padding.left + padding.right) * this.scaleX;
		result = Math.max(childWidth, result);
	}
	if (hasUnknownChildWidth) return;
	return result + (this.space.left + this.space.right) * this.scaleX;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/sizer/GetChildrenHeight.js
var GetChildrenHeight$1 = function(minimumMode) {
	if (this.rexSizer.hidden) return 0;
	if (minimumMode === void 0) minimumMode = true;
	var result = 0;
	var children = this.sizerChildren;
	var child, sizerConfig, proportion, padding, childHeight;
	var hasUnknownChildHeight = false;
	this.childrenProportion;
	if (this.orientation === 0) for (var i = 0, cnt = children.length; i < cnt; i++) {
		child = children[i];
		if (!child.hasOwnProperty("rexSizer")) continue;
		sizerConfig = child.rexSizer;
		if (sizerConfig.hidden) continue;
		childHeight = this.getChildHeight(child);
		if (childHeight === void 0) hasUnknownChildHeight = true;
		if (hasUnknownChildHeight) continue;
		padding = sizerConfig.padding;
		childHeight += (padding.top + padding.bottom) * this.scaleY;
		result = Math.max(childHeight, result);
	}
	else {
		var isFirstChild = true;
		for (var i = 0, cnt = children.length; i < cnt; i++) {
			child = children[i];
			if (!child.hasOwnProperty("rexSizer")) continue;
			sizerConfig = child.rexSizer;
			if (sizerConfig.hidden) continue;
			proportion = sizerConfig.proportion;
			if (proportion === 0 || minimumMode) {
				childHeight = this.getChildHeight(child);
				if (sizerConfig.fitRatio > 0 && !sizerConfig.resolved) childHeight = void 0;
				if (childHeight === void 0) {
					if (proportion !== 0 && !this.hasProportion0Child) childHeight = 0;
					else hasUnknownChildHeight = true;
				}
			} else childHeight = 0;
			if (hasUnknownChildHeight) continue;
			padding = sizerConfig.padding;
			childHeight += (padding.top + padding.bottom) * this.scaleY;
			if (isFirstChild) isFirstChild = false;
			else childHeight += this.space.item * this.scaleY;
			result += childHeight;
		}
	}
	if (hasUnknownChildHeight) return;
	return result + (this.space.top + this.space.bottom) * this.scaleY;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/sizer/GetExpandedChildWidth.js
var GetExpandedChildWidth$1 = function(child, parentWidth) {
	if (parentWidth === void 0) parentWidth = this.width * this.scaleX;
	var childWidth;
	var sizerConfig = child.rexSizer;
	if (this.orientation === 0) {
		if (sizerConfig.proportion > 0 && this.proportionLength > 0) childWidth = sizerConfig.proportion * this.proportionLength;
	} else if (sizerConfig.expand) {
		var space = this.space;
		var innerWidth = parentWidth - (space.left + space.right) * this.scaleX;
		var padding = sizerConfig.padding;
		childWidth = innerWidth - (padding.left + padding.right) * this.scaleX;
	}
	return childWidth;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/sizer/GetExpandedChildHeight.js
var GetExpandedChildHeight$1 = function(child, parentHeight) {
	if (parentHeight === void 0) parentHeight = this.height;
	var childHeight;
	var sizerConfig = child.rexSizer;
	if (this.orientation === 0) {
		if (sizerConfig.expand) {
			var space = this.space;
			var innerHeight = parentHeight - (space.top + space.bottom) * this.scaleY;
			var padding = sizerConfig.padding;
			childHeight = innerHeight - (padding.top + padding.bottom) * this.scaleY;
		}
	} else if (sizerConfig.proportion > 0 && this.proportionLength > 0) childHeight = sizerConfig.proportion * this.proportionLength;
	return childHeight;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/sizer/GetChildrenSizers.js
var GetChildrenSizers$1 = function(out) {
	if (out === void 0) out = [];
	var children = this.sizerChildren, child;
	for (var i = 0, cnt = children.length; i < cnt; i++) {
		child = children[i];
		if (child.isRexSizer) out.push(child);
	}
	return out;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/sizer/PreLayout.js
var PreLayout$1 = function() {
	this.hasRatioFitChild = false;
	var child, sizerConfig;
	var children = this.sizerChildren;
	for (var i = 0, cnt = children.length; i < cnt; i++) {
		child = children[i];
		sizerConfig = child.rexSizer;
		if (sizerConfig.hidden) continue;
		if (sizerConfig.fitRatio > 0) {
			ResizeGameObject(child, 0, 0);
			sizerConfig.resolved = false;
			this.hasRatioFitChild = true;
		}
	}
	this._childrenProportion = void 0;
	this.hasProportion0Child = false;
	this.proportionLength = void 0;
	PreLayout$2.call(this);
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/utils/CheckSize.js
var CheckSize = function(child, parent) {
	if (child.layoutWarnEnable) {
		if (child.width < child.childrenWidth) console.warn(`Layout width error: Parent=${parent.constructor.name}, Child=${child.constructor.name}`);
		if (child.height < child.childrenHeight) console.warn(`Layout height error: Parent=${parent.constructor.name}, Child=${child.constructor.name}`);
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/sizer/LayoutChildren.js
var Wrap$1 = __webpack_exports__Math.Wrap;
var LayoutChildren$1 = function() {
	var children = this.sizerChildren;
	var child, childConfig, padding;
	var startX = this.innerLeft, startY = this.innerTop;
	var innerWidth = this.innerWidth;
	var innerHeight = this.innerHeight;
	var itemX = startX, itemY = startY;
	var x, y, width, height, alignOffsetX, alignOffsetY;
	var childWidth, childHeight;
	var childIndex, startChildIndex = this.startChildIndex;
	for (var i = 0, cnt = children.length; i < cnt; i++) {
		if (startChildIndex === 0) childIndex = i;
		else childIndex = Wrap$1(i + startChildIndex, 0, cnt);
		if (this.rtl) childIndex = cnt - childIndex - 1;
		child = children[childIndex];
		if (child.rexSizer.hidden) continue;
		childConfig = child.rexSizer;
		padding = childConfig.padding;
		PreLayoutChild.call(this, child);
		if (child.isRexSpace) {
			childWidth = 0;
			childHeight = 0;
		} else {
			childWidth = this.getExpandedChildWidth(child);
			childHeight = this.getExpandedChildHeight(child);
		}
		if (child.isRexSizer) {
			child.runLayout(this, childWidth, childHeight);
			CheckSize(child, this);
		} else if (!childConfig.noResize) ResizeGameObject(child, childWidth, childHeight);
		if (childWidth === void 0) childWidth = GetDisplayWidth(child);
		if (childHeight === void 0) childHeight = GetDisplayHeight(child);
		if (this.orientation === 0) {
			x = itemX + padding.left * this.scaleX;
			if (childConfig.proportion === 0 || this.proportionLength === 0) width = childWidth;
			else width = childConfig.proportion * this.proportionLength;
			y = itemY + padding.top * this.scaleY;
			height = innerHeight - (padding.top + padding.bottom) * this.scaleY;
		} else {
			x = itemX + padding.left * this.scaleX;
			width = innerWidth - (padding.left + padding.right) * this.scaleX;
			y = itemY + padding.top * this.scaleY;
			if (childConfig.proportion === 0 || this.proportionLength === 0) height = childHeight;
			else height = childConfig.proportion * this.proportionLength;
		}
		if (childWidth === void 0) childWidth = GetDisplayWidth(child);
		if (childHeight === void 0) childHeight = GetDisplayHeight(child);
		alignOffsetX = (childConfig.alignOffsetX + childConfig.alignOffsetOriginX * childWidth) * this.scaleX;
		alignOffsetY = (childConfig.alignOffsetY + childConfig.alignOffsetOriginY * childHeight) * this.scaleY;
		LayoutChild.call(this, child, x, y, width, height, childConfig.align, alignOffsetX, alignOffsetY);
		if (this.orientation === 0) itemX += width + (padding.left + padding.right) * this.scaleX + this.space.item * this.scaleX;
		else itemY += height + (padding.top + padding.bottom) * this.scaleY + this.space.item * this.scaleY;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/sizer/ResolveWidth.js
var ResolveWidth$1 = function(width) {
	var width = ResolveWidth$3.call(this, width);
	if (width !== void 0 && this.orientation === 0 && this.proportionLength === void 0) {
		var remainder = width - this.childrenWidth;
		if (remainder > 0) {
			remainder = width - this.getChildrenWidth(false);
			this.proportionLength = remainder / this.childrenProportion;
		} else {
			this.proportionLength = 0;
			if (remainder < 0) {}
		}
	}
	return width;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/sizer/ResolveHeight.js
var ResolveHeight$1 = function(height) {
	var height = ResolveHeight$3.call(this, height);
	if (height !== void 0 && this.orientation === 1 && this.proportionLength === void 0) {
		var remainder = height - this.childrenHeight;
		if (remainder > 0) {
			remainder = height - this.getChildrenHeight(false);
			this.proportionLength = remainder / this.childrenProportion;
		} else {
			this.proportionLength = 0;
			if (remainder < 0) {}
		}
	}
	return height;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/sizer/HasWidthWrap.js
var HasWidthWrap = function() {
	if (this.hasRatioFitChild && this.orientation === 1) return true;
	return HasWidthWrap$1.call(this);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/sizer/ExpandFitRatioChildren.js
var ExpandFitRatioChildren = function(width, height) {
	if (!this.hasRatioFitChild) return;
	var innerHeight;
	if (this.orientation === 0) innerHeight = height - (this.getInnerPadding("top") + this.getInnerPadding("bottom")) * this.scaleY;
	else width - (this.getInnerPadding("left") + this.getInnerPadding("right")) * this.scaleX;
	var child, childConfig;
	var childWidth, childHeight;
	var children = this.sizerChildren;
	for (var i = 0, cnt = children.length; i < cnt; i++) {
		var child = children[i];
		var childConfig = child.rexSizer;
		if (childConfig.hidden) continue;
		var fitRatio = childConfig.fitRatio;
		if (!fitRatio) continue;
		if (this.orientation === 0) {
			childHeight = innerHeight - (this.getChildOuterPadding(child, "top") + this.getChildOuterPadding(child, "bottom")) * this.scaleY;
			childWidth = childHeight * fitRatio;
		} else {
			childWidth = innerHeight - (this.getChildOuterPadding(child, "top") + this.getChildOuterPadding(child, "bottom")) * this.scaleX;
			childHeight = childWidth / fitRatio;
		}
		if (!childConfig.noResize) ResizeGameObject(child, childWidth, childHeight);
		if (child.isRexSizer) child.setMinSize(childWidth, childHeight);
		childConfig.resolved = true;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/sizer/RunWidthWrap.js
var RunWidthWrap$1 = function(width) {
	if (this.wrapResult) return;
	if (this.orientation === 1) ExpandFitRatioChildren.call(this, width, void 0);
	RunWidthWrap$2.call(this, width);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/sizer/HasHeightWrap.js
var HasHeightWrap = function() {
	if (this.hasRatioFitChild && this.orientation === 0) return true;
	return HasHeightWrap$1.call(this);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/sizer/RunHeightWrap.js
var RunHeightWrap$1 = function(height) {
	if (this.wrapResult) return;
	if (this.orientation === 0) ExpandFitRatioChildren.call(this, void 0, height);
	RunHeightWrap$2.call(this, height);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/space/Space.js
var Zone$1 = __webpack_exports__GameObjects.Zone;
var Space$1 = class extends Zone$1 {
	constructor(scene) {
		super(scene, 0, 0, 1, 1);
		this.isRexSpace = true;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/sizer/GetNearestChildIndex.js
var GetNearestChildIndex = function(x, y) {
	var children = this.sizerChildren;
	if (children.length === 0) return -1;
	var nearestIndex = -1, minDistance = Infinity;
	for (var i = 0, cnt = children.length; i < cnt; i++) {
		var child = children[i];
		var distance;
		if (this.orientation === 0) distance = Math.abs(child.left - x);
		else distance = Math.abs(child.top - y);
		if (minDistance > distance) {
			minDistance = distance;
			nearestIndex = i;
		}
	}
	var child = children[children.length - 1];
	var distance;
	if (this.orientation === 0) distance = Math.abs(child.right - x);
	else distance = Math.abs(child.bottom - y);
	if (minDistance > distance) {
		minDistance = distance;
		nearestIndex = i + 1;
	}
	return nearestIndex;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/sizer/AddChildMethods.js
var IsPlainObject$12 = __webpack_exports__Utils.Objects.IsPlainObject;
var GetValue$47 = __webpack_exports__Utils.Objects.GetValue;
var ALIGN_CENTER$1 = __webpack_exports__Display.Align.CENTER;
var PROPORTIONMODE = {
	min: 0,
	full: -1
};
var Add$2 = function(gameObject, proportion, align, paddingConfig, expand, childKey, index, minWidth, minHeight, fitRatio) {
	var offsetX, offsetY;
	var offsetOriginX, offsetOriginY;
	AddChild$2.call(this, gameObject);
	var isRexSpace = gameObject.isRexSpace;
	var proportionType = typeof proportion;
	if (proportion === null) return this;
	else if (proportionType === "number") {} else if (proportionType === "string") proportion = PROPORTIONMODE[proportion];
	else if (IsPlainObject$12(proportion)) {
		var config = proportion;
		proportion = GetValue$47(config, "proportion", void 0);
		align = GetValue$47(config, "align", ALIGN_CENTER$1);
		paddingConfig = GetValue$47(config, "padding", 0);
		expand = GetValue$47(config, "expand", false);
		childKey = GetValue$47(config, "key", void 0);
		index = GetValue$47(config, "index", void 0);
		if (!gameObject.isRexSizer) {
			minWidth = GetValue$47(config, "minWidth", void 0);
			minHeight = GetValue$47(config, "minHeight", void 0);
		}
		fitRatio = GetValue$47(config, "fitRatio", 0);
		offsetX = GetValue$47(config, "offsetX", 0);
		offsetY = GetValue$47(config, "offsetY", 0);
		offsetOriginX = GetValue$47(config, "offsetOriginX", 0);
		offsetOriginY = GetValue$47(config, "offsetOriginY", 0);
	}
	if (typeof align === "string") align = AlignConst_default[align];
	if (proportion === void 0) proportion = isRexSpace ? 1 : 0;
	if (align === void 0) align = ALIGN_CENTER$1;
	if (paddingConfig === void 0) paddingConfig = 0;
	if (expand === void 0) expand = false;
	if (minWidth === void 0) {
		if (isRexSpace) minWidth = 0;
		else if (!gameObject.isRexSizer) minWidth = gameObject._minWidth;
	}
	if (minHeight === void 0) {
		if (isRexSpace) minHeight = 0;
		else if (!gameObject.isRexSizer) minHeight = gameObject._minHeight;
	}
	if (fitRatio === void 0 || fitRatio === false) fitRatio = 0;
	else if (fitRatio === true) fitRatio = GetDisplayWidth(gameObject) / GetDisplayHeight(gameObject);
	if (offsetX === void 0) offsetX = 0;
	if (offsetY === void 0) offsetY = 0;
	if (offsetOriginX === void 0) offsetOriginX = 0;
	if (offsetOriginY === void 0) offsetOriginY = 0;
	var config = this.getSizerConfig(gameObject);
	config.proportion = proportion;
	config.align = align;
	config.padding = GetBoundsConfig_default(paddingConfig);
	config.expand = expand;
	config.fitRatio = proportion === 0 ? fitRatio : 0;
	config.alignOffsetX = offsetX;
	config.alignOffsetY = offsetY;
	config.alignOffsetOriginX = offsetOriginX;
	config.alignOffsetOriginY = offsetOriginY;
	if (index === void 0 || index >= this.sizerChildren.length) this.sizerChildren.push(gameObject);
	else this.sizerChildren.splice(index, 0, gameObject);
	if (!gameObject.isRexSizer) {
		if (proportion > 0) {
			if (this.orientation === 0) gameObject.minWidth = minWidth === void 0 ? GetDisplayWidth(gameObject) : minWidth;
			else gameObject.minHeight = minHeight === void 0 ? GetDisplayHeight(gameObject) : minHeight;
		}
		if (expand) {
			if (this.orientation === 0) gameObject.minHeight = minHeight;
			else gameObject.minWidth = minWidth;
		}
	}
	if (childKey !== void 0) this.addChildrenMap(childKey, gameObject);
	return this;
};
var AddChildMethods_default$1 = {
	add: Add$2,
	addSpace(proportion) {
		this.insertSpace(void 0, proportion);
		return this;
	},
	insertSpace(index, proportion) {
		if (proportion === void 0) proportion = 1;
		Add$2.call(this, new Space$1(this.scene), {
			proportion,
			minWidth: 0,
			minHeight: 0,
			index
		});
		return this;
	},
	insert(index, gameObject, proportion, align, paddingConfig, expand, childKey, minSize) {
		if (IsPlainObject$12(proportion)) proportion.index = index;
		Add$2.call(this, gameObject, proportion, align, paddingConfig, expand, childKey, index, minSize);
		return this;
	},
	insertAtPosition(x, y, gameObject, proportion, align, paddingConfig, expand, childKey, minSize) {
		var index = GetNearestChildIndex.call(this, x, y);
		if (index === -1) index = void 0;
		this.insert(index, gameObject, proportion, align, paddingConfig, expand, childKey, minSize);
		return this;
	},
	insertAfter(baseGameObject, gameObject, proportion, align, paddingConfig, expand, childKey, minSize) {
		var index = this.sizerChildren.indexOf(baseGameObject);
		if (index === -1) index = this.sizerChildren.length - 1;
		this.insert(index + 1, gameObject, proportion, align, paddingConfig, expand, childKey, minSize);
		return this;
	},
	insertBefore(baseGameObject, gameObject, proportion, align, paddingConfig, expand, childKey, minSize) {
		var index = this.sizerChildren.indexOf(baseGameObject);
		if (index === -1) index = this.sizerChildren.length - 1;
		this.insert(index, gameObject, proportion, align, paddingConfig, expand, childKey, minSize);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/utils/ClearChildren.js
var ContainerClear = Container_default.prototype.clear;
var ClearChildren = function(destroyChild) {
	if (this.backgroundChildren) this.backgroundChildren.length = 0;
	var fireRemoveEvent = !destroyChild && this.sizerEventsEnable;
	var children;
	if (fireRemoveEvent) children = this.getChildren([]);
	ContainerClear.call(this, destroyChild);
	if (fireRemoveEvent) {
		var gameObject;
		for (var i = 0, cnt = children.length; i < cnt; i++) {
			gameObject = children[i];
			gameObject.emit("sizer.remove", gameObject, this);
			this.emit("remove", gameObject, this);
		}
	}
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/sizer/RemoveChildMethods.js
var RemoveItem$4 = __webpack_exports__Utils.Array.Remove;
var RemoveChildMethods_default$1 = {
	remove(gameObject, destroyChild) {
		if (this.getParentSizer(gameObject) !== this) return this;
		RemoveItem$4(this.sizerChildren, gameObject);
		RemoveChild$1.call(this, gameObject, destroyChild);
		return this;
	},
	removeAll(destroyChild) {
		for (var i = this.sizerChildren.length - 1; i >= 0; i--) this.remove(this.sizerChildren[i], destroyChild);
		return this;
	},
	clear(destroyChild) {
		this.sizerChildren.length = 0;
		ClearChildren.call(this, destroyChild);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/sizer/AlignMethods.js
var AlignMethods_default = {
	getChildAlign(gameObject) {
		return this.getSizerConfig(gameObject).align;
	},
	setChildAlign(gameObject, align) {
		if (typeof align === "string") align = AlignConst_default[align];
		this.getSizerConfig(gameObject).align = align;
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/sizer/ProportionMethods.js
var ProportionMethods_default = {
	getChildProportion(gameObject) {
		return this.getSizerConfig(gameObject).proportion;
	},
	setChildProportion(gameObject, proportion) {
		this.getSizerConfig(gameObject).proportion = proportion;
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/sizer/ExpandMethods.js
var ExpandMethods_default = {
	getChildExpand(gameObject) {
		return this.getSizerConfig(gameObject).expand;
	},
	setChildExpand(gameObject, expand) {
		this.getSizerConfig(gameObject).expand = expand;
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/sizer/SetChildrenAlignMode.js
var SetChildrenAlignMode = function(mode) {
	if (mode === void 0) mode = "left";
	var children = this.sizerChildren;
	var firstChild = children[0];
	var isFirstChildASpace = firstChild && firstChild.isRexSpace;
	if (mode === "right" || mode === "bottom" || mode === "center") {
		if (!isFirstChildASpace) this.insertSpace(0);
	} else if (isFirstChildASpace) this.remove(firstChild, true);
	var lastChildIndex = children.length - 1;
	var lastChild = children[lastChildIndex];
	var isLastChildASpace = lastChild && lastChild.isRexSpace;
	if (mode === "center") {
		if (!isLastChildASpace) this.insertSpace(lastChildIndex + 1);
	} else if (isLastChildASpace) this.remove(lastChild, true);
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/basesizer/utils/SortChildrenMethods.js
var SortChildrenMethods_default = {
	sortChildren(callback) {
		this.sizerChildren.sort(callback);
		return this;
	},
	sortChildrenByData(key, descending) {
		this.sizerChildren.sort(function(childA, childB) {
			var valueA = childA.getData(key);
			var valueB = childB.getData(key);
			if (descending) return valueB - valueA;
			else return valueA - valueB;
		});
		return this;
	},
	sortChildrenByProperty(key, descending) {
		this.sizerChildren.sort(function(childA, childB) {
			var valueA = childA[key];
			var valueB = childB[key];
			if (descending) return valueB - valueA;
			else return valueA - valueB;
		});
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/sizer/Methods.js
var methods$3 = {
	getChildrenWidth: GetChildrenWidth$1,
	getChildrenHeight: GetChildrenHeight$1,
	getExpandedChildWidth: GetExpandedChildWidth$1,
	getExpandedChildHeight: GetExpandedChildHeight$1,
	getChildrenSizers: GetChildrenSizers$1,
	preLayout: PreLayout$1,
	layoutChildren: LayoutChildren$1,
	resolveWidth: ResolveWidth$1,
	resolveHeight: ResolveHeight$1,
	hasWidthWrap: HasWidthWrap,
	runWidthWrap: RunWidthWrap$1,
	hasHeightWrap: HasHeightWrap,
	runHeightWrap: RunHeightWrap$1,
	setChildrenAlignMode: SetChildrenAlignMode
};
Object.assign(methods$3, AddChildMethods_default$1, RemoveChildMethods_default$1, AlignMethods_default, ProportionMethods_default, ExpandMethods_default, SortChildrenMethods_default);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/sizer/GetChildrenProportion.js
var GetChildrenProportion = function() {
	var result = 0;
	var children = this.sizerChildren;
	var child, proportion;
	for (var i = 0, cnt = children.length; i < cnt; i++) {
		child = children[i];
		if (child.rexSizer.hidden) continue;
		proportion = child.rexSizer.proportion;
		if (proportion > 0) result += proportion;
		else if (proportion === 0) this.hasProportion0Child = true;
	}
	return result;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/orientation/GetOrientationMode.js
var OrientationMode = {
	x: 0,
	h: 0,
	horizontal: 0,
	"left-to-right": 0,
	y: 1,
	v: 1,
	vertical: 1,
	"top-to-bottom": 1
};
var GetOrientationMode = function(orientation) {
	if (typeof orientation === "string") orientation = OrientationMode[orientation];
	return orientation;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/GetOrientationMode.js
var GetOrientationMode_default = GetOrientationMode;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/sizer/Sizer.js
var IsPlainObject$11 = __webpack_exports__Utils.Objects.IsPlainObject;
var GetValue$46 = __webpack_exports__Utils.Objects.GetValue;
var Sizer = class extends Base$3 {
	constructor(scene, x, y, minWidth, minHeight, orientation, config) {
		if (IsPlainObject$11(x)) {
			config = x;
			x = GetValue$46(config, "x", 0);
			y = GetValue$46(config, "y", 0);
			minWidth = GetValue$46(config, "width", void 0);
			minHeight = GetValue$46(config, "height", void 0);
			orientation = GetValue$46(config, "orientation", 0);
		} else if (IsPlainObject$11(minWidth)) {
			config = minWidth;
			minWidth = GetValue$46(config, "width", void 0);
			minHeight = GetValue$46(config, "height", void 0);
			orientation = GetValue$46(config, "orientation", 0);
		} else if (IsPlainObject$11(orientation)) {
			config = orientation;
			orientation = GetValue$46(config, "orientation", 0);
		}
		if (orientation === void 0) orientation = 0;
		super(scene, x, y, minWidth, minHeight, config);
		this.type = "rexSizer";
		this.sizerChildren = [];
		this.setOrientation(orientation);
		this.setItemSpacing(GetValue$46(config, "space.item", 0));
		this.setStartChildIndex(GetValue$46(config, "startChildIndex", 0));
		this.setRTL(GetValue$46(config, "rtl", false));
		this.addChildrenMap("items", this.sizerChildren);
	}
	setOrientation(orientation) {
		this.orientation = GetOrientationMode_default(orientation);
		return this;
	}
	setItemSpacing(space) {
		this.space.item = space;
		return this;
	}
	setStartChildIndex(index) {
		this.startChildIndex = index;
		return this;
	}
	setRTL(enable) {
		if (enable === void 0) enable = true;
		this.rtl = enable;
		return this;
	}
	get childrenProportion() {
		if (this._childrenProportion === void 0) this._childrenProportion = GetChildrenProportion.call(this);
		return this._childrenProportion;
	}
};
Object.assign(Sizer.prototype, methods$3);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/scrollable/methods/AddHeader.js
var AddHeader = function(header, space, align, expand) {
	var currentHeader = this.childrenMap.header;
	if (currentHeader) this.remove(currentHeader, true);
	var padding;
	if (this.orientation === 1) padding = { bottom: space };
	else padding = { right: space };
	if (expand === void 0) expand = true;
	this.insertBefore(this.childrenMap.scrollableSizer, header, {
		proportion: 0,
		align,
		padding,
		expand
	});
	this.addChildrenMap("header", header);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/scrollable/methods/AddFooter.js
var AddFooter = function(footer, space, align, expand) {
	var currentFooter = this.childrenMap.footer;
	if (currentFooter) this.remove(currentFooter, true);
	var padding;
	if (this.orientation === 1) padding = { top: space };
	else padding = { left: space };
	if (expand === void 0) expand = true;
	this.insertAfter(this.childrenMap.scrollableSizer, footer, {
		proportion: 0,
		align,
		padding,
		expand
	});
	this.addChildrenMap("footer", footer);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/scrollable/methods/ResizeController.js
var ResizeController = function() {
	switch (this.scrollMode) {
		case 0:
		case 1:
			SetControllerBounds.call(this);
			this.updateController();
			HideUnscrollableSlider.call(this);
			AdaptThumbSize.call(this);
			break;
		default:
			SetControllerBounds.call(this, "y");
			SetControllerBounds.call(this, "x");
			this.updateController();
			HideUnscrollableSlider.call(this, "y");
			HideUnscrollableSlider.call(this, "x");
			AdaptThumbSize.call(this, "y");
			AdaptThumbSize.call(this, "x");
	}
	return this;
};
var SetControllerBounds = function(axis) {
	var bound0, bound1;
	var scroller, slider;
	switch (this.scrollMode) {
		case 0:
		case 1:
			bound0 = this.topChildOY;
			bound1 = this.bottomChildOY;
			scroller = this.childrenMap.scroller;
			slider = this.childrenMap.slider;
			axis = this.scrollMode === 0 ? "Y" : "X";
			break;
		default:
			axis = axis.toUpperCase();
			if (axis === "Y") {
				bound0 = this.topChildOY;
				bound1 = this.bottomChildOY;
			} else {
				bound0 = this.leftChildOX;
				bound1 = this.rightChildOX;
			}
			scroller = this.childrenMap[`scroller${axis}`];
			slider = this.childrenMap[`slider${axis}`];
	}
	var scale = axis === "Y" ? this.scaleY : this.scaleX;
	bound1 *= scale;
	if (scroller) scroller.setBounds(bound0, bound1);
	if (slider) {
		slider.setEnable(bound0 !== bound1);
		if (slider.tickLength) slider.setTick(slider.tickLength, bound0, bound1);
	}
};
var HideUnscrollableSlider = function(axis) {
	switch (this.scrollMode) {
		case 0:
		case 1:
			var slider = this.childrenMap.slider;
			if (slider && this.hideUnscrollableSlider) this.setChildVisible(slider, this.isOverflow);
			var scroller = this.childrenMap.scroller;
			if (scroller && this.disableUnscrollableDrag) scroller.setEnable(this.isOverflow);
			break;
		default:
			axis = axis.toUpperCase();
			var isOverflow = this[`isOverflow${axis}`];
			var slider = this.childrenMap[`slider${axis}`];
			var hideUnscrollableSlider = this[`hideUnscrollableSlider${axis}`];
			if (slider && hideUnscrollableSlider) this.setChildVisible(slider, isOverflow);
			var scroller = this.childrenMap.scroller;
			var disableUnscrollableDrag = this[`disableUnscrollableDrag${axis}`];
			if (scroller && disableUnscrollableDrag) scroller.setEnable(isOverflow);
	}
};
var AdaptThumbSize = function(axis) {
	switch (this.scrollMode) {
		case 0:
		case 1:
			if (!this.adaptThumbSizeMode) return;
			var slider = this.childrenMap.slider;
			if (!slider) return;
			var ratio = Math.min(this.childVisibleHeight / this.childHeight, 1);
			var track = slider.childrenMap.track;
			var thumb = slider.childrenMap.thumb;
			var minThumbSize = this.minThumbSize;
			if (this.scrollMode === 0) {
				var newHeight = track.displayHeight * ratio;
				if (minThumbSize !== void 0 && newHeight < minThumbSize) newHeight = minThumbSize;
				ResizeGameObject(thumb, void 0, newHeight);
			} else {
				var newWidth = track.displayWidth * ratio;
				if (minThumbSize !== void 0 && newWidth < minThumbSize) newWidth = minThumbSize;
				ResizeGameObject(thumb, newWidth, void 0);
			}
			LayoutSlider(slider);
			break;
		default:
			axis = axis.toUpperCase();
			if (!this[`adaptThumb${axis}SizeMode`]) return;
			var slider = this.childrenMap[`slider${axis}`];
			if (!slider) return;
			var track = slider.childrenMap.track;
			var thumb = slider.childrenMap.thumb;
			var minThumbSize = this[`minThumb${axis}Size`];
			if (axis === "Y") {
				var ratio = Math.min(this.childVisibleHeight / this.childHeight, 1);
				var newHeight = track.displayHeight * ratio;
				if (minThumbSize !== void 0 && newHeight < minThumbSize) newHeight = minThumbSize;
				ResizeGameObject(thumb, void 0, newHeight);
			} else {
				var ratio = Math.min(this.childVisibleWidth / this.childWidth, 1);
				var newWidth = track.displayWidth * ratio;
				if (minThumbSize !== void 0 && newWidth < minThumbSize) newWidth = minThumbSize;
				ResizeGameObject(thumb, newWidth, void 0);
			}
			LayoutSlider(slider);
	}
};
var LayoutSlider = function(slider) {
	var minWidthSave = slider.minWidth;
	var minHeightSave = slider.minHeight;
	slider.minWidth = slider.width;
	slider.minHeight = slider.height;
	slider.layout();
	slider.minWidth = minWidthSave;
	slider.minHeight = minHeightSave;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/scrollable/methods/UpdateController.js
var UpdateController = function() {
	switch (this.scrollMode) {
		case 0:
		case 1:
			var scroller = this.childrenMap.scroller;
			var slider = this.childrenMap.slider;
			if (scroller) scroller.setValue(this.childOY);
			if (slider) slider.setValue(this.t);
			break;
		default:
			var scrollerY = this.childrenMap.scrollerY;
			var sliderY = this.childrenMap.sliderY;
			var scrollerX = this.childrenMap.scrollerX;
			var sliderX = this.childrenMap.sliderX;
			if (scrollerY) scrollerY.setValue(this.childOY);
			if (sliderY) sliderY.setValue(this.t);
			if (scrollerX) scrollerX.setValue(this.childOX);
			if (sliderX) sliderX.setValue(this.s);
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/scrollable/methods/ChildPositionMethods.js
var Clamp$5 = __webpack_exports__Math.Clamp;
var ChildPositionMethods_default = {
	setChildOY(value, clamp) {
		if (clamp === void 0) clamp = false;
		if (clamp) value = Clamp$5(value, this.bottomChildOY, this.topChildOY);
		this.childOY = value;
		return this;
	},
	addChildOY(inc, clamp) {
		this.setChildOY(this.childOY + inc, clamp);
		return this;
	},
	setT(value, clamp) {
		if (clamp === void 0) clamp = false;
		if (clamp) value = Clamp$5(value, 0, 1);
		this.t = value;
		return this;
	},
	addT(inc, clamp) {
		this.setT(this.t + inc, clamp);
		return this;
	},
	scrollToTop() {
		this.t = 0;
		return this;
	},
	scrollToBottom() {
		this.t = 1;
		if (this.t === 0) return this;
		do
			this.t = 1;
		while (this.t !== 1);
		return this;
	},
	setChildOX(value, clamp) {
		if (clamp === void 0) clamp = false;
		if (clamp) value = Clamp$5(value, this.leftChildOX, this.rightChildOX);
		this.childOX = value;
		return this;
	},
	addChildOX(inc, clamp) {
		this.setChildOX(this.childOX + inc, clamp);
		return this;
	},
	setS(value, clamp) {
		if (clamp === void 0) clamp = false;
		if (clamp) value = Clamp$5(value, 0, 1);
		this.s = value;
		return this;
	},
	addS(inc, clamp) {
		this.setS(this.s + inc, clamp);
		return this;
	},
	scrollToLeft() {
		this.s = 0;
		return this;
	},
	scrollToRight() {
		this.s = 1;
		if (this.s === 0) return this;
		do
			this.s = 1;
		while (this.s !== 1);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/scrollable/methods/Methods.js
var Methods$7 = {
	addHeader: AddHeader,
	addFooter: AddFooter,
	resizeController: ResizeController,
	updateController: UpdateController
};
Object.assign(Methods$7, ChildPositionMethods_default);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/ScrollModeConst.js
var ScrollModeConst_default = {
	v: 0,
	vertical: 0,
	y: 0,
	h: 1,
	horizontal: 1,
	x: 1,
	xy: 2,
	vh: 2
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/GetScrollMode.js
var GetScrollMode = function(config, key) {
	if (key === void 0) key = "scrollMode";
	if (!config.hasOwnProperty(key)) config[key] = GetDefaultScrollMode(config);
	var scrollMode = config[key];
	if (typeof scrollMode === "string") scrollMode = ScrollModeConst_default[scrollMode];
	return scrollMode;
};
var GetDefaultScrollMode = function(config) {
	var hasSliderY = !!config.sliderY || !!config.scrollerY;
	var hasSliderX = !!config.sliderX || !!config.scrollerX;
	var scrollMode;
	if (hasSliderY && hasSliderX) scrollMode = 2;
	else if (hasSliderY) scrollMode = 0;
	else if (hasSliderX) scrollMode = 1;
	else scrollMode = 0;
	return scrollMode;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/math/Sum.js
var Sum = function() {
	return Array.prototype.reduce.call(arguments, Add$1, 0);
};
var Add$1 = function(a, b) {
	return a + b;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/gridsizer/GetChildrenWidth.js
var GetChildrenWidth = function(minimumMode) {
	if (this.rexSizer.hidden) return 0;
	if (minimumMode === void 0) minimumMode = true;
	var result = 0, columnWidth;
	var children = this.sizerChildren;
	var child, padding, childWidth, proportion;
	var hasUnknownChildWidth = false;
	this.totalColumnProportions;
	for (var i = 0; i < this.columnCount; i++) {
		proportion = this.columnProportions[i];
		columnWidth = 0;
		if (proportion === 0 || minimumMode) {
			for (var j = 0; j < this.rowCount; j++) {
				child = children[j * this.columnCount + i];
				if (!child) continue;
				if (child.rexSizer.hidden) continue;
				childWidth = this.getChildWidth(child);
				if (childWidth === void 0) {
					if (proportion !== 0 && !this.hasColumnProportion0Child) childWidth = 0;
					else hasUnknownChildWidth = true;
				}
				if (hasUnknownChildWidth) continue;
				padding = child.rexSizer.padding;
				childWidth += (padding.left + padding.right) * this.scaleX;
				columnWidth = Math.max(columnWidth, childWidth);
			}
			if (!hasUnknownChildWidth) result += columnWidth;
		}
		if (!hasUnknownChildWidth) {
			if (minimumMode) this.columnWidth[i] = columnWidth;
		}
	}
	if (hasUnknownChildWidth) return;
	var indentLeft = Math.max(this.space.indentLeftOdd, this.space.indentLeftEven);
	var totalSpace = Sum(this.space.left, indentLeft, ...this.space.column, this.space.right);
	return result + totalSpace * this.scaleX;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/gridsizer/GetChildrenHeight.js
var GetChildrenHeight = function(minimumMode) {
	if (this.rexSizer.hidden) return 0;
	if (minimumMode === void 0) minimumMode = true;
	var result = 0, rowHeight;
	var children = this.sizerChildren;
	var child, padding, childHeight, proportion;
	var hasUnknownChildHeight = false;
	this.totalRowProportions;
	for (var i = 0; i < this.rowCount; i++) {
		proportion = this.rowProportions[i];
		rowHeight = 0;
		if (proportion === 0 || minimumMode) {
			for (var j = 0; j < this.columnCount; j++) {
				child = children[i * this.columnCount + j];
				if (!child) continue;
				if (child.rexSizer.hidden) continue;
				childHeight = this.getChildHeight(child);
				if (childHeight === void 0) {
					if (proportion !== 0 && !this.hasRowProportion0Child) childHeight = 0;
					else hasUnknownChildHeight = true;
				}
				if (hasUnknownChildHeight) continue;
				padding = child.rexSizer.padding;
				childHeight += (padding.top + padding.bottom) * this.scaleY;
				rowHeight = Math.max(rowHeight, childHeight);
			}
			if (!hasUnknownChildHeight) result += rowHeight;
		}
		if (!hasUnknownChildHeight) {
			if (minimumMode) this.rowHeight[i] = rowHeight;
		}
	}
	if (hasUnknownChildHeight) return;
	var indentTop = Math.max(this.space.indentTopOdd, this.space.indentTopEven);
	var totalSpace = Sum(this.space.top, indentTop, ...this.space.row, this.space.bottom);
	return result + totalSpace * this.scaleY;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/gridsizer/GetExpandedChildWidth.js
var GetExpandedChildWidth = function(child, colWidth) {
	var childWidth;
	var childConfig = child.rexSizer;
	if (childConfig.expandWidth) {
		var padding = childConfig.padding;
		childWidth = colWidth - (padding.left + padding.right) * this.scaleX;
	}
	return childWidth;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/gridsizer/GetExpandedChildHeight.js
var GetExpandedChildHeight = function(child, rowHeight) {
	var childHeight;
	var childConfig = child.rexSizer;
	if (childConfig.expandHeight) {
		var padding = childConfig.padding;
		childHeight = rowHeight - (padding.top + padding.bottom) * this.scaleY;
	}
	return childHeight;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/gridsizer/GetChildrenSizers.js
var GetChildrenSizers = function(out) {
	if (out === void 0) out = [];
	var children = this.sizerChildren, child;
	for (var i = 0, cnt = children.length; i < cnt; i++) {
		child = children[i];
		if (child && child.isRexSizer) out.push(child);
	}
	return out;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/gridsizer/PreLayout.js
var PreLayout = function() {
	this._totalColumnProportions = void 0;
	this._totalRowProportions = void 0;
	this.hasColumnProportion0Child = false;
	this.hasRowProportion0Child = false;
	this.proportionWidthLength = void 0;
	this.proportionHeightLength = void 0;
	PreLayout$2.call(this);
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/gridsizer/LayoutChildren.js
var LayoutChildren = function() {
	var child, childConfig, padding;
	var startX = this.innerLeft, startY = this.innerTop;
	var itemX, itemY = startY;
	var x, y, width, height, alignOffsetX, alignOffsetY;
	var childWidth, childHeight;
	var colWidth, rowHeight;
	var indentLeft, indentTop;
	for (var rowIndex = 0; rowIndex < this.rowCount; rowIndex++) {
		rowHeight = this.getRowHeight(rowIndex);
		indentLeft = rowIndex % 2 ? this.space.indentLeftEven : this.space.indentLeftOdd;
		itemX = startX + indentLeft * this.scaleX;
		for (var columnIndex = 0; columnIndex < this.columnCount; columnIndex++) {
			colWidth = this.getColumnWidth(columnIndex);
			child = this.getChildAt(columnIndex, rowIndex);
			if (!child || child.rexSizer.hidden) {
				itemX += colWidth + this.space.column[columnIndex] * this.scaleX;
				continue;
			}
			PreLayoutChild.call(this, child);
			childConfig = child.rexSizer;
			childWidth = this.getExpandedChildWidth(child, colWidth);
			childHeight = this.getExpandedChildHeight(child, rowHeight);
			if (child.isRexSizer) {
				child.runLayout(this, childWidth, childHeight);
				CheckSize(child, this);
			} else if (!childConfig.noResize) ResizeGameObject(child, childWidth, childHeight);
			padding = childConfig.padding;
			x = itemX + padding.left * this.scaleX;
			width = colWidth - (padding.left + padding.right) * this.scaleX;
			indentTop = columnIndex % 2 ? this.space.indentTopEven : this.space.indentTopOdd;
			y = itemY + indentTop * this.scaleY + padding.top * this.scaleY;
			height = rowHeight - (padding.top + padding.bottom) * this.scaleY;
			if (childWidth === void 0) childWidth = GetDisplayWidth(child);
			if (childHeight === void 0) childHeight = GetDisplayHeight(child);
			alignOffsetX = (childConfig.alignOffsetX + childConfig.alignOffsetOriginX * childWidth) * this.scaleX;
			alignOffsetY = (childConfig.alignOffsetY + childConfig.alignOffsetOriginY * childHeight) * this.scaleY;
			LayoutChild.call(this, child, x, y, width, height, childConfig.align, alignOffsetX, alignOffsetY);
			itemX += colWidth + this.space.column[columnIndex] * this.scaleX;
		}
		itemY += rowHeight + this.space.row[rowIndex] * this.scaleY;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/gridsizer/ResolveWidth.js
var ResolveWidth = function(width) {
	var width = ResolveWidth$3.call(this, width);
	if (width !== void 0 && this.proportionWidthLength === void 0) {
		var totalColumnProportions = this.totalColumnProportions;
		if (totalColumnProportions > 0) {
			var remainder = width - this.getChildrenWidth(false);
			if (remainder >= 0) this.proportionWidthLength = remainder / totalColumnProportions;
		} else this.proportionWidthLength = 0;
	}
	return width;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/gridsizer/ResolveHeight.js
var ResolveHeight = function(height) {
	var height = ResolveHeight$3.call(this, height);
	if (height !== void 0 && this.proportionHeightLength === void 0) {
		var totalRowProportions = this.totalRowProportions;
		if (totalRowProportions > 0) {
			var remainder = height - this.getChildrenHeight(false);
			if (remainder >= 0) this.proportionHeightLength = remainder / totalRowProportions;
		} else this.proportionHeightLength = 0;
	}
	return height;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/gridsizer/ResolveChildrenWidth.js
var ResolveChildrenWidth = function(parentWidth) {
	var child, expandedChildWidth, childWidth;
	var colWidth;
	for (var i in this.sizerChildren) {
		child = this.sizerChildren[i];
		if (child && child.isRexSizer && !child.ignoreLayout) {
			colWidth = this.getColumnWidth(parseInt(i) % this.columnCount);
			expandedChildWidth = this.getExpandedChildWidth(child, colWidth);
			childWidth = child.resolveWidth(expandedChildWidth);
			if (childWidth === void 0) childWidth = expandedChildWidth;
			child.resolveChildrenWidth(childWidth);
		}
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/gridsizer/ResolveChildrenHeight.js
var ResolveChildrenHeight = function(parentHeight) {
	var child, expandedChildHeight, childHeight;
	var rowHeight;
	for (var i in this.sizerChildren) {
		child = this.sizerChildren[i];
		if (child && child.isRexSizer && !child.ignoreLayout) {
			rowHeight = this.getRowHeight(Math.floor(parseInt(i) / this.rowCount));
			expandedChildHeight = this.getExpandedChildHeight(child, rowHeight);
			childHeight = child.resolveHeight(expandedChildHeight);
			if (childHeight === void 0) childHeight = expandedChildHeight;
			child.resolveChildrenHeight(childHeight);
		}
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/gridsizer/RunWidthWrap.js
var RunWidthWrap = function(width) {
	var child, expandedChildWidth, childWidth;
	var colWidth;
	for (var i in this.sizerChildren) {
		child = this.sizerChildren[i];
		if (!child || child.isRexSizer && child.ignoreLayout || !child.runWidthWrap) continue;
		colWidth = this.getColumnWidth(parseInt(i) % this.columnCount);
		expandedChildWidth = this.getExpandedChildWidth(child, colWidth);
		if (child.isRexSizer) {
			childWidth = child.resolveWidth(expandedChildWidth);
			if (childWidth === void 0) childWidth = expandedChildWidth;
		}
		child.runWidthWrap(childWidth);
	}
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/gridsizer/RunHeightWrap.js
var RunHeightWrap = function(height) {
	var child, expandedChildHeight, childHeight;
	var rowHeight;
	for (var i in this.sizerChildren) {
		child = this.sizerChildren[i];
		if (!child || child.isRexSizer && child.ignoreLayout || !child.runHeightWrap) continue;
		rowHeight = this.getRowHeight(Math.floor(parseInt(i) / this.rowCount));
		expandedChildHeight = this.getExpandedChildHeight(child, rowHeight);
		if (child.isRexSizer) {
			childHeight = child.resolveHeight(expandedChildHeight);
			if (childHeight === void 0) childHeight = expandedChildHeight;
		}
		child.runHeightWrap(childHeight);
	}
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/gridsizer/AddChildMethods.js
var IsPlainObject$10 = __webpack_exports__Utils.Objects.IsPlainObject;
var GetValue$45 = __webpack_exports__Utils.Objects.GetValue;
var ALIGN_CENTER = __webpack_exports__Display.Align.CENTER;
var GetEmptyCellIndex = function(columnIndex, rowIndex, cells, columnCount, rowCount) {
	if (typeof columnIndex === "number" || typeof rowIndex === "number") {
		if (columnIndex === void 0) {
			var idx;
			for (var i = 0; i < columnCount; i++) {
				idx = rowIndex * columnCount + i;
				if (!cells[idx]) return idx;
			}
		} else if (rowIndex === void 0) {
			var idx;
			for (var i = 0; i < rowCount; i++) {
				idx = i * columnCount + columnIndex;
				if (!cells[idx]) return idx;
			}
		} else {
			var idx = rowIndex * columnCount + columnIndex;
			if (!cells[idx]) return idx;
		}
	} else if (rowIndex === true) {
		var idx;
		for (var i = 0; i < columnCount; i++) for (var j = 0; j < rowCount; j++) {
			idx = j * columnCount + i;
			if (!cells[idx]) return idx;
		}
	} else for (var i = 0, cnt = cells.length; i < cnt; i++) if (!cells[i]) return i;
	return null;
};
var Add = function(gameObject, columnIndex, rowIndex, align, paddingConfig, expand, childKey) {
	var offsetX, offsetY;
	var offsetOriginX, offsetOriginY;
	AddChild$2.call(this, gameObject);
	if (IsPlainObject$10(columnIndex)) {
		var config = columnIndex;
		columnIndex = GetValue$45(config, "column", void 0);
		rowIndex = GetValue$45(config, "row", void 0);
		align = GetValue$45(config, "align", ALIGN_CENTER);
		paddingConfig = GetValue$45(config, "padding", 0);
		expand = GetValue$45(config, "expand", false);
		childKey = GetValue$45(config, "key", void 0);
		offsetX = GetValue$45(config, "offsetX", 0);
		offsetY = GetValue$45(config, "offsetY", 0);
		offsetOriginX = GetValue$45(config, "offsetOriginX", 0);
		offsetOriginY = GetValue$45(config, "offsetOriginY", 0);
	}
	var itemIndex = GetEmptyCellIndex(columnIndex, rowIndex, this.sizerChildren, this.columnCount, this.rowCount);
	if (itemIndex === null) {
		if (typeof columnIndex === "number" && typeof rowIndex === "number") return this;
		if (rowIndex === true || typeof rowIndex === "number") this.addEmptyColumn();
		else this.addEmptyRow();
		itemIndex = GetEmptyCellIndex(columnIndex, rowIndex, this.sizerChildren, this.columnCount, this.rowCount);
	}
	if (typeof align === "string") align = AlignConst_default[align];
	if (align === void 0) align = ALIGN_CENTER;
	if (paddingConfig === void 0) paddingConfig = 0;
	if (expand === void 0) expand = true;
	if (offsetX === void 0) offsetX = 0;
	if (offsetY === void 0) offsetY = 0;
	if (offsetOriginX === void 0) offsetOriginX = 0;
	if (offsetOriginY === void 0) offsetOriginY = 0;
	var config = this.getSizerConfig(gameObject);
	config.align = align;
	config.padding = GetBoundsConfig_default(paddingConfig);
	if (IsPlainObject$10(expand)) {
		config.expandWidth = GetValue$45(expand, "width", false);
		config.expandHeight = GetValue$45(expand, "height", false);
	} else {
		config.expandWidth = expand;
		config.expandHeight = expand;
	}
	config.alignOffsetX = offsetX;
	config.alignOffsetY = offsetY;
	config.alignOffsetOriginX = offsetOriginX;
	config.alignOffsetOriginY = offsetOriginY;
	this.sizerChildren[itemIndex] = gameObject;
	if (childKey !== void 0) this.addChildrenMap(childKey, gameObject);
	return this;
};
var AddChildMethods_default = { add: Add };
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/array/Fill.js
var Fill = function(arr, value, startIdx, endIdx) {
	if (startIdx === void 0) startIdx = 0;
	if (endIdx === void 0) endIdx = arr.length - 1;
	for (var i = startIdx; i <= endIdx; i++) arr[i] = value;
	return arr;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/gridsizer/RemoveChildMethods.js
var RemoveChildMethods_default = {
	remove(gameObject, destroyChild) {
		if (this.getParentSizer(gameObject) !== this) return this;
		var idx = this.sizerChildren.indexOf(gameObject);
		if (idx !== -1) this.sizerChildren[idx] = null;
		RemoveChild$1.call(this, gameObject, destroyChild);
		return this;
	},
	removeAt(columnIndex, rowIndex, destroyChild) {
		var child = this.getChildAt(columnIndex, rowIndex);
		if (child) this.remove(child, destroyChild);
		return this;
	},
	removeAll(destroyChild) {
		for (var i = this.sizerChildren.length - 1; i >= 0; i--) {
			var child = this.sizerChildren[i];
			if (!child) continue;
			this.remove(child, destroyChild);
		}
		return this;
	},
	clear(destroyChild) {
		Fill(this.sizerChildren, null);
		ClearChildren.call(this, destroyChild);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/gridsizer/SetSpaceMethods.js
var SetSpaceMethods_default = {
	setColumnSpace(columnSpace) {
		if (!this.space.column) this.space.column = [];
		this.space.column.length = this.columnCount - 1;
		if (typeof columnSpace === "number") {
			this.space.column0 = columnSpace;
			Fill(this.space.column, columnSpace);
		} else {
			this.space.column0 = columnSpace[0];
			for (var i = 0, cnt = this.columnCount - 1; i < cnt; i++) this.space.column[i] = columnSpace[i] || 0;
		}
		return this;
	},
	setRowSpace(rowSpace) {
		if (!this.space.row) this.space.row = [];
		this.space.row.length = this.rowCount - 1;
		if (typeof rowSpace === "number") {
			this.space.row0 = rowSpace;
			Fill(this.space.row, rowSpace);
		} else {
			this.space.row0 = rowSpace[i];
			for (var i = 0, cnt = this.rowCount - 1; i < cnt; i++) this.space.row[i] = rowSpace[i] || 0;
		}
		return this;
	},
	setIndentLeft(odd, even) {
		this.space.indentLeftOdd = odd;
		this.space.indentLeftEven = even;
		return this;
	},
	setIndentTop(odd, even) {
		this.space.indentTopOdd = odd;
		this.space.indentTopEven = even;
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/gridsizer/ResetGrid.js
var GetValue$44 = __webpack_exports__Utils.Objects.GetValue;
var ResetGrid = function(columnCount, rowCount, columnProportions, rowProportions, space) {
	if (columnCount === void 0) columnCount = 0;
	if (rowCount === void 0) rowCount = 0;
	if (columnProportions === void 0) columnProportions = 0;
	if (rowProportions === void 0) rowProportions = 0;
	this.columnCount = columnCount;
	this.rowCount = rowCount;
	this.gridCount = columnCount * rowCount;
	this.removeAll();
	this.sizerChildren.length = columnCount * rowCount;
	Fill(this.sizerChildren, null);
	this.columnProportions = [];
	this.columnProportions.length = columnCount;
	if (typeof columnProportions === "number") Fill(this.columnProportions, columnProportions);
	else for (var i = 0; i < columnCount; i++) this.columnProportions[i] = columnProportions[i] || 0;
	this.rowProportions = [];
	this.rowProportions.length = rowCount;
	if (typeof rowProportions === "number") Fill(this.rowProportions, rowProportions);
	else for (var i = 0; i < rowCount; i++) this.rowProportions[i] = rowProportions[i] || 0;
	this.columnWidth = [];
	this.columnWidth.length = columnCount;
	this.rowHeight = [];
	this.rowHeight.length = rowCount;
	this.setColumnSpace(GetValue$44(space, "column", 0));
	this.setRowSpace(GetValue$44(space, "row", 0));
	var scene = this.scene;
	var createCellContainerCallback = this.createCellContainerCallback;
	if (createCellContainerCallback) for (var y = 0, ycnt = this.rowCount; y < ycnt; y++) for (var x = 0, xcnt = this.columnCount; x < xcnt; x++) {
		var addConfig = {
			column: x,
			row: y
		};
		var child = createCellContainerCallback(scene, x, y, addConfig);
		if (child) this.add(child, addConfig);
	}
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/gridsizer/InsertEmptyRow.js
var InsertEmptyRow = function(rowIndex, proportion, space) {
	if (proportion === void 0) proportion = this.rowProportions[0] || 0;
	if (space === void 0) space = this.space.row0 || 0;
	this.rowCount += 1;
	this.gridCount += this.columnCount;
	var args = [rowIndex * this.columnCount, 0];
	for (var i = 0; i < this.columnCount; i++) args.push(null);
	this.sizerChildren.splice.apply(this.sizerChildren, args);
	this.rowProportions.push(proportion);
	this.rowHeight.length += 1;
	this.space.row.splice(rowIndex, 0, space);
	return this;
};
var AddEmptyRow = function(proportion, space) {
	InsertEmptyRow.call(this, this.rowCount, proportion, space);
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/gridsizer/InsertEmptyColumn.js
var InsertEmptyColumn = function(colIndex, proportion, space) {
	if (proportion === void 0) proportion = this.columnProportions[0] || 0;
	if (space === void 0) space = this.space.column0 || 0;
	this.columnCount += 1;
	this.gridCount += this.rowCount;
	for (var i = this.rowCount - 1; i >= 0; i--) {
		var insertIndex = i * this.columnCount + colIndex;
		this.sizerChildren.splice(insertIndex, 0, null);
	}
	this.columnProportions.push(proportion);
	this.columnWidth.length += 1;
	this.space.column.splice(colIndex, 0, space);
	return this;
};
var AddEmptyColumn = function(proportion, space) {
	InsertEmptyColumn.call(this, this.columnCount, proportion, space);
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/gridsizer/Methods.js
var methods$2 = {
	getChildrenWidth: GetChildrenWidth,
	getChildrenHeight: GetChildrenHeight,
	getExpandedChildWidth: GetExpandedChildWidth,
	getExpandedChildHeight: GetExpandedChildHeight,
	getChildrenSizers: GetChildrenSizers,
	preLayout: PreLayout,
	layoutChildren: LayoutChildren,
	resolveWidth: ResolveWidth,
	resolveHeight: ResolveHeight,
	resolveChildrenWidth: ResolveChildrenWidth,
	resolveChildrenHeight: ResolveChildrenHeight,
	runWidthWrap: RunWidthWrap,
	runHeightWrap: RunHeightWrap,
	resetGrid: ResetGrid,
	insertEmptyRow: InsertEmptyRow,
	addEmptyRow: AddEmptyRow,
	insertEmptyColumn: InsertEmptyColumn,
	addEmptyColumn: AddEmptyColumn
};
Object.assign(methods$2, AddChildMethods_default, RemoveChildMethods_default, SetSpaceMethods_default, SortChildrenMethods_default);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/gridsizer/GetTotalColumnProportions.js
var GetTotalColumnProportions = function() {
	var result = 0, proportion;
	for (var i = 0; i < this.columnCount; i++) {
		proportion = this.columnProportions[i];
		if (proportion > 0) result += proportion;
		else if (proportion === 0) this.hasColumnProportion0Child = true;
	}
	return result;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/gridsizer/GetTotalRowProportions.js
var GetTotalRowProportions = function() {
	var result = 0, proportion;
	for (var i = 0; i < this.rowCount; i++) {
		proportion = this.rowProportions[i];
		if (proportion > 0) result += proportion;
		else if (proportion === 0) this.hasRowProportion0Child = true;
	}
	return result;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/gridsizer/GridSizer.js
var IsPlainObject$9 = __webpack_exports__Utils.Objects.IsPlainObject;
var GetValue$43 = __webpack_exports__Utils.Objects.GetValue;
var GridSizer = class extends Base$3 {
	constructor(scene, x, y, minWidth, minHeight, columnCount, rowCount, columnProportions, rowProportions, config) {
		if (IsPlainObject$9(x)) {
			config = x;
			x = GetValue$43(config, "x", 0);
			y = GetValue$43(config, "y", 0);
			minWidth = GetValue$43(config, "width", void 0);
			minHeight = GetValue$43(config, "height", void 0);
			columnCount = GetValue$43(config, "column", config.col || 0);
			rowCount = GetValue$43(config, "row", 0);
			columnProportions = GetValue$43(config, "columnProportions", 0);
			rowProportions = GetValue$43(config, "rowProportions", 0);
		} else if (IsPlainObject$9(minWidth)) {
			config = minWidth;
			minWidth = GetValue$43(config, "width", void 0);
			minHeight = GetValue$43(config, "height", void 0);
			columnCount = GetValue$43(config, "column", config.col || 0);
			rowCount = GetValue$43(config, "row", 0);
			columnProportions = GetValue$43(config, "columnProportions", 0);
			rowProportions = GetValue$43(config, "rowProportions", 0);
		} else if (IsPlainObject$9(columnCount)) {
			config = columnCount;
			columnCount = GetValue$43(config, "column", config.col || 0);
			rowCount = GetValue$43(config, "row", 0);
			columnProportions = GetValue$43(config, "columnProportions", 0);
			rowProportions = GetValue$43(config, "rowProportions", 0);
		} else if (IsPlainObject$9(columnProportions)) {
			config = columnProportions;
			columnProportions = GetValue$43(config, "columnProportions", 0);
			rowProportions = GetValue$43(config, "rowProportions", 0);
		}
		super(scene, x, y, minWidth, minHeight, config);
		this.type = "rexGridSizer";
		this.sizerChildren = [];
		this.addChildrenMap("items", this.sizerChildren);
		this.setCreateCellContainerCallback(GetValue$43(config, "createCellContainerCallback"));
		this.setIndentLeft(GetValue$43(config, "space.indentLeftOdd", 0), GetValue$43(config, "space.indentLeftEven", 0));
		this.setIndentTop(GetValue$43(config, "space.indentTopOdd", 0), GetValue$43(config, "space.indentTopEven", 0));
		this.resetGrid(columnCount, rowCount, columnProportions, rowProportions, GetValue$43(config, "space", void 0));
	}
	destroy(fromScene) {
		if (!this.scene || this.ignoreDestroy) return;
		super.destroy(fromScene);
		this.columnProportions = void 0;
		this.rowProportions = void 0;
		this.columnWidth = void 0;
		this.rowHeight = void 0;
		this.createCellContainerCallback = void 0;
	}
	setColumnProportion(columnIndex, proportion) {
		if (columnIndex >= this.columnProportions.length) return this;
		this.columnProportions[columnIndex] = proportion;
		return this;
	}
	setRowProportion(rowIndex, proportion) {
		if (rowIndex >= this.rowProportions.length) return this;
		this.rowProportions[rowIndex] = proportion;
		return this;
	}
	get totalColumnProportions() {
		if (this._totalColumnProportions === void 0) this._totalColumnProportions = GetTotalColumnProportions.call(this);
		return this._totalColumnProportions;
	}
	get totalRowProportions() {
		if (this._totalRowProportions === void 0) this._totalRowProportions = GetTotalRowProportions.call(this);
		return this._totalRowProportions;
	}
	getChildAt(columnIndex, rowIndex) {
		return this.sizerChildren[rowIndex * this.columnCount + columnIndex];
	}
	childToGridIndex(child, out) {
		if (!child) return null;
		var index = this.sizerChildren.indexOf(child);
		if (index === -1) return null;
		if (out === void 0) out = {};
		out.x = index % this.columnCount;
		out.y = Math.floor(index / this.columnCount);
		return out;
	}
	getColumnWidth(columnIndex) {
		var colProportion = this.columnProportions[columnIndex];
		return colProportion === 0 ? this.columnWidth[columnIndex] : colProportion * this.proportionWidthLength;
	}
	getRowHeight(rowIndex) {
		var rowProportion = this.rowProportions[rowIndex];
		return rowProportion === 0 ? this.rowHeight[rowIndex] : rowProportion * this.proportionHeightLength;
	}
	setCreateCellContainerCallback(callback) {
		this.createCellContainerCallback = callback;
		return this;
	}
};
Object.assign(GridSizer.prototype, methods$2);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/scrollable/methods/AddChild.js
var GetValue$42 = __webpack_exports__Utils.Objects.GetValue;
var AddChild$1 = function(topPatent, childParent, config) {
	var childConfig = GetValue$42(config, "child");
	var child = GetValue$42(childConfig, "gameObject", void 0);
	if (child) {
		var childSpace = GetValue$42(config, "space.child", 0);
		topPatent.childMargin = {};
		var childMargin = topPatent.childMargin;
		var childPadding = {};
		if (typeof childSpace === "number") switch (topPatent.scrollMode) {
			case 0:
			case 1:
				childMargin.top = 0;
				childMargin.bottom = 0;
				childMargin.left = 0;
				childMargin.right = 0;
				break;
			default:
				childMargin.top = childSpace;
				childMargin.bottom = childSpace;
				childMargin.left = childSpace;
				childMargin.right = childSpace;
		}
		else switch (topPatent.scrollMode) {
			case 0:
				childMargin.top = GetValue$42(childSpace, "top", 0);
				childMargin.bottom = GetValue$42(childSpace, "bottom", 0);
				childPadding.left = GetValue$42(childSpace, "left", 0);
				childPadding.right = GetValue$42(childSpace, "right", 0);
				break;
			case 1:
				childMargin.top = GetValue$42(childSpace, "left", 0);
				childMargin.bottom = GetValue$42(childSpace, "right", 0);
				childPadding.top = GetValue$42(childSpace, "top", 0);
				childPadding.bottom = GetValue$42(childSpace, "bottom", 0);
				break;
			default:
				childMargin.top = GetValue$42(childSpace, "top", 0);
				childMargin.bottom = GetValue$42(childSpace, "bottom", 0);
				childMargin.left = GetValue$42(childSpace, "left", 0);
				childMargin.right = GetValue$42(childSpace, "right", 0);
		}
		childParent.add(child, {
			column: 1,
			row: 1,
			align: GetValue$42(childConfig, "align", "center"),
			padding: childPadding,
			expand: {
				width: GetValue$42(childConfig, "expandWidth", true),
				height: GetValue$42(childConfig, "expandHeight", true)
			}
		});
	}
	topPatent.addChildrenMap("child", child);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/shape/utils/render/FillPathWebGL.js
var Utils$2 = __webpack_exports__Renderer.WebGL.Utils;
var FillPathWebGL = function(drawingContext, submitter, calcMatrix, gameObject, shapeData, alpha, dx, dy) {
	var fillTintColor = Utils$2.getTintAppendFloatAlpha(shapeData.fillColor, shapeData.fillAlpha * alpha);
	var path = shapeData.pathData;
	var pathIndexes = shapeData.pathIndexes;
	var length = path.length;
	var pathIndex, pointX, pointY, x, y;
	var vertices = Array(length * 2);
	var colors = Array(length);
	var verticesIndex = 0;
	var colorsIndex = 0;
	for (pathIndex = 0; pathIndex < length; pathIndex += 2) {
		pointX = path[pathIndex] - dx;
		pointY = path[pathIndex + 1] - dy;
		x = calcMatrix.getX(pointX, pointY);
		y = calcMatrix.getY(pointX, pointY);
		vertices[verticesIndex++] = x;
		vertices[verticesIndex++] = y;
		colors[colorsIndex++] = fillTintColor;
	}
	submitter.batch(drawingContext, pathIndexes, vertices, colors, gameObject.lighting);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/shape/utils/render/StrokePathWebGL.js
var Utils$1 = __webpack_exports__Renderer.WebGL.Utils;
var StrokePathWebGL = function(drawingContext, submitter, calcMatrix, gameObject, shapeData, alpha, dx, dy) {
	var strokeTintColor = Utils$1.getTintAppendFloatAlpha(shapeData.strokeColor, shapeData.strokeAlpha * alpha);
	var strokePath = gameObject.customRenderNodes.StrokePath || gameObject.defaultRenderNodes.StrokePath;
	var lineWidth = shapeData.lineWidth;
	var openPath = !shapeData.closePath;
	var isDashed = shapeData.isDashed && !!shapeData.strokePathData && !!shapeData.strokePathMask;
	var RunStrokePath = function(pointPath, pathIsOpen) {
		if (pointPath.length < 2) return;
		strokePath.run(drawingContext, submitter, pointPath, lineWidth, pathIsOpen, calcMatrix, strokeTintColor, strokeTintColor, strokeTintColor, strokeTintColor, void 0, gameObject.lighting);
	};
	if (!isDashed) {
		var path = shapeData.pathData;
		if (!path || path.length < 4) return;
		var pathLength = path.length - 1;
		if (openPath) pathLength -= 2;
		var pointPath = [];
		for (var i = 0; i < pathLength; i += 2) pointPath.push({
			x: path[i] - dx,
			y: path[i + 1] - dy,
			width: lineWidth
		});
		RunStrokePath(pointPath, openPath);
	} else {
		var dashedPath = shapeData.strokePathData;
		if (!dashedPath || dashedPath.length < 4) return;
		var strokePathMask = shapeData.strokePathMask;
		var dashedPathLength = dashedPath.length - 1;
		if (openPath) dashedPathLength -= 2;
		var px1 = dashedPath[0] - dx;
		var py1 = dashedPath[1] - dy;
		var drawMaskIdx = 0;
		var pointPath = [];
		for (var j = 2; j < dashedPathLength; j += 2) {
			var px2 = dashedPath[j] - dx;
			var py2 = dashedPath[j + 1] - dy;
			if (strokePathMask[drawMaskIdx]) {
				if (pointPath.length === 0 || pointPath[pointPath.length - 1].x !== px1 || pointPath[pointPath.length - 1].y !== py1) pointPath.push({
					x: px1,
					y: py1,
					width: lineWidth
				});
				pointPath.push({
					x: px2,
					y: py2,
					width: lineWidth
				});
			} else {
				RunStrokePath(pointPath, true);
				pointPath = [];
			}
			px1 = px2;
			py1 = py2;
			drawMaskIdx++;
		}
		RunStrokePath(pointPath, true);
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/shape/utils/polygonbase/render/WebGLRenderer.js
var GetCalcMatrix$1 = __webpack_exports__GameObjects.GetCalcMatrix;
var PolygonWebGLRenderer = function(renderer, src, drawingContext, parentMatrix) {
	if (src.dirty) {
		src.updateData();
		src.dirty = false;
	}
	var camera = drawingContext.camera;
	camera.addToRenderList(src);
	var calcMatrix = GetCalcMatrix$1(src, camera, parentMatrix, !drawingContext.useCanvas).calc;
	var dx = src._displayOriginX;
	var dy = src._displayOriginY;
	var alpha = src.alpha;
	var submitter = src.customRenderNodes.Submitter || src.defaultRenderNodes.Submitter;
	if (src.isFilled) FillPathWebGL(drawingContext, submitter, calcMatrix, src, src, alpha, dx, dy);
	if (src.isStroked) StrokePathWebGL(drawingContext, submitter, calcMatrix, src, src, alpha, dx, dy);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/shape/utils/render/FillStyleCanvas.js
var FillStyleCanvas = function(ctx, src, altColor, altAlpha) {
	var fillColor = altColor ? altColor : src.fillColor;
	var fillAlpha = altAlpha ? altAlpha : src.fillAlpha;
	var red = (fillColor & 16711680) >>> 16;
	var green = (fillColor & 65280) >>> 8;
	var blue = fillColor & 255;
	ctx.fillStyle = "rgba(" + red + "," + green + "," + blue + "," + fillAlpha + ")";
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/shape/utils/render/FillPathCanvas.js
var FillPathCanvas = function(ctx, src, dx, dy) {
	var path = src.pathData;
	if (!path || path.length < 4) return;
	var pathLength = path.length - 1;
	var px1 = path[0] - dx;
	var py1 = path[1] - dy;
	ctx.beginPath();
	ctx.moveTo(px1, py1);
	if (!src.closePath) pathLength -= 2;
	for (var i = 2; i < pathLength; i += 2) {
		var px2 = path[i] - dx;
		var py2 = path[i + 1] - dy;
		ctx.lineTo(px2, py2);
	}
	if (src.closePath) ctx.closePath();
	FillStyleCanvas(ctx, src);
	ctx.fill();
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/shape/utils/render/LineStyleCanvas.js
var LineStyleCanvas = function(ctx, src, altColor, altAlpha) {
	var strokeColor = altColor ? altColor : src.strokeColor;
	var strokeAlpha = altAlpha ? altAlpha : src.strokeAlpha;
	var red = (strokeColor & 16711680) >>> 16;
	var green = (strokeColor & 65280) >>> 8;
	var blue = strokeColor & 255;
	ctx.strokeStyle = "rgba(" + red + "," + green + "," + blue + "," + strokeAlpha + ")";
	ctx.lineWidth = src.lineWidth;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/shape/utils/render/StrokePathCanvas.js
var StrokePathCanvas = function(ctx, src, dx, dy) {
	var isDashed = src.isDashed && !!src.strokePathData;
	var path = !isDashed ? src.pathData : src.strokePathData;
	if (!path || path.length < 4) return;
	var pathLength = path.length - 1;
	var px1 = path[0] - dx;
	var py1 = path[1] - dy;
	LineStyleCanvas(ctx, src);
	ctx.beginPath();
	if (!src.closePath) pathLength -= 2;
	if (!isDashed) {
		ctx.moveTo(px1, py1);
		for (var i = 2; i < pathLength; i += 2) {
			var px2 = path[i] - dx;
			var py2 = path[i + 1] - dy;
			ctx.lineTo(px2, py2);
		}
		if (src.closePath) ctx.closePath();
	} else {
		var strokePathMask = src.strokePathMask;
		var drawMaskIdx = 0;
		for (var i = 2; i < pathLength; i += 2) {
			var px2 = path[i] - dx;
			var py2 = path[i + 1] - dy;
			if (strokePathMask[drawMaskIdx]) {
				ctx.moveTo(px1, py1);
				ctx.lineTo(px2, py2);
			}
			px1 = px2;
			py1 = py2;
			drawMaskIdx++;
		}
	}
	ctx.stroke();
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/shape/utils/polygonbase/render/CanvasRenderer.js
var SetTransform$1 = __webpack_exports__Renderer.Canvas.SetTransform;
var PolygonCanvasRenderer = function(renderer, src, camera, parentMatrix) {
	if (src.dirty) {
		src.updateData();
		src.dirty = false;
	}
	camera.addToRenderList(src);
	var ctx = renderer.currentContext;
	if (SetTransform$1(renderer, ctx, src, camera, parentMatrix)) {
		var dx = src._displayOriginX;
		var dy = src._displayOriginY;
		if (src.isFilled) FillPathCanvas(ctx, src, dx, dy);
		if (src.isStroked) StrokePathCanvas(ctx, src, dx, dy);
		ctx.restore();
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/shape/utils/polygonbase/render/Render.js
var Render_default$2 = {
	renderWebGL: PolygonWebGLRenderer,
	renderCanvas: PolygonCanvasRenderer
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/shape/utils/strokepath/BuildDashStroke.js
var EPSILON = 1e-6;
var DEFAULT_SEGMENT_COUNT = 10;
var DEFAULT_DRAW_RATIO = .5;
var NormalizeDashArray = function(dashPattern) {
	if (!Array.isArray(dashPattern)) return null;
	var normalized = [];
	for (var i = 0, cnt = dashPattern.length; i < cnt; i++) {
		var d = Number(dashPattern[i]);
		if (isFinite(d) && d > 0) normalized.push(d);
	}
	return normalized.length > 0 ? normalized : null;
};
var BuildAutoDashPattern = function(dashPattern, totalPathLength) {
	var { segments = DEFAULT_SEGMENT_COUNT, drawRatio = DEFAULT_DRAW_RATIO } = dashPattern;
	segments = Math.round(segments);
	if (!isFinite(segments) || segments <= 0) return null;
	if (!(totalPathLength > EPSILON)) return null;
	var segmentLength = totalPathLength / segments;
	if (!(segmentLength > EPSILON)) return null;
	drawRatio = Math.max(0, Math.min(1, drawRatio));
	if (drawRatio >= .999999) return null;
	var drawLength = segmentLength * drawRatio;
	if (drawLength <= EPSILON) drawLength = EPSILON;
	var gapLength = segmentLength - drawLength;
	if (gapLength <= EPSILON) return null;
	return [drawLength, gapLength];
};
var NormalizeDashPattern = function(dashPattern, totalPathLength) {
	return NormalizeDashArray(dashPattern) || BuildAutoDashPattern(dashPattern, totalPathLength);
};
var WrapOffset = function(offset, totalLength) {
	if (!isFinite(offset)) offset = 0;
	offset = offset % totalLength;
	if (offset < 0) offset += totalLength;
	return offset;
};
var ForEachStrokeSegment = function(pathData, closePath, callback) {
	if (!pathData || pathData.length < 4) return;
	var pathLength = pathData.length - 1;
	if (!closePath) pathLength -= 2;
	if (pathLength < 2) return;
	var px1 = pathData[0];
	var py1 = pathData[1];
	for (var i = 2; i < pathLength; i += 2) {
		var px2 = pathData[i];
		var py2 = pathData[i + 1];
		callback(px1, py1, px2, py2);
		px1 = px2;
		py1 = py2;
	}
};
var GetTotalPathLength = function(pathData, closePath) {
	var totalLength = 0;
	ForEachStrokeSegment(pathData, closePath, function(x0, y0, x1, y1) {
		var dx = x1 - x0;
		var dy = y1 - y0;
		totalLength += Math.sqrt(dx * dx + dy * dy);
	});
	return totalLength;
};
var BuildDashStroke = function(pathData, config, out) {
	if (config === void 0) config = {};
	if (out === void 0) out = {};
	var { closePath = false, dashPattern, dashOffset = 0 } = config;
	var totalPathLength = GetTotalPathLength(pathData, closePath);
	dashPattern = NormalizeDashPattern(dashPattern, totalPathLength);
	if (dashPattern === null) return null;
	var strokePathData = [];
	var strokePathMask = [];
	var totalPatternLength = 0;
	for (var i = 0, cnt = dashPattern.length; i < cnt; i++) totalPatternLength += dashPattern[i];
	if (totalPatternLength <= EPSILON) {
		out.strokePathData = pathData ? pathData.slice() : [];
		out.strokePathMask = void 0;
		return out;
	}
	var patternIndex = 0;
	var draw = true;
	var patternRemain = dashPattern[patternIndex];
	var AdvancePattern = function() {
		patternIndex = (patternIndex + 1) % dashPattern.length;
		draw = !draw;
		patternRemain = dashPattern[patternIndex];
	};
	var offset = WrapOffset(dashOffset, totalPatternLength);
	while (offset > EPSILON) if (offset < patternRemain - EPSILON) {
		patternRemain -= offset;
		offset = 0;
	} else {
		offset -= patternRemain;
		AdvancePattern();
	}
	var PushSegment = function(x0, y0, x1, y1, drawState) {
		if (strokePathData.length === 0) strokePathData.push(x0, y0);
		else {
			var lastX = strokePathData[strokePathData.length - 2];
			var lastY = strokePathData[strokePathData.length - 1];
			if (lastX !== x0 || lastY !== y0) strokePathData.push(x0, y0);
		}
		strokePathData.push(x1, y1);
		strokePathMask.push(drawState ? 1 : 0);
	};
	ForEachStrokeSegment(pathData, closePath, function(x0, y0, x1, y1) {
		var dx = x1 - x0;
		var dy = y1 - y0;
		var segLength = Math.sqrt(dx * dx + dy * dy);
		if (segLength <= EPSILON) return;
		var traveled = 0;
		while (traveled < segLength - EPSILON) {
			var step = Math.min(patternRemain, segLength - traveled);
			if (step <= EPSILON) {
				AdvancePattern();
				continue;
			}
			var t0 = traveled / segLength;
			var t1 = (traveled + step) / segLength;
			PushSegment(x0 + dx * t0, y0 + dy * t0, x0 + dx * t1, y0 + dy * t1, draw);
			traveled += step;
			patternRemain -= step;
			if (patternRemain <= EPSILON) AdvancePattern();
		}
	});
	if (!closePath && strokePathData.length >= 2) strokePathData.push(strokePathData[strokePathData.length - 2], strokePathData[strokePathData.length - 1]);
	out.strokePathData = strokePathData;
	out.strokePathMask = strokePathMask;
	return out;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/shape/utils/strokepath/StrokePathMethods.js
var SetDashPattern = function(dashPattern, dashOffset) {
	this.dashPattern = dashPattern;
	this.dashOffset = dashOffset || 0;
	this.isDashed = !!dashPattern;
	return this;
};
var ClearDashPattern = function() {
	this.setDashPattern();
	return this;
};
var SetDashed = function(enable) {
	if (enable === void 0) enable = true;
	this.isDashed = enable;
	return this;
};
var BuildStrokePath = function() {
	if (this.isDashed) {
		var result = BuildDashStroke(this.pathData, {
			closePath: this.closePath,
			dashPattern: this.dashPattern,
			dashOffset: this.dashOffset
		}, this);
		if (result) {
			this.strokePathData = result.strokePathData;
			this.strokePathMask = result.strokePathMask;
		} else this.isDashed = false;
	}
	return this;
};
var StrokePathConfigMethods = {
	setDashPattern: SetDashPattern,
	clearDashPattern: ClearDashPattern,
	setDashed: SetDashed
};
var Methods$6 = { buildStrokePath: BuildStrokePath };
Object.assign(Methods$6, StrokePathConfigMethods);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/shape/utils/polygonbase/PolygnBase.js
var Shape$1 = __webpack_exports__GameObjects.Shape;
var PolygnBase = class extends Shape$1 {
	init() {
		this.isDashed = false;
		this.strokePathData = void 0;
		this.strokePathMask = void 0;
		this.dashPattern = void 0;
		this.dashOffset = 0;
	}
	get fillColor() {
		return this._fillColor;
	}
	set fillColor(value) {
		this._fillColor = value;
		this.isFilled = value != null && this._fillAlpha > 0;
	}
	get fillAlpha() {
		return this._fillAlpha;
	}
	set fillAlpha(value) {
		this._fillAlpha = value;
		this.isFilled = value > 0 && this._fillColor != null;
	}
	setFillStyle(color, alpha) {
		if (alpha === void 0) alpha = 1;
		this.fillColor = color;
		this.fillAlpha = alpha;
		return this;
	}
	get strokeColor() {
		return this._strokeColor;
	}
	set strokeColor(value) {
		this._strokeColor = value;
		this.isStroked = value != null && this._strokeAlpha > 0 && this._lineWidth > 0;
	}
	get strokeAlpha() {
		return this._strokeAlpha;
	}
	set strokeAlpha(value) {
		this._strokeAlpha = value;
		this.isStroked = value > 0 && this._strokeColor != null && this._lineWidth > 0;
	}
	get lineWidth() {
		return this._lineWidth;
	}
	set lineWidth(value) {
		this._lineWidth = value;
		this.isStroked = value > 0 && this._strokeColor != null;
	}
	setStrokeStyle(lineWidth, color, alpha) {
		if (alpha === void 0) alpha = 1;
		this.lineWidth = lineWidth;
		this.strokeColor = color;
		this.strokeAlpha = alpha;
		return this;
	}
	updateData() {
		this.buildStrokePath();
		return this;
	}
	get width() {
		return this.geom.width;
	}
	set width(value) {
		this.resize(value, this.height);
	}
	get height() {
		return this.geom.height;
	}
	set height(value) {
		this.resize(this.width, value);
	}
	setSize(width, height) {
		var input = this.input;
		if (input && !input.customHitArea) {
			input.hitArea.width = width;
			input.hitArea.height = height;
		}
		return this;
	}
	resize(width, height) {
		this.setSize(width, height);
		return this;
	}
};
Object.assign(PolygnBase.prototype, Methods$6, Render_default$2);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/geom/roundrectangle/RoundRectangle.js
var GetValue$41 = __webpack_exports__Utils.Objects.GetValue;
var RoundRectangle$1 = class {
	constructor(x, y, width, height, radiusConfig) {
		if (x === void 0) x = 0;
		if (y === void 0) y = x;
		if (width === void 0) width = 0;
		if (height === void 0) height = 0;
		if (radiusConfig === void 0) radiusConfig = 0;
		this.cornerRadius = {};
		this._width = 0;
		this._height = 0;
		this.setTo(x, y, width, height, radiusConfig);
	}
	setTo(x, y, width, height, radiusConfig) {
		this.setPosition(x, y);
		this.setRadius(radiusConfig);
		this.setSize(width, height);
		return this;
	}
	setPosition(x, y) {
		this.x = x;
		this.y = y;
		return this;
	}
	setRadius(value) {
		if (value === void 0) value = 0;
		this.radius = value;
		return this;
	}
	setSize(width, height) {
		this.width = width;
		this.height = height;
		return this;
	}
	get minWidth() {
		var radius = this.cornerRadius;
		return Math.max(radius.tl.x + radius.tr.x, radius.bl.x + radius.br.x);
	}
	get minHeight() {
		var radius = this.cornerRadius;
		return Math.max(radius.tl.y + radius.bl.y, radius.tr.y + radius.br.y);
	}
	get width() {
		return this._width;
	}
	set width(value) {
		if (value == null) value = 0;
		this._width = Math.max(value, this.minWidth);
	}
	get height() {
		return this._height;
	}
	set height(value) {
		if (value == null) value = 0;
		this._height = Math.max(value, this.minHeight);
	}
	get radius() {
		var radius = this.cornerRadius;
		return Math.max(radius.tl.x, radius.tl.y, radius.tr.x, radius.tr.y, radius.bl.x, radius.bl.y, radius.br.x, radius.br.y);
	}
	set radius(value) {
		var defaultRadiusX, defaultRadiusY;
		if (typeof value === "number") {
			defaultRadiusX = value;
			defaultRadiusY = value;
		} else {
			defaultRadiusX = GetValue$41(value, "x", 0);
			defaultRadiusY = GetValue$41(value, "y", 0);
		}
		var radius = this.cornerRadius;
		radius.tl = GetRadius(GetValue$41(value, "tl", void 0), defaultRadiusX, defaultRadiusY);
		radius.tr = GetRadius(GetValue$41(value, "tr", void 0), defaultRadiusX, defaultRadiusY);
		radius.bl = GetRadius(GetValue$41(value, "bl", void 0), defaultRadiusX, defaultRadiusY);
		radius.br = GetRadius(GetValue$41(value, "br", void 0), defaultRadiusX, defaultRadiusY);
	}
	get radiusTL() {
		var radius = this.cornerRadius.tl;
		return Math.max(radius.x, radius.y);
	}
	set radiusTL(value) {
		SetRadius(this.cornerRadius.tl, value);
	}
	get radiusTR() {
		var radius = this.cornerRadius.tr;
		return Math.max(radius.x, radius.y);
	}
	set radiusTR(value) {
		SetRadius(this.cornerRadius.tr, value);
	}
	get radiusBL() {
		var radius = this.cornerRadius.bl;
		return Math.max(radius.x, radius.y);
	}
	set radiusBL(value) {
		SetRadius(this.cornerRadius.bl, value);
	}
	get radiusBR() {
		var radius = this.cornerRadius.br;
		return Math.max(radius.x, radius.y);
	}
	set radiusBR(value) {
		SetRadius(this.cornerRadius.br, value);
	}
};
var GetRadius = function(radius, defaultRadiusX, defaultRadiusY) {
	if (radius === void 0) radius = {
		x: defaultRadiusX,
		y: defaultRadiusY
	};
	else if (typeof radius === "number") radius = {
		x: radius,
		y: radius
	};
	SetConvex(radius);
	return radius;
};
var SetRadius = function(radius, value) {
	if (typeof value === "number") {
		radius.x = value;
		radius.y = value;
	} else {
		radius.x = GetValue$41(value, "x", 0);
		radius.y = GetValue$41(value, "y", 0);
	}
	SetConvex(radius);
};
var SetConvex = function(radius) {
	radius.convex = radius.x >= 0 || radius.y >= 0;
	radius.x = Math.abs(radius.x);
	radius.y = Math.abs(radius.y);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/shape/utils/IsArcCorner.js
var IsArcCorner$1 = function(radius) {
	return radius.x > 0 && radius.y > 0;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/geom/pathdata/LineTo.js
var LineTo = function(x, y, pathData) {
	var cnt = pathData.length;
	if (cnt >= 2) {
		var lastX = pathData[cnt - 2];
		var lastY = pathData[cnt - 1];
		if (x === lastX && y === lastY) return pathData;
	}
	pathData.push(x, y);
	return pathData;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/geom/pathdata/ArcTo.js
var DegToRad$3 = __webpack_exports__Math.DegToRad;
var ArcTo$1 = function(centerX, centerY, radiusX, radiusY, startAngle, endAngle, antiClockWise, iteration, pathData) {
	if (antiClockWise && endAngle > startAngle) endAngle -= 360;
	else if (!antiClockWise && endAngle < startAngle) endAngle += 360;
	var step = DegToRad$3(endAngle - startAngle) / iteration;
	startAngle = DegToRad$3(startAngle);
	for (var i = 0; i <= iteration; i++) {
		var angle = startAngle + step * i;
		LineTo(centerX + radiusX * Math.cos(angle), centerY + radiusY * Math.sin(angle), pathData);
	}
	return pathData;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/shape/roundrectangle/RoundRectangle.js
var IsPlainObject$8 = __webpack_exports__Utils.Objects.IsPlainObject;
var GetValue$40 = __webpack_exports__Utils.Objects.GetValue;
var Earcut$2 = __webpack_exports__Geom.Polygon.Earcut;
var GetDefaultIteration = function(radius) {
	return Math.max(6, Math.min(16, Math.ceil(radius / 2)));
};
var RoundRectangle = class extends PolygnBase {
	constructor(scene, x, y, width, height, radiusConfig, fillColor, fillAlpha) {
		var strokeColor, strokeAlpha, strokeWidth, shapeType;
		var dashPattern, dashOffset;
		if (IsPlainObject$8(x)) {
			var config = x;
			x = config.x;
			y = config.y;
			width = config.width;
			height = config.height;
			radiusConfig = config.radius;
			fillColor = config.color;
			fillAlpha = config.alpha;
			strokeColor = config.strokeColor;
			strokeAlpha = config.strokeAlpha;
			strokeWidth = config.strokeWidth;
			shapeType = config.shape;
			dashPattern = config.dashPattern;
			dashOffset = config.dashOffset;
		}
		if (x === void 0) x = 0;
		if (y === void 0) y = 0;
		if (width === void 0) width = 1;
		if (height === void 0) height = width;
		if (radiusConfig === void 0) radiusConfig = 0;
		if (shapeType === void 0) shapeType = 0;
		var geom = new RoundRectangle$1();
		super(scene, "rexRoundRectangleShape", geom);
		this.init();
		this.setShapeType(shapeType);
		if (this.shapeType === 0) {
			var radius = GetValue$40(radiusConfig, "radius", radiusConfig);
			geom.setTo(0, 0, width, height, radius);
		} else {
			var radius = {
				x: width / 2,
				y: height / 2
			};
			geom.setTo(0, 0, width, height, radius);
		}
		this.setIteration(GetValue$40(radiusConfig, "iteration", void 0));
		this.setPosition(x, y);
		this.setFillStyle(fillColor, fillAlpha);
		if (strokeWidth === void 0) strokeWidth = 2;
		this.setStrokeStyle(strokeWidth, strokeColor, strokeAlpha);
		if (dashPattern) this.setDashPattern(dashPattern, dashOffset);
		this.updateDisplayOrigin();
		this.dirty = true;
	}
	updateData() {
		var geom = this.geom;
		var pathData = this.pathData;
		pathData.length = 0;
		var width = geom.width, height = geom.height, cornerRadius = geom.cornerRadius, radius, iteration = this.iteration + 1;
		radius = cornerRadius.tl;
		if (IsArcCorner$1(radius)) {
			if (radius.convex) {
				var centerX = radius.x;
				var centerY = radius.y;
				ArcTo$1(centerX, centerY, radius.x, radius.y, 180, 270, false, iteration, pathData);
			} else {
				var centerX = 0;
				var centerY = 0;
				ArcTo$1(centerX, centerY, radius.x, radius.y, 90, 0, true, iteration, pathData);
			}
		} else LineTo(0, 0, pathData);
		radius = cornerRadius.tr;
		if (IsArcCorner$1(radius)) {
			if (radius.convex) {
				var centerX = width - radius.x;
				var centerY = radius.y;
				ArcTo$1(centerX, centerY, radius.x, radius.y, 270, 360, false, iteration, pathData);
			} else {
				var centerX = width;
				var centerY = 0;
				ArcTo$1(centerX, centerY, radius.x, radius.y, 180, 90, true, iteration, pathData);
			}
		} else LineTo(width, 0, pathData);
		radius = cornerRadius.br;
		if (IsArcCorner$1(radius)) {
			if (radius.convex) {
				var centerX = width - radius.x;
				var centerY = height - radius.y;
				ArcTo$1(centerX, centerY, radius.x, radius.y, 0, 90, false, iteration, pathData);
			} else {
				var centerX = width;
				var centerY = height;
				ArcTo$1(centerX, centerY, radius.x, radius.y, 270, 180, true, iteration, pathData);
			}
		} else LineTo(width, height, pathData);
		radius = cornerRadius.bl;
		if (IsArcCorner$1(radius)) {
			if (radius.convex) {
				var centerX = radius.x;
				var centerY = height - radius.y;
				ArcTo$1(centerX, centerY, radius.x, radius.y, 90, 180, false, iteration, pathData);
			} else {
				var centerX = 0;
				var centerY = height;
				ArcTo$1(centerX, centerY, radius.x, radius.y, 360, 270, true, iteration, pathData);
			}
		} else LineTo(0, height, pathData);
		pathData.push(pathData[0], pathData[1]);
		this.pathIndexes = Earcut$2(pathData);
		super.updateData();
		return this;
	}
	setShapeType(shapeType) {
		if (typeof shapeType === "string") shapeType = ShapeTypeMap[shapeType];
		this.shapeType = shapeType;
		return this;
	}
	setSize(width, height) {
		if (height === void 0) height = width;
		if (this.geom.width === width && this.geom.height === height) return this;
		this.geom.setSize(width, height);
		if (this.shapeType === 1) this.setRadius({
			x: width / 2,
			y: height / 2
		});
		this.updateDisplayOrigin();
		this.dirty = true;
		super.setSize(width, height);
		return this;
	}
	get radius() {
		return this.geom.radius;
	}
	set radius(value) {
		this.geom.setRadius(value);
		this.updateDisplayOrigin();
		this.dirty = true;
	}
	get radiusTL() {
		return this.geom.radiusTL;
	}
	set radiusTL(value) {
		this.geom.radiusTL = value;
		this.dirty = true;
	}
	get radiusTR() {
		return this.geom.radiusTR;
	}
	set radiusTR(value) {
		this.geom.radiusTR = value;
		this.dirty = true;
	}
	get radiusBL() {
		return this.geom.radiusBL;
	}
	set radiusBL(value) {
		this.geom.radiusBL = value;
		this.dirty = true;
	}
	get radiusBR() {
		return this.geom.radiusBR;
	}
	set radiusBR(value) {
		this.geom.radiusBR = value;
		this.dirty = true;
	}
	setRadius(value) {
		if (value === void 0) value = 0;
		this.radius = value;
		return this;
	}
	setRadiusTL(value) {
		if (value === void 0) value = 0;
		this.radiusTL = value;
		return this;
	}
	setRadiusTR(value) {
		if (value === void 0) value = 0;
		this.radiusTR = value;
		return this;
	}
	setRadiusBL(value) {
		if (value === void 0) value = 0;
		this.radiusBL = value;
		return this;
	}
	setRadiusBR(value) {
		if (value === void 0) value = 0;
		this.radiusBR = value;
		return this;
	}
	get cornerRadius() {
		return this.geom.cornerRadius;
	}
	set cornerRadius(value) {
		this.radius = value;
	}
	setCornerRadius(value) {
		return this.setRadius(value);
	}
	get iteration() {
		if (this._useDynamicIteration) return GetDefaultIteration(this.radius);
		return this._iteration;
	}
	set iteration(value) {
		var useDynamicIteration = value === void 0;
		if (this._useDynamicIteration === void 0) {
			this._useDynamicIteration = useDynamicIteration;
			this._iteration = value;
			return;
		}
		if (this._iteration === value && this._useDynamicIteration === useDynamicIteration) return;
		this._useDynamicIteration = useDynamicIteration;
		this._iteration = value;
		this.dirty = true;
	}
	setIteration(iteration) {
		this.iteration = iteration;
		return this;
	}
};
var ShapeTypeMap = {
	rectangle: 0,
	circle: 1
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/roundrectangle/RoundRectangle.js
var RoundRectangle_default = RoundRectangle;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/object/ExtractByPrefix.js
var ExtractByPrefix = function(obj, prefix, delimiter, out) {
	if (delimiter === void 0) delimiter = ".";
	if (out === void 0) out = {};
	if (!obj) return out;
	if (prefix in obj) return Object.assign(out, obj[prefix]);
	prefix += delimiter;
	for (var key in obj) {
		if (!key.startsWith(prefix)) continue;
		out[key.replace(prefix, "")] = obj[key];
	}
	return out;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/object/GetPartialData.js
var GetPartialData = function(obj, keys, out) {
	if (out === void 0) out = {};
	if (Array.isArray(keys)) {
		var key;
		for (var i = 0, cnt = keys.length; i < cnt; i++) {
			key = keys[i];
			out[key] = obj[key];
		}
	} else for (var key in keys) out[key] = obj[key];
	return out;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/object/IsKeyValueEqual.js
var IsKeyValueEqual = function(objA, objB) {
	for (var key in objA) {
		if (!(key in objB)) return false;
		if (objA[key] !== objB[key]) return false;
	}
	for (var key in objB) if (!(key in objA)) return false;
	return true;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/stylemanager/StyleManager.js
var GetValue$39 = __webpack_exports__Utils.Objects.GetValue;
var StyleManager = class extends ComponentBase {
	constructor(gameObject, config) {
		super(gameObject, config);
		this.style = GetValue$39(config, "style", this);
		var propertiesMap = GetValue$39(config, "propertiesMap");
		this.activeStyle = ExtractStyle(config, "active", propertiesMap);
		this.hoverStyle = ExtractStyle(config, "hover", propertiesMap);
		this.disableStyle = ExtractStyle(config, "disable", propertiesMap);
		this.onModifyStyle = GetValue$39(config, "onModifyStyle");
	}
	getStyle(keys) {
		return GetPartialData(this.style, keys);
	}
	modifyStyle(style) {
		for (var key in style) this.style[key] = style[key];
		if (this.onModifyStyle) this.onModifyStyle(this.parent, style);
		return this;
	}
	applyStyle(newStyle) {
		if (!newStyle) return;
		var currentStyle = this.getStyle(newStyle);
		if (!IsKeyValueEqual(currentStyle, newStyle)) {
			this.modifyStyle(newStyle);
			return currentStyle;
		} else return;
	}
	setActiveState(enable) {
		SetStateEnableMethod.call(this, "active", enable);
		return this;
	}
	setHoverState(enable) {
		SetStateEnableMethod.call(this, "hover", enable);
		return this;
	}
	setDisableState(enable) {
		SetStateEnableMethod.call(this, "disable", enable);
		return this;
	}
};
var ExtractStyle = function(config, prefix, propertiesMap) {
	var result = ExtractByPrefix(config, prefix);
	if (propertiesMap) {
		for (var name in result) if (propertiesMap.hasOwnProperty(name)) {
			result[propertiesMap[name]] = result[name];
			delete result[name];
		}
	}
	return result;
};
var SetStateEnableMethod = function(stateName, enable) {
	if (enable === void 0) enable = true;
	var stateVarName = `${stateName}State`;
	var styleVarName = `${stateName}Style`;
	var styleSaveVarName = `${stateName}StyleSave`;
	if (this[stateVarName] === enable) return;
	this[stateVarName] = enable;
	if (enable) this[styleSaveVarName] = this.applyStyle(this[styleVarName]);
	else {
		this.applyStyle(this[styleSaveVarName]);
		this[styleSaveVarName] = void 0;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/stylemanager/HelperMethods.js
var HelperMethods_default = {
	addStyleManager(config) {
		this.styleManager = new StyleManager(this, config);
		return this;
	},
	setActiveState(enable) {
		this.styleManager.setActiveState(enable);
		return this;
	},
	setHoverState(enable) {
		this.styleManager.setHoverState(enable);
		return this;
	},
	setDisableState(enable) {
		this.styleManager.setDisableState(enable);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/statesroundrectangle/StatesRoundRectangle.js
var StatesRoundRectangle = class extends RoundRectangle_default {
	constructor(scene, config) {
		if (config === void 0) config = {};
		super(scene, config);
		this.type = "rexStatesRoundRectangleShape";
		config.style = this;
		config.propertiesMap = PropertiesMap$1;
		this.addStyleManager(config);
		delete config.style;
		delete config.propertiesMap;
	}
};
var PropertiesMap$1 = {
	color: "fillColor",
	alpha: "fillAlpha",
	strokeWidth: "lineWidth"
};
Object.assign(StatesRoundRectangle.prototype, HelperMethods_default);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/shape/shapes/render/WebGLRenderer.js
var GetCalcMatrix = __webpack_exports__GameObjects.GetCalcMatrix;
var WebGLRenderer$1 = function(renderer, src, drawingContext, parentMatrix) {
	src.updateData();
	var camera = drawingContext.camera;
	camera.addToRenderList(src);
	var calcMatrix = GetCalcMatrix(src, camera, parentMatrix, !drawingContext.useCanvas).calc;
	var dx = src._displayOriginX;
	var dy = src._displayOriginY;
	var alpha = src.alpha;
	var submitter = src.customRenderNodes.Submitter || src.defaultRenderNodes.Submitter;
	var shapes = src.geom, shape;
	for (var i = 0, cnt = shapes.length; i < cnt; i++) {
		shape = shapes[i];
		if (shape.visible) shape.webglRender(drawingContext, submitter, calcMatrix, src, alpha, dx, dy);
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/shape/shapes/render/CanvasRenderer.js
var SetTransform = __webpack_exports__Renderer.Canvas.SetTransform;
var CanvasRenderer$1 = function(renderer, src, camera, parentMatrix) {
	src.updateData();
	camera.addToRenderList(src);
	var ctx = renderer.currentContext;
	if (SetTransform(renderer, ctx, src, camera, parentMatrix)) {
		var dx = src._displayOriginX;
		var dy = src._displayOriginY;
		var shapes = src.geom, shape;
		for (var i = 0, cnt = shapes.length; i < cnt; i++) {
			shape = shapes[i];
			if (shape.visible) shape.canvasRender(ctx, dx, dy);
		}
		ctx.restore();
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/shape/shapes/render/Render.js
var Render_default$1 = {
	renderWebGL: WebGLRenderer$1,
	renderCanvas: CanvasRenderer$1
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/shape/shapes/BaseShapes.js
var Shape = __webpack_exports__GameObjects.Shape;
var RemoveItem$3 = __webpack_exports__Utils.Array.Remove;
var BaseShapes = class extends Shape {
	constructor(scene, x, y, width, height) {
		if (x === void 0) x = 0;
		if (y === void 0) y = 0;
		if (width === void 0) width = 2;
		if (height === void 0) height = width;
		super(scene, "rexShapes", []);
		this._width = -1;
		this._height = -1;
		this.dirty = true;
		this.isSizeChanged = true;
		this.shapes = {};
		this.setPosition(x, y);
		this.setSize(width, height);
		this.updateDisplayOrigin();
	}
	get width() {
		return this._width;
	}
	set width(value) {
		this.setSize(value, this._height);
	}
	get height() {
		return this._height;
	}
	set height(value) {
		this.setSize(this._width, value);
	}
	setDirty(value) {
		if (value === void 0) value = true;
		this.dirty = value;
		return this;
	}
	setSize(width, height) {
		this.isSizeChanged = this.isSizeChanged || this._width !== width || this._height !== height;
		this.dirty = this.dirty || this.isSizeChanged;
		this._width = width;
		this._height = height;
		this.updateDisplayOrigin();
		var input = this.input;
		if (input && !input.customHitArea) {
			input.hitArea.width = width;
			input.hitArea.height = height;
		}
		return this;
	}
	resize(width, height) {
		this.setSize(width, height);
		return this;
	}
	get fillColor() {
		return this._fillColor;
	}
	set fillColor(value) {
		this.setFillStyle(value, this._fillAlpha);
	}
	get fillAlpha() {
		return this._fillAlpha;
	}
	set fillAlpha(value) {
		this.setFillStyle(this._fillColor, value);
	}
	setFillStyle(color, alpha) {
		if (alpha === void 0) alpha = 1;
		this.dirty = this.dirty || this.fillColor !== color || this.fillAlpha !== alpha;
		this._fillColor = color;
		this._fillAlpha = alpha;
		return this;
	}
	get lineWidth() {
		return this._lineWidth;
	}
	set lineWidth(value) {
		this.setStrokeStyle(value, this._strokeColor, this._strokeAlpha);
	}
	get strokeColor() {
		return this._strokeColor;
	}
	set strokeColor(value) {
		this.setStrokeStyle(this._lineWidth, value, this._strokeAlpha);
	}
	get strokeAlpha() {
		return this._strokeAlpha;
	}
	set strokeAlpha(value) {
		this.setStrokeStyle(this._lineWidth, this._strokeColor, value);
	}
	setStrokeStyle(lineWidth, color, alpha) {
		if (alpha === void 0) alpha = 1;
		this.dirty = this.dirty || this.lineWidth !== lineWidth || this.strokeColor !== color || this.strokeAlpha !== alpha;
		this._lineWidth = lineWidth;
		this._strokeColor = color;
		this._strokeAlpha = alpha;
		return this;
	}
	updateShapes() {}
	updateData() {
		if (!this.dirty) return this;
		this.updateShapes();
		var shapes = this.geom;
		for (var i = 0, cnt = shapes.length; i < cnt; i++) {
			var shape = shapes[i];
			if (shape.dirty) shape.updateData();
		}
		this.isSizeChanged = false;
		this.dirty = false;
		return this;
	}
	clear() {
		this.geom.length = 0;
		Clear(this.shapes);
		this.dirty = true;
		return this;
	}
	getShape(name) {
		return this.shapes[name];
	}
	getShapes() {
		return this.geom;
	}
	addShape(shape) {
		this.geom.push(shape);
		var name = shape.name;
		if (name) this.shapes[name] = shape;
		this.dirty = true;
		return this;
	}
	deleteShape(name) {
		var shape = this.getShape(name);
		if (shape) {
			delete this.shapes[name];
			RemoveItem$3(this.geom, shape);
		}
		return this;
	}
};
Object.assign(BaseShapes.prototype, Render_default$1);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/progressvalue/ProgressValueMethods.js
var Linear$2 = __webpack_exports__Math.Linear;
var Percent$2 = __webpack_exports__Math.Percent;
var ProgressValueMethods_default = {
	setValue(value, min, max) {
		if (value === void 0 || value === null) return this;
		if (min !== void 0) value = Percent$2(value, min, max);
		this.value = value;
		return this;
	},
	addValue(inc, min, max) {
		if (min !== void 0) inc = Percent$2(inc, min, max);
		this.value += inc;
		return this;
	},
	getValue(min, max) {
		var value = this.value;
		if (min !== void 0 && max !== void 0) value = Linear$2(min, max, value);
		return value;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/ease/EaseValueMethods.js
var Percent$1 = __webpack_exports__Math.Percent;
var EaseValueMethods_default = {
	setEaseValuePropName(name) {
		this.easeValuePropName = name;
		return this;
	},
	setEaseValueDuration(duration) {
		this.easeValueDuration = duration;
		return this;
	},
	setEaseValueFunction(ease) {
		this.easeFunction = ease;
		return this;
	},
	stopEaseValue() {
		if (this.easeValueTask) this.easeValueTask.stop();
		return this;
	},
	easeValueTo(value, min, max) {
		if (value === void 0 || value === null) return this;
		if (min !== void 0) value = Percent$1(value, min, max);
		if (this.easeValueTask === void 0) this.easeValueTask = new EaseValueTask(this, { eventEmitter: null });
		this.easeValueTask.restart({
			key: this.easeValuePropName,
			to: value,
			duration: this.easeValueDuration,
			ease: this.easeFunction
		});
		return this;
	},
	easeValueRepeat(from, to, repeat, repeatDelay) {
		if (repeat === void 0) repeat = -1;
		if (repeatDelay === void 0) repeatDelay = 0;
		if (this.easeValueTask === void 0) this.easeValueTask = new EaseValueTask(this, { eventEmitter: null });
		this.easeValueTask.restart({
			key: this.easeValuePropName,
			from,
			to,
			duration: this.easeValueDuration,
			ease: this.easeFunction,
			repeat,
			repeatDelay
		});
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/progressbase/ProgressBase.js
var GetValue$38 = __webpack_exports__Utils.Objects.GetValue;
var Clamp$4 = __webpack_exports__Math.Clamp;
function ProgressBase_default(BaseClass) {
	class ProgressBase extends BaseClass {
		bootProgressBase(config) {
			this.eventEmitter = GetValue$38(config, "eventEmitter", this);
			var callback = GetValue$38(config, "valuechangeCallback", null);
			if (callback !== null) {
				var scope = GetValue$38(config, "valuechangeCallbackScope", void 0);
				this.eventEmitter.on("valuechange", callback, scope);
			}
			this.setEaseValuePropName("value").setEaseValueDuration(GetValue$38(config, "easeValue.duration", 0)).setEaseValueFunction(GetValue$38(config, "easeValue.ease", "Linear"));
			return this;
		}
		get value() {
			return this._value;
		}
		set value(value) {
			value = Clamp$4(value, 0, 1);
			var oldValue = this._value;
			var valueChanged = oldValue != value;
			this.dirty = this.dirty || valueChanged;
			this._value = value;
			if (valueChanged) this.eventEmitter.emit("valuechange", this._value, oldValue, this.eventEmitter);
		}
	}
	Object.assign(ProgressBase.prototype, ProgressValueMethods_default, EaseValueMethods_default);
	return ProgressBase;
}
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/shape/shapes/geoms/base/StyleMethods.js
var FillStyle = function(color, alpha) {
	if (color == null) this.isFilled = false;
	else {
		if (alpha === void 0) alpha = 1;
		this.isFilled = true;
		this.fillColor = color;
		this.fillAlpha = alpha;
	}
	return this;
};
var LineStyle = function(lineWidth, color, alpha) {
	if (lineWidth == null || color == null) this.isStroked = false;
	else {
		if (alpha === void 0) alpha = 1;
		this.isStroked = true;
		this.lineWidth = lineWidth;
		this.strokeColor = color;
		this.strokeAlpha = alpha;
	}
	return this;
};
var StyleMethods_default = {
	fillStyle: FillStyle,
	lineStyle: LineStyle
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/data/DataMethods.js
var DataMethods_default = {
	enableData() {
		if (this.data === void 0) this.data = {};
		return this;
	},
	setData(key, value) {
		this.enableData();
		if (arguments.length === 1) {
			var data = key;
			for (key in data) this.data[key] = data[key];
		} else this.data[key] = value;
		return this;
	},
	getData(key, defaultValue) {
		this.enableData();
		return key === void 0 ? this.data : GetValue$72(this.data, key, defaultValue);
	},
	incData(key, inc, defaultValue) {
		if (defaultValue === void 0) defaultValue = 0;
		this.enableData();
		this.setData(key, this.getData(key, defaultValue) + inc);
		return this;
	},
	mulData(key, mul, defaultValue) {
		if (defaultValue === void 0) defaultValue = 0;
		this.enableData();
		this.setData(key, this.getData(key, defaultValue) * mul);
		return this;
	},
	clearData() {
		if (this.data) Clear(this.data);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/shape/shapes/geoms/base/BaseGeom.js
var BaseGeom = class {
	constructor() {
		this.name = void 0;
		this.dirty = true;
		this.visible = true;
		this.data = void 0;
		this.isFilled = false;
		this.fillColor = void 0;
		this.fillAlpha = 1;
		this.isStroked = false;
		this.lineWidth = 1;
		this.strokeColor = void 0;
		this.strokeAlpha = 1;
	}
	setName(name) {
		this.name = name;
		return this;
	}
	setVisible(visible) {
		if (visible === void 0) visible = true;
		this.visible = visible;
		return this;
	}
	reset() {
		this.setVisible().fillStyle().lineStyle();
		return this;
	}
	webglRender(drawingContext, submitter, gameObject, calcMatrix, alpha, dx, dy) {}
	canvasRender(ctx, dx, dy) {}
	updateData() {
		this.dirty = false;
	}
};
Object.assign(BaseGeom.prototype, StyleMethods_default, DataMethods_default);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/shape/shapes/geoms/lines/PathBase.js
var Earcut$1 = __webpack_exports__Geom.Polygon.Earcut;
var PathBase = class extends BaseGeom {
	constructor() {
		super();
		this.pathData = [];
		this.isDashed = false;
		this.strokePathData = void 0;
		this.strokePathMask = void 0;
		this.dashPattern = void 0;
		this.dashOffset = 0;
		this.pathIndexes = [];
		this.closePath = false;
	}
	updateData() {
		this.pathIndexes = Earcut$1(this.pathData);
		super.updateData();
		this.buildStrokePath();
		return this;
	}
	webglRender(drawingContext, submitter, calcMatrix, gameObject, alpha, dx, dy) {
		if (this.isFilled) FillPathWebGL(drawingContext, submitter, calcMatrix, gameObject, this, alpha, dx, dy);
		if (this.isStroked) StrokePathWebGL(drawingContext, submitter, calcMatrix, gameObject, this, alpha, dx, dy);
	}
	canvasRender(ctx, dx, dy) {
		if (this.isFilled) FillPathCanvas(ctx, this, dx, dy);
		if (this.isStroked) StrokePathCanvas(ctx, this, dx, dy);
	}
};
Object.assign(PathBase.prototype, Methods$6);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/shape/shapes/geoms/lines/arc/Arc.js
__webpack_exports__Math.DegToRad;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/geom/pathdata/StartAt.js
var StartAt = function(x, y, pathData) {
	pathData.length = 0;
	if (x != null) pathData.push(x, y);
	return pathData;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/geom/pathdata/QuadraticBezierTo.js
var QuadraticBezierInterpolation = __webpack_exports__Math.Interpolation.QuadraticBezier;
var QuadraticBezierTo = function(cx, cy, x, y, iterations, pathData) {
	var pathDataCnt = pathData.length;
	var p0x = pathData[pathDataCnt - 2];
	var p0y = pathData[pathDataCnt - 1];
	for (var i = 1, last = iterations - 1; i <= last; i++) {
		var t = i / last;
		pathData.push(QuadraticBezierInterpolation(t, p0x, cx, x), QuadraticBezierInterpolation(t, p0y, cy, y));
	}
	return pathData;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/geom/pathdata/CubicBezierCurveTo.js
var CubicBezierInterpolation = __webpack_exports__Math.Interpolation.CubicBezier;
var CubicBezierCurveTo = function(cx0, cy0, cx1, cy1, x, y, iterations, pathData) {
	var pathDataCnt = pathData.length;
	var p0x = pathData[pathDataCnt - 2];
	var p0y = pathData[pathDataCnt - 1];
	for (var i = 1, last = iterations - 1; i <= last; i++) {
		var t = i / last;
		pathData.push(CubicBezierInterpolation(t, p0x, cx0, cx1, x), CubicBezierInterpolation(t, p0y, cy0, cy1, y));
	}
	return pathData;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/geom/pathdata/CatmullRomTo.js
var CatmullRomInterpolation = __webpack_exports__Math.Interpolation.CatmullRom;
var CatmullRomTo = function(points, iterations, pathData) {
	var pathDataCnt = pathData.length;
	var p0x = pathData[pathDataCnt - 2];
	var p0y = pathData[pathDataCnt - 1];
	var xList = [p0x];
	var yList = [p0y];
	for (var i = 0, cnt = points.length; i < cnt; i += 2) {
		xList.push(points[i]);
		yList.push(points[i + 1]);
	}
	for (var i = 1, last = iterations - 1; i <= last; i++) {
		var t = i / last;
		pathData.push(CatmullRomInterpolation(xList, t), CatmullRomInterpolation(yList, t));
	}
	return pathData;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/geom/pathdata/DuplicateLast.js
var DuplicateLast = function(pathData) {
	var len = pathData.length;
	if (len < 2) return pathData;
	var lastX = pathData[len - 2];
	var lastY = pathData[len - 1];
	pathData.push(lastX);
	pathData.push(lastY);
	return pathData;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/geom/pathdata/PathDataBuilder/AddPathMethods.js
var ControlTypeQuadratic = "quadratic";
var ControlTypeCubic = "cubic";
var WarnPathTypeMismatch = function(methodName, expectedControlType) {
	if (!this.pathTypeMismatchWarningEnable) return;
	if (typeof console === "undefined" || !console.warn) return;
	console.warn(methodName + " path type mismatch: expected previous control type to be " + expectedControlType + ", got " + (this.lastControlType || "none") + ". Falling back to current point as control point.");
};
var AddPathMethods_default = {
	clear() {
		this.start();
		return this;
	},
	start() {
		this.startAt();
		return this;
	},
	startAt(x, y) {
		this.restorePathData();
		this.accumulationLengths = void 0;
		StartAt(x, y, this.pathData);
		this.firstPointX = x;
		this.firstPointY = y;
		this.lastPointX = x;
		this.lastPointY = y;
		this.resetControlPoint();
		return this;
	},
	lineTo(x, y, relative) {
		if (relative === void 0) relative = false;
		if (relative) {
			x += this.lastPointX;
			y += this.lastPointY;
		}
		LineTo(x, y, this.pathData);
		this.lastPointX = x;
		this.lastPointY = y;
		this.resetControlPoint();
		return this;
	},
	verticalLineTo(x, relative) {
		this.lineTo(x, this.lastPointY, relative);
		return this;
	},
	horizontalLineTo(y, relative) {
		this.lineTo(this.lastPointX, y, relative);
		return this;
	},
	ellipticalArc(centerX, centerY, radiusX, radiusY, startAngle, endAngle, anticlockwise) {
		if (anticlockwise === void 0) anticlockwise = false;
		ArcTo$1(centerX, centerY, radiusX, radiusY, startAngle, endAngle, anticlockwise, this.iterations, this.pathData);
		this.lastPointX = this.pathData[this.pathData.length - 2];
		this.lastPointY = this.pathData[this.pathData.length - 1];
		this.resetControlPoint();
		return this;
	},
	arc(centerX, centerY, radius, startAngle, endAngle, anticlockwise) {
		this.ellipticalArc(centerX, centerY, radius, radius, startAngle, endAngle, anticlockwise);
		return this;
	},
	quadraticBezierTo(cx, cy, x, y) {
		QuadraticBezierTo(cx, cy, x, y, this.iterations, this.pathData);
		this.lastPointX = x;
		this.lastPointY = y;
		this.lastCX = cx;
		this.lastCY = cy;
		this.lastControlType = ControlTypeQuadratic;
		return this;
	},
	smoothQuadraticBezierTo(x, y) {
		var cx, cy;
		if (this.lastControlType === ControlTypeQuadratic) {
			cx = this.lastPointX * 2 - this.lastCX;
			cy = this.lastPointY * 2 - this.lastCY;
		} else {
			WarnPathTypeMismatch.call(this, "smoothQuadraticBezierTo()", ControlTypeQuadratic);
			cx = this.lastPointX;
			cy = this.lastPointY;
		}
		this.quadraticBezierTo(cx, cy, x, y);
		return this;
	},
	cubicBezierTo(cx0, cy0, cx1, cy1, x, y) {
		CubicBezierCurveTo(cx0, cy0, cx1, cy1, x, y, this.iterations, this.pathData);
		this.lastPointX = x;
		this.lastPointY = y;
		this.lastCX = cx1;
		this.lastCY = cy1;
		this.lastControlType = ControlTypeCubic;
		return this;
	},
	smoothCubicBezierTo(cx1, cy1, x, y) {
		var cx0, cy0;
		if (this.lastControlType === ControlTypeCubic) {
			cx0 = this.lastPointX * 2 - this.lastCX;
			cy0 = this.lastPointY * 2 - this.lastCY;
		} else {
			WarnPathTypeMismatch.call(this, "smoothCubicBezierTo()", ControlTypeCubic);
			cx0 = this.lastPointX;
			cy0 = this.lastPointY;
		}
		this.cubicBezierTo(cx0, cy0, cx1, cy1, x, y);
		return this;
	},
	catmullRomTo(...points) {
		CatmullRomTo(points, this.iterations, this.pathData);
		this.lastPointX = points[points.length - 2];
		this.lastPointY = points[points.length - 1];
		this.resetControlPoint();
		return this;
	},
	close() {
		var startX = this.pathData[0], startY = this.pathData[1];
		if (startX !== this.lastPointX || startY !== this.lastPointY) this.lineTo(startX, startY);
		this.closePath = true;
		this.resetControlPoint();
		return this;
	},
	end() {
		DuplicateLast(this.pathData);
		this.resetControlPoint();
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/geom/pathdata/RotateAround.js
var PointRotateAround$1 = __webpack_exports__Math.RotateAround;
var RotateAround$2 = function(centerX, centerY, angle, pathData) {
	var point = {
		x: 0,
		y: 0
	};
	for (var i = 0, cnt = pathData.length - 1; i < cnt; i += 2) {
		point.x = pathData[i];
		point.y = pathData[i + 1];
		PointRotateAround$1(point, centerX, centerY, angle);
		pathData[i] = point.x;
		pathData[i + 1] = point.y;
	}
	return pathData;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/geom/pathdata/Scale.js
var Scale = function(centerX, centerY, scaleX, scaleY, pathData) {
	for (var i = 0, cnt = pathData.length - 1; i < cnt; i += 2) {
		var x = pathData[i] - centerX;
		var y = pathData[i + 1] - centerY;
		x *= scaleX;
		y *= scaleY;
		pathData[i] = x + centerX;
		pathData[i + 1] = y + centerY;
	}
	return pathData;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/geom/pathdata/Offset.js
var Offset = function(x, y, pathData) {
	for (var i = 0, cnt = pathData.length - 1; i < cnt; i += 2) {
		pathData[i] += x;
		pathData[i + 1] += y;
	}
	return pathData;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/geom/pathdata/PathDataBuilder/TransformPointsMethods.js
var DegToRad$2 = __webpack_exports__Math.DegToRad;
var PointRotateAround = __webpack_exports__Math.RotateAround;
var TransformPointsMethods_default = {
	rotateAround(centerX, centerY, angle) {
		if (this.pathData.length === 0) return this;
		angle = DegToRad$2(angle);
		RotateAround$2(centerX, centerY, angle, this.pathData);
		var pathDataCnt = this.pathData.length;
		this.lastPointX = this.pathData[pathDataCnt - 2];
		this.lastPointY = this.pathData[pathDataCnt - 1];
		if (this.lastCX !== void 0) {
			var point = {
				x: this.lastCX,
				y: this.lastCY
			};
			PointRotateAround(point, centerX, centerY, angle);
			this.lastCX = point.x;
			this.lastCY = point.y;
		}
		return this;
	},
	scale(centerX, centerY, scaleX, scaleY) {
		if (this.pathData.length === 0) return this;
		Scale(centerX, centerY, scaleX, scaleY, this.pathData);
		var pathDataCnt = this.pathData.length;
		this.lastPointX = this.pathData[pathDataCnt - 2];
		this.lastPointY = this.pathData[pathDataCnt - 1];
		if (this.lastCX !== void 0) {
			this.lastCX = (this.lastCX - centerX) * scaleX + centerX;
			this.lastCY = (this.lastCY - centerY) * scaleY + centerY;
		}
		return this;
	},
	offset(x, y) {
		if (this.pathData.length === 0) return this;
		Offset(x, y, this.pathData);
		var pathDataCnt = this.pathData.length;
		this.lastPointX = this.pathData[pathDataCnt - 2];
		this.lastPointY = this.pathData[pathDataCnt - 1];
		if (this.lastCX !== void 0) {
			this.lastCX += x;
			this.lastCY += y;
		}
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/array/Copy.js
var Copy = function(dest, src, startIdx, endIdx) {
	if (startIdx === void 0) startIdx = 0;
	if (endIdx === void 0) endIdx = src.length;
	dest.length = endIdx - startIdx;
	for (var i = 0, len = dest.length; i < len; i++) dest[i] = src[i + startIdx];
	return dest;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/geom/pathdata/PathDataBuilder/SavePathDataMethods.js
var SavePathDataMethods_default = {
	savePathData() {
		if (this.pathDataSaved) return this;
		this.pathDataSave = [...this.pathData];
		this.pathData.length = 0;
		this.pathDataSaved = true;
		return this;
	},
	restorePathData() {
		if (!this.pathDataSaved) return this;
		Copy(this.pathData, this.pathDataSave);
		this.pathDataSave = void 0;
		this.pathDataSaved = false;
		this.firstPointX = this.pathData[0];
		this.firstPointY = this.pathData[1];
		this.lastPointX = this.pathData[this.pathData.length - 2];
		this.lastPointY = this.pathData[this.pathData.length - 1];
		this.resetControlPoint();
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/geom/pathdata/PathDataBuilder/PathSegmentMethods.js
var DistanceBetween$1 = __webpack_exports__Math.Distance.Between;
var Wrap = __webpack_exports__Math.Wrap;
var Linear$1 = __webpack_exports__Math.Linear;
var AppendFromPathSegment = function(srcPathData, accumulationLengths, startT, endT, destPathData) {
	if (endT === void 0) {
		endT = startT;
		startT = 0;
	}
	startT = WrapT(startT);
	endT = WrapT(endT);
	if (startT === endT) return;
	var totalPathLength = accumulationLengths[accumulationLengths.length - 1];
	var startL = totalPathLength * startT;
	var endL = totalPathLength * endT;
	if (startT < endT) AddPathSegment(srcPathData, accumulationLengths, startL, endL, destPathData);
	else {
		AddPathSegment(srcPathData, accumulationLengths, startL, totalPathLength, destPathData);
		AddPathSegment(srcPathData, accumulationLengths, 0, endL, destPathData);
	}
	DuplicateLast(destPathData);
};
var AddPathSegment = function(srcPathData, accumulationLengths, startL, endL, destPathData) {
	var skipState = startL > 0;
	for (var i = 0, cnt = accumulationLengths.length; i < cnt; i++) {
		var pIdx = i * 2;
		var d = accumulationLengths[i];
		if (skipState) {
			if (d < startL) continue;
			else if (d == startL) skipState = false;
			else {
				var deltaD = d - accumulationLengths[i - 1];
				var t = 1 - (d - startL) / deltaD;
				destPathData.push(GetInterpolation(srcPathData, pIdx - 2, pIdx, t));
				destPathData.push(GetInterpolation(srcPathData, pIdx - 1, pIdx + 1, t));
				skipState = false;
			}
		}
		if (d <= endL) {
			destPathData.push(srcPathData[pIdx]);
			destPathData.push(srcPathData[pIdx + 1]);
			if (d === endL) break;
		} else {
			var deltaD = d - accumulationLengths[i - 1];
			var t = 1 - (d - endL) / deltaD;
			destPathData.push(GetInterpolation(srcPathData, pIdx - 2, pIdx, t));
			destPathData.push(GetInterpolation(srcPathData, pIdx - 1, pIdx + 1, t));
			break;
		}
	}
};
var GetInterpolation = function(pathData, i0, i1, t) {
	var p0 = pathData[i0], p1 = pathData[i1];
	return Linear$1(p0, p1, t);
};
var WrapT = function(t) {
	if (t === 0) return 0;
	else if (t % 1 === 0) return 1;
	return Wrap(t, 0, 1);
};
var PathSegmentMethods_default = {
	updateAccumulationLengths() {
		if (this.accumulationLengths == null) this.accumulationLengths = [];
		else if (this.accumulationLengths.length === this.pathData.length / 2) return this;
		var accumulationLengths = this.accumulationLengths;
		var pathData = this.pathData;
		var prevX, prevY, x, y;
		var d, accumulationLength = 0;
		for (var i = 0, cnt = pathData.length; i < cnt; i += 2) {
			x = pathData[i];
			y = pathData[i + 1];
			d = prevX === void 0 ? 0 : DistanceBetween$1(prevX, prevY, x, y);
			accumulationLength += d;
			accumulationLengths.push(accumulationLength);
			prevX = x;
			prevY = y;
		}
		this.totalPathLength = accumulationLength;
		return this;
	},
	setDisplayPathSegment(startT, endT) {
		if (!this.pathDataSaved) {
			this.updateAccumulationLengths();
			this.savePathData();
		}
		this.pathData.length = 0;
		AppendFromPathSegment(this.pathDataSave, this.accumulationLengths, startT, endT, this.pathData);
		this.firstPointX = this.pathData[0];
		this.firstPointY = this.pathData[1];
		this.lastPointX = this.pathData[this.pathData.length - 2];
		this.lastPointY = this.pathData[this.pathData.length - 1];
		this.resetControlPoint();
		return this;
	},
	appendFromPathSegment(src, startT, endT) {
		if (startT === void 0) this.pathData.push(...src.pathData);
		else {
			src.updateAccumulationLengths();
			AppendFromPathSegment(src.pathData, src.accumulationLengths, startT, endT, this.pathData);
		}
		this.firstPointX = this.pathData[0];
		this.firstPointY = this.pathData[1];
		this.lastPointX = this.pathData[this.pathData.length - 2];
		this.lastPointY = this.pathData[this.pathData.length - 1];
		this.resetControlPoint();
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/geom/pathdata/PathDataBuilder/GraphicsMethods.js
var GraphicsMethods_default = { draw(graphics, isFill, isStroke) {
	var points = this.toPoints();
	if (isFill) graphics.fillPoints(points, this.closePath, this.closePath);
	if (isStroke) graphics.strokePoints(points, this.closePath, this.closePath);
	return this;
} };
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/geom/pathdata/ToPoints.js
var ToPoints = function(pathData, points) {
	if (points === void 0) points = [];
	for (var i = 0, cnt = pathData.length - 1; i < cnt; i += 2) points.push({
		x: pathData[i],
		y: pathData[i + 1]
	});
	return points;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/geom/pathdata/ToPolygon.js
var Polygon = __webpack_exports__Geom.Polygon;
var ToPolygon = function(pathData, polygon) {
	if (polygon === void 0) polygon = new Polygon();
	polygon.setTo(pathData);
	return polygon;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/geom/pathdata/PathDataBuilder/PathDataBuilder.js
var PathDataBuilder = class {
	constructor(pathData) {
		if (pathData === void 0) pathData = [];
		this.pathData = pathData;
		this.closePath = false;
		this.setIterations(32);
		this.firstPointX = void 0;
		this.firstPointY = void 0;
		this.lastPointX = void 0;
		this.lastPointY = void 0;
		this.lastCX = void 0;
		this.lastCY = void 0;
		this.lastControlType = void 0;
		this.pathTypeMismatchWarningEnable = true;
		this.accumulationLengths = void 0;
	}
	setIterations(iterations) {
		this.iterations = iterations;
		return this;
	}
	setPathTypeMismatchWarningEnable(enable) {
		if (enable === void 0) enable = true;
		this.pathTypeMismatchWarningEnable = enable;
		return this;
	}
	resetControlPoint() {
		this.lastCX = this.lastPointX;
		this.lastCY = this.lastPointY;
		this.lastControlType = void 0;
		return this;
	}
	toPoints() {
		return ToPoints(this.pathData);
	}
	toPolygon(polygon) {
		return ToPolygon(this.pathData, polygon);
	}
};
Object.assign(PathDataBuilder.prototype, AddPathMethods_default, TransformPointsMethods_default, SavePathDataMethods_default, PathSegmentMethods_default, GraphicsMethods_default);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/shape/shapes/geoms/lines/Lines.js
var Lines = class extends PathBase {
	constructor() {
		super();
		this.builder = new PathDataBuilder(this.pathData);
	}
	get iterations() {
		return this.builder.iterations;
	}
	set iterations(value) {
		this.dirty = this.dirty || this.builder.iterations !== value;
		this.builder.setIterations(value);
	}
	setIterations(iterations) {
		this.iterations = iterations;
		return this;
	}
	setPathTypeMismatchWarningEnable(enable) {
		this.builder.setPathTypeMismatchWarningEnable(enable);
		return this;
	}
	get lastPointX() {
		return this.builder.lastPointX;
	}
	get lastPointY() {
		return this.builder.lastPointY;
	}
	start() {
		this.builder.start();
		this.dirty = true;
		return this;
	}
	startAt(x, y) {
		this.builder.startAt(x, y);
		this.dirty = true;
		return this;
	}
	lineTo(x, y, relative) {
		this.builder.lineTo(x, y, relative);
		this.dirty = true;
		return this;
	}
	verticalLineTo(x, relative) {
		this.builder.verticalLineTo(x, relative);
		this.dirty = true;
		return this;
	}
	horizontalLineTo(y, relative) {
		this.builder.horizontalLineTo(y, relative);
		this.dirty = true;
		return this;
	}
	ellipticalArc(centerX, centerY, radiusX, radiusY, startAngle, endAngle, anticlockwise) {
		this.builder.ellipticalArc(centerX, centerY, radiusX, radiusY, startAngle, endAngle, anticlockwise);
		this.dirty = true;
		return this;
	}
	arc(centerX, centerY, radius, startAngle, endAngle, anticlockwise) {
		this.builder.arc(centerX, centerY, radius, startAngle, endAngle, anticlockwise);
		this.dirty = true;
		return this;
	}
	quadraticBezierTo(cx, cy, x, y) {
		this.builder.quadraticBezierTo(cx, cy, x, y);
		this.dirty = true;
		return this;
	}
	smoothQuadraticBezierTo(x, y) {
		this.builder.smoothQuadraticBezierTo(x, y);
		this.dirty = true;
		return this;
	}
	cubicBezierTo(cx0, cy0, cx1, cy1, x, y) {
		this.builder.cubicBezierTo(cx0, cy0, cx1, cy1, x, y);
		this.dirty = true;
		return this;
	}
	smoothCubicBezierTo(cx1, cy1, x, y) {
		this.builder.smoothCubicBezierTo(cx1, cy1, x, y);
		this.dirty = true;
		return this;
	}
	catmullRomTo(...points) {
		this.builder.catmullRomTo(...points);
		this.dirty = true;
		return this;
	}
	close() {
		this.builder.close();
		this.closePath = this.builder.closePath;
		this.dirty = true;
		return this;
	}
	end() {
		this.builder.end();
		this.dirty = true;
		return this;
	}
	rotateAround(centerX, centerY, angle) {
		this.builder.rotateAround(centerX, centerY, angle);
		this.dirty = true;
		return this;
	}
	scale(centerX, centerY, scaleX, scaleY) {
		this.builder.scale(centerX, centerY, scaleX, scaleY);
		this.dirty = true;
		return this;
	}
	offset(x, y) {
		this.builder.offset(x, y);
		this.dirty = true;
		return this;
	}
	toPolygon(polygon) {
		return this.builder.toPolygon(polygon);
	}
	appendPathFrom(src, startT, endT) {
		this.builder.appendFromPathSegment(src.builder, startT, endT);
		return this;
	}
	copyPathFrom(src, startT, endT) {
		this.builder.clear().appendFromPathSegment(src.builder, startT, endT);
		return this;
	}
	setDisplayPathSegment(startT, endT) {
		this.builder.setDisplayPathSegment(startT, endT);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/shape/shapes/geoms/rectangle/Rectangle.js
var Utils = __webpack_exports__Renderer.WebGL.Utils;
var Rectangle$1 = class extends BaseGeom {
	constructor(x, y, width, height) {
		if (x === void 0) x = 0;
		if (y === void 0) y = 0;
		if (width === void 0) width = 0;
		if (height === void 0) height = width;
		super();
		this.pathData = [];
		this.isDashed = false;
		this.strokePathData = void 0;
		this.strokePathMask = void 0;
		this.dashPattern = void 0;
		this.dashOffset = 0;
		this.closePath = true;
		this.setTopLeftPosition(x, y);
		this.setSize(width, height);
	}
	get x() {
		return this._x;
	}
	set x(value) {
		this.dirty = this.dirty || this._x !== value;
		this._x = value;
	}
	get y() {
		return this._y;
	}
	set y(value) {
		this.dirty = this.dirty || this._y !== value;
		this._y = value;
	}
	setTopLeftPosition(x, y) {
		this.x = x;
		this.y = y;
		return this;
	}
	get width() {
		return this._width;
	}
	set width(value) {
		this.dirty = this.dirty || this._width !== value;
		this._width = value;
	}
	get height() {
		return this._height;
	}
	set height(value) {
		this.dirty = this.dirty || this._height !== value;
		this._height = value;
	}
	setSize(width, height) {
		this.width = width;
		this.height = height;
		return this;
	}
	get centerX() {
		return this.x + this.width / 2;
	}
	set centerX(value) {
		this.x = value - this.width / 2;
	}
	get centerY() {
		return this.y + this.height / 2;
	}
	set centerY(value) {
		this.y = value - this.height / 2;
	}
	setCenterPosition(x, y) {
		this.centerX = x;
		this.centerY = y;
		return this;
	}
	updateData() {
		this.pathData.length = 0;
		var x0 = this.x, x1 = x0 + this.width, y0 = this.y, y1 = y0 + this.height;
		this.pathData.push(x0, y0);
		this.pathData.push(x1, y0);
		this.pathData.push(x1, y1);
		this.pathData.push(x0, y1);
		this.pathData.push(x0, y0);
		super.updateData();
		this.buildStrokePath();
		return this;
	}
	webglRender(drawingContext, submitter, calcMatrix, gameObject, alpha, dx, dy) {
		if (this.isFilled) {
			var fillTintColor = Utils.getTintAppendFloatAlpha(this.fillColor, this.fillAlpha * alpha);
			(gameObject.customRenderNodes.FillRect || gameObject.defaultRenderNodes.FillRect).run(drawingContext, calcMatrix, submitter, -dx + this.x, -dy + this.y, this.width, this.height, fillTintColor, fillTintColor, fillTintColor, fillTintColor);
		}
		if (this.isStroked) StrokePathWebGL(drawingContext, submitter, calcMatrix, gameObject, this, alpha, dx, dy);
	}
	canvasRender(ctx, dx, dy) {
		if (this.isFilled) {
			FillStyleCanvas(ctx, this);
			ctx.fillRect(-dx, -dy, this.width, this.height);
		}
		if (this.isStroked) StrokePathCanvas(ctx, this, dx, dy);
	}
};
Object.assign(Rectangle$1.prototype, Methods$6);
__webpack_exports__Utils.Objects.GetValue;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/shape/shapes/geoms/triangle/Triangle.js
var Earcut = __webpack_exports__Geom.Polygon.Earcut;
var Triangle = class extends BaseGeom {
	constructor(x0, y0, x1, y1, x2, y2) {
		if (x0 === void 0) x0 = 0;
		if (y0 === void 0) y0 = 0;
		if (x1 === void 0) x1 = 0;
		if (y1 === void 0) y1 = 0;
		if (x2 === void 0) x2 = 0;
		if (y2 === void 0) y2 = 0;
		super();
		this.pathData = [];
		this.isDashed = false;
		this.strokePathData = void 0;
		this.strokePathMask = void 0;
		this.dashPattern = void 0;
		this.dashOffset = 0;
		this.pathIndexes = [];
		this.closePath = true;
		this.setP0(x0, y0);
		this.setP1(x1, y1);
		this.setP2(x2, y2);
	}
	get x0() {
		return this._x0;
	}
	set x0(value) {
		this.dirty = this.dirty || this._x0 !== value;
		this._x0 = value;
	}
	get y0() {
		return this._y0;
	}
	set y0(value) {
		this.dirty = this.dirty || this._y0 !== value;
		this._y0 = value;
	}
	setP0(x, y) {
		this.x0 = x;
		this.y0 = y;
		return this;
	}
	get x1() {
		return this._x1;
	}
	set x1(value) {
		this.dirty = this.dirty || this._x1 !== value;
		this._x1 = value;
	}
	get y1() {
		return this._y1;
	}
	set y1(value) {
		this.dirty = this.dirty || this._y1 !== value;
		this._y1 = value;
	}
	setP1(x, y) {
		this.x1 = x;
		this.y1 = y;
		return this;
	}
	get x2() {
		return this._x2;
	}
	set x2(value) {
		this.dirty = this.dirty || this._x2 !== value;
		this._x2 = value;
	}
	get y2() {
		return this._y2;
	}
	set y2(value) {
		this.dirty = this.dirty || this._y2 !== value;
		this._y2 = value;
	}
	setP2(x, y) {
		this.dirty = this.dirty || this.x2 !== x || this.y2 !== y;
		this.x2 = x;
		this.y2 = y;
		return this;
	}
	updateData() {
		this.pathData.length = 0;
		this.pathData.push(this.x0, this.y0);
		this.pathData.push(this.x1, this.y1);
		this.pathData.push(this.x2, this.y2);
		this.pathData.push(this.x0, this.y0);
		this.pathIndexes = Earcut(this.pathData);
		super.updateData();
		this.buildStrokePath();
		return this;
	}
	webglRender(drawingContext, submitter, calcMatrix, gameObject, alpha, dx, dy) {
		if (this.isFilled) FillPathWebGL(drawingContext, submitter, calcMatrix, gameObject, this, alpha, dx, dy);
		if (this.isStroked) StrokePathWebGL(drawingContext, submitter, calcMatrix, gameObject, this, alpha, dx, dy);
	}
	canvasRender(ctx, dx, dy) {
		if (this.isFilled) FillPathCanvas(ctx, this, dx, dy);
		if (this.isStroked) StrokePathCanvas(ctx, this, dx, dy);
	}
};
Object.assign(Triangle.prototype, Methods$6);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/shape/lineprogress/UpdateShapes.js
var UpdateShapes = function() {
	var skewX = this.skewX;
	var width = this.width - Math.abs(skewX);
	var height = this.height;
	var trackFill = this.getShape("trackFill");
	trackFill.fillStyle(this.trackColor);
	if (trackFill.isFilled) BuildRectangle(trackFill, 0, 0, width, height, skewX);
	var bar = this.getShape("bar");
	bar.fillStyle(this.barColor);
	if (bar.isFilled) {
		var barX0, barX1;
		if (!this.rtl) {
			barX0 = 0;
			barX1 = width * this.value;
		} else {
			barX0 = width * (1 - this.value);
			barX1 = width;
		}
		BuildRectangle(bar, barX0, 0, barX1, height, skewX);
	}
	var trackStroke = this.getShape("trackStroke");
	trackStroke.lineStyle(this.trackStrokeThickness, this.trackStrokeColor);
	if (trackStroke.isStroked) BuildRectangle(trackStroke, 0, 0, width, height, skewX);
};
var BuildRectangle = function(lines, x0, y0, x1, y1, skewX) {
	var startX = (x0 + x1) / 2;
	if (skewX >= 0) lines.startAt(startX + skewX, y0).lineTo(x1 + skewX, y0).lineTo(x1, y1).lineTo(x0, y1).lineTo(x0 + skewX, y0).lineTo(startX + skewX, y0);
	else lines.startAt(startX, y0).lineTo(x1, y0).lineTo(x1 - skewX, y1).lineTo(x0 - skewX, y1).lineTo(x0, y0).lineTo(startX, y0);
	lines.close();
	return lines;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/shape/lineprogress/LineProgress.js
var GetValue$36 = __webpack_exports__Utils.Objects.GetValue;
var IsPlainObject$7 = __webpack_exports__Utils.Objects.IsPlainObject;
var LineProgress = class extends ProgressBase_default(BaseShapes) {
	constructor(scene, x, y, width, height, barColor, value, config) {
		if (IsPlainObject$7(x)) {
			config = x;
			x = config.x;
			y = config.y;
			width = config.width;
			height = config.height;
			barColor = config.barColor;
			value = config.value;
		} else if (IsPlainObject$7(width)) {
			config = width;
			width = config.width;
			height = config.height;
			barColor = config.barColor;
			value = config.value;
		} else if (IsPlainObject$7(barColor)) {
			config = barColor;
			barColor = config.barColor;
			value = config.value;
		}
		if (x === void 0) x = 0;
		if (y === void 0) y = 0;
		if (width === void 0) width = 2;
		if (height === void 0) height = width;
		if (value === void 0) value = 0;
		super(scene, x, y, width, height, config);
		this.type = "rexLineProgress";
		this.bootProgressBase(config);
		this.addShape(new Lines().setName("trackFill")).addShape(new Lines().setName("bar")).addShape(new Lines().setName("trackStroke"));
		this.setTrackColor(GetValue$36(config, "trackColor", void 0));
		this.setBarColor(barColor);
		this.setTrackStroke(GetValue$36(config, "trackStrokeThickness", 2), GetValue$36(config, "trackStrokeColor", void 0));
		this.setSkewX(GetValue$36(config, "skewX", 0));
		this.setRTL(GetValue$36(config, "rtl", false));
		this.setValue(value);
	}
	get trackColor() {
		return this._trackColor;
	}
	set trackColor(value) {
		this.dirty = this.dirty || this._trackColor != value;
		this._trackColor = value;
	}
	setTrackColor(color) {
		this.trackColor = color;
		return this;
	}
	get trackStrokeColor() {
		return this._trackStrokeColor;
	}
	set trackStrokeColor(value) {
		this.dirty = this.dirty || this._trackStrokeColor != value;
		this._trackStrokeColor = value;
	}
	get trackStrokeThickness() {
		return this._trackStrokeThickness;
	}
	set trackStrokeThickness(value) {
		this.dirty = this.dirty || this._trackStrokeThickness != value;
		this._trackStrokeThickness = value;
	}
	setTrackStroke(lineWidth, color) {
		this.trackStrokeThickness = lineWidth;
		this.trackStrokeColor = color;
		return this;
	}
	get barColor() {
		return this._barColor;
	}
	set barColor(value) {
		this.dirty = this.dirty || this._barColor != value;
		this._barColor = value;
	}
	setBarColor(color) {
		this.barColor = color;
		return this;
	}
	get skewX() {
		return this._skewX;
	}
	set skewX(value) {
		this.dirty = this.dirty || this._skewX != value;
		this._skewX = value;
	}
	setSkewX(value) {
		this.skewX = value;
		return this;
	}
	get rtl() {
		return this._rtl;
	}
	set rtl(value) {
		value = !!value;
		this.dirty = this.dirty || this._rtl != value;
		this._rtl = value;
	}
	setRTL(enable) {
		if (enable === void 0) enable = true;
		this.rtl = enable;
		return this;
	}
};
var Methods$5 = { updateShapes: UpdateShapes };
Object.assign(LineProgress.prototype, Methods$5);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/lineprogress/LineProgress.js
var LineProgress_default = LineProgress;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/object/SetValue.js
var IsNil = function(value) {
	return value === null || value === void 0;
};
var IsObjectLike = function(value) {
	return value !== null && typeof value === "object";
};
var NormalizePath = function(path, delimiter) {
	if (Array.isArray(path)) {} else if (typeof path !== "string") path = [];
	else if (path.trim() === "") path = [];
	else path = path.split(delimiter).filter(Boolean);
	return path;
};
/**
* Set a nested value into target by path (mutates target).
*
* - If keys is a string and does NOT contain delimiter, write directly.
* - Intermediate non-plain-object values are always overwritten with {}.
*
* @param {object} target
* @param {string|string[]} keys
* @param {*} value
* @param {string} [delimiter='.']
* @returns {object} the same target reference
*/
var SetValue = function(target, keys, value, delimiter = ".") {
	if (!IsObjectLike(target)) return target;
	if (IsNil(keys) || keys === "" || Array.isArray(keys) && keys.length === 0) return target;
	if (typeof keys === "string" && keys.indexOf(delimiter) === -1 || typeof keys === "number") {
		target[keys] = value;
		return target;
	}
	var pathSegments = NormalizePath(keys, delimiter);
	if (pathSegments.length === 0) return target;
	var cursor = target;
	var pathSegmentsCount = pathSegments.length;
	for (var index = 0; index < pathSegmentsCount - 1; index++) {
		var segment = pathSegments[index];
		var next = cursor[segment];
		if (!IsObjectLike(next)) cursor[segment] = {};
		cursor = cursor[segment];
	}
	cursor[pathSegments[pathSegmentsCount - 1]] = value;
	return target;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/statesbarrectangle/StatesBarRectangle.js
var StatesBarRectangle = class extends LineProgress_default {
	constructor(scene, config) {
		if (config === void 0) config = {};
		if (!config.hasOwnProperty("value")) config.value = 0;
		if (!config.hasOwnProperty("hover.bar")) config["hover.bar"] = true;
		if (!config.hasOwnProperty("easeDuration")) config.easeDuration = 200;
		if (!config.hasOwnProperty("ease")) config.ease = "Quad";
		SetValue(config, "easeValue.duration", config.easeDuration);
		SetValue(config, "easeValue.ease", config.ease);
		super(scene, config);
		this.type = "rexStatesBarRectangleShape";
		this.barState = false;
		config.style = this;
		config.propertiesMap = PropertiesMap;
		this.addStyleManager(config);
		delete config.style;
		delete config.propertiesMap;
	}
	get bar() {
		return this.barState;
	}
	set bar(value) {
		value = !!value;
		if (this.barState === value) return;
		this.barState = value;
		this.easeValueTo(this.barState ? 1 : 0);
	}
};
var PropertiesMap = {
	color: "trackColor",
	strokeColor: "trackStrokeColor",
	strokeWidth: "trackStrokeThickness"
};
Object.assign(StatesBarRectangle.prototype, HelperMethods_default);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/object/HasProperty.js
var HasProperty = function(obj, prop) {
	if (!obj) return false;
	if (obj.hasOwnProperty(prop)) return true;
	while (obj) {
		if (Object.getOwnPropertyDescriptor(obj, prop)) return true;
		obj = obj.__proto__;
	}
	return false;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/renderer/filterpluginbase/GetFilterList.js
var GetFilterList = function(gameObject, external) {
	if (external === void 0) external = false;
	if (!gameObject.filters) gameObject.enableFilters().focusFilters();
	return !external ? gameObject.filters.internal : gameObject.filters.external;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/AddClearEffectCallback.js
var AddClearEffectCallback = function(gameObject, effectSwitchName) {
	if (!gameObject._effectSwitchNames) {
		gameObject._effectSwitchNames = [];
		gameObject.clearAllEffects = function() {
			var effectSwitchNames = gameObject._effectSwitchNames;
			for (var i = 0, cnt = effectSwitchNames.length; i < cnt; i++) gameObject[effectSwitchNames[i]] = null;
			return gameObject;
		};
		gameObject.on("destroy", gameObject.clearAllEffects, gameObject);
	}
	gameObject._effectSwitchNames.push(effectSwitchName);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/AddBarrelProperties.js
var AddBarrelProperties = function(gameObject) {
	if (HasProperty(gameObject, "barrel")) return gameObject;
	var filterList = GetFilterList(gameObject);
	var barrel;
	Object.defineProperty(gameObject, "barrel", {
		get: function() {
			return barrel;
		},
		set: function(value) {
			if (barrel === value) return;
			barrel = value;
			if (barrel === null || barrel === false) {
				if (gameObject._barrelEffect) {
					filterList.remove(gameObject._barrelEffect);
					gameObject._barrelEffect = void 0;
				}
			} else {
				if (!gameObject._barrelEffect) gameObject._barrelEffect = filterList.addBarrel().setPaddingOverride(null);
				gameObject._barrelEffect.amount = barrel;
			}
		}
	});
	gameObject.barrel = null;
	AddClearEffectCallback(gameObject, "barrel");
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/colormatrix/AddColorMatrixEffectPropertiesBase.js
var AddColorMatrixEffectPropertiesBase = function(gameObject, effectName, inputMode) {
	if (HasProperty(gameObject, effectName)) return gameObject;
	var filterList = GetFilterList(gameObject);
	var EffectInstancePropertyName = `_${effectName}Effect`;
	var currentValue;
	Object.defineProperty(gameObject, effectName, {
		get: function() {
			return currentValue;
		},
		set: function(value) {
			if (currentValue === value) return;
			currentValue = value;
			if (currentValue === null || currentValue === false) {
				if (gameObject[EffectInstancePropertyName]) {
					filterList.remove(gameObject[EffectInstancePropertyName]);
					gameObject[EffectInstancePropertyName] = void 0;
				}
			} else {
				if (!gameObject[EffectInstancePropertyName]) gameObject[EffectInstancePropertyName] = filterList.addColorMatrix();
				gameObject[EffectInstancePropertyName].colorMatrix[effectName](inputMode === 1 ? value : void 0);
			}
		}
	});
	gameObject[effectName] = null;
	AddClearEffectCallback(gameObject, effectName);
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/colormatrix/AddBlackWhiteProperties.js
var AddBlackWhiteProperties = function(gameObject) {
	AddColorMatrixEffectPropertiesBase(gameObject, "blackWhite");
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/AddBlockyProperties.js
var AddBlockyProperties = function(gameObject) {
	if (HasProperty(gameObject, "blockySize")) return gameObject;
	var filterList = GetFilterList(gameObject);
	var blockySize, blockyOffsetX = 0, blockyOffsetY = 0;
	Object.defineProperty(gameObject, "blockySize", {
		get: function() {
			return blockySize;
		},
		set: function(value) {
			if (blockySize === value) return;
			blockySize = value;
			if (blockySize === null || blockySize === false) {
				if (gameObject._blockyEffect) {
					filterList.remove(gameObject._blockyEffect);
					gameObject._blockyEffect = void 0;
				}
			} else {
				if (!gameObject._blockyEffect) gameObject._blockyEffect = filterList.addBlocky({
					size: blockySize,
					offset: {
						x: blockyOffsetX,
						y: blockyOffsetY
					}
				});
				gameObject._blockyEffect.size.x = blockySize;
				gameObject._blockyEffect.size.y = blockySize;
			}
		}
	});
	Object.defineProperty(gameObject, "blockyOffsetX", {
		get: function() {
			return blockyOffsetX;
		},
		set: function(value) {
			if (blockyOffsetX === value) return;
			blockyOffsetX = value;
			if (gameObject._blockyEffect) gameObject._blockyEffect.offset.x = blockyOffsetX;
		}
	});
	Object.defineProperty(gameObject, "blockyOffsetY", {
		get: function() {
			return blockyOffsetY;
		},
		set: function(value) {
			if (blockyOffsetY === value) return;
			blockyOffsetY = value;
			if (gameObject._blockyEffect) gameObject._blockyEffect.offset.y = blockyOffsetY;
		}
	});
	AddClearEffectCallback(gameObject, "blockySize");
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/AddBloomProperties.js
var AddBloomProperties = function(gameObject) {
	if (HasProperty(gameObject, "bloomColor")) return gameObject;
	var filterList = GetFilterList(gameObject);
	var bloomColor, bloomOffsetX = 1, bloomOffsetY = 1, bloomBlurStrength = 1, bloomStrength = 1, bloomSteps = 4;
	var AddBloomEffect = function() {
		gameObject._bloom = __webpack_exports__Actions.AddEffectBloom(gameObject, {
			useInternal: true,
			blurRadius: Math.max(bloomOffsetX, bloomOffsetY),
			blurSteps: bloomSteps,
			blendAmount: bloomStrength
		})[0];
		gameObject._bloom.threshold.active = false;
		gameObject._bloom.blur.x = bloomOffsetX;
		gameObject._bloom.blur.y = bloomOffsetY;
		gameObject._bloom.blur.strength = bloomBlurStrength;
		gameObject._bloom.blur.color = bloomColor;
	};
	var RemoveBloomEffect = function() {
		if (gameObject._bloom) {
			filterList.remove(gameObject._bloom.parallelFilters);
			gameObject._bloom = void 0;
		}
	};
	Object.defineProperty(gameObject, "bloomColor", {
		get: function() {
			return bloomColor;
		},
		set: function(value) {
			if (bloomColor === value) return;
			bloomColor = value;
			if (bloomColor === null || bloomColor === false) RemoveBloomEffect();
			else {
				if (!gameObject._bloom) AddBloomEffect();
				gameObject._bloom.blur.color = bloomColor;
			}
		}
	});
	Object.defineProperty(gameObject, "bloomOffsetX", {
		get: function() {
			return bloomOffsetX;
		},
		set: function(value) {
			if (bloomOffsetX === value) return;
			bloomOffsetX = value;
			if (gameObject._bloom) gameObject._bloom.blur.x = bloomOffsetX;
		}
	});
	Object.defineProperty(gameObject, "bloomOffsetY", {
		get: function() {
			return bloomOffsetY;
		},
		set: function(value) {
			if (bloomOffsetY === value) return;
			bloomOffsetY = value;
			if (gameObject._bloom) gameObject._bloom.blur.y = bloomOffsetY;
		}
	});
	Object.defineProperty(gameObject, "bloomBlurStrength", {
		get: function() {
			return bloomBlurStrength;
		},
		set: function(value) {
			if (bloomBlurStrength === value) return;
			bloomBlurStrength = value;
			if (gameObject._bloom) gameObject._bloom.blur.strength = bloomBlurStrength;
		}
	});
	Object.defineProperty(gameObject, "bloomStrength", {
		get: function() {
			return bloomStrength;
		},
		set: function(value) {
			if (bloomStrength === value) return;
			bloomStrength = value;
			if (gameObject._bloom) gameObject._bloom.parallelFilters.blend.amount = bloomStrength;
		}
	});
	Object.defineProperty(gameObject, "bloomSteps", {
		get: function() {
			return bloomSteps;
		},
		set: function(value) {
			if (bloomSteps === value) return;
			bloomSteps = value;
			if (gameObject._bloom) gameObject._bloom.blur.steps = bloomSteps;
		}
	});
	gameObject.bloomColor = null;
	AddClearEffectCallback(gameObject, "bloomColor");
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/AddBlurProperties.js
var AddBlurProperties = function(gameObject) {
	if (HasProperty(gameObject, "blurColor")) return gameObject;
	var filterList = GetFilterList(gameObject);
	var blurColor, blurQuality = 0, blurX = 1, blurY = 1, blurStrength = 1, blurSteps = 4;
	Object.defineProperty(gameObject, "blurColor", {
		get: function() {
			return blurColor;
		},
		set: function(value) {
			if (blurColor === value) return;
			blurColor = value;
			if (blurColor === null || blurColor === false) {
				if (gameObject._blur) {
					filterList.remove(gameObject._blur);
					gameObject._blur = void 0;
				}
			} else {
				if (!gameObject._blur) gameObject._blur = filterList.addBlur(blurQuality, blurX, blurY, blurStrength, blurColor, blurSteps);
				gameObject._blur.color = blurColor;
			}
		}
	});
	Object.defineProperty(gameObject, "blurQuality", {
		get: function() {
			return blurQuality;
		},
		set: function(value) {
			if (blurQuality === value) return;
			blurQuality = value;
			if (gameObject._blur) gameObject._blur.quality = blurQuality;
		}
	});
	Object.defineProperty(gameObject, "blurX", {
		get: function() {
			return blurX;
		},
		set: function(value) {
			if (blurX === value) return;
			blurX = value;
			if (gameObject._blur) gameObject._blur.x = blurX;
		}
	});
	Object.defineProperty(gameObject, "blurY", {
		get: function() {
			return blurY;
		},
		set: function(value) {
			if (blurY === value) return;
			blurY = value;
			if (gameObject._blur) gameObject._blur.y = blurY;
		}
	});
	Object.defineProperty(gameObject, "blurStrength", {
		get: function() {
			return blurStrength;
		},
		set: function(value) {
			if (blurStrength === value) return;
			blurStrength = value;
			if (gameObject._blur) gameObject._blur.strength = blurStrength;
		}
	});
	Object.defineProperty(gameObject, "blurSteps", {
		get: function() {
			return blurSteps;
		},
		set: function(value) {
			if (blurSteps === value) return;
			blurSteps = value;
			if (gameObject._blur) gameObject._blur.steps = blurSteps;
		}
	});
	gameObject.blurColor = null;
	AddClearEffectCallback(gameObject, "blurColor");
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/AddBokehProperties.js
var AddBokehProperties = function(gameObject) {
	if (HasProperty(gameObject, "bokehRadius")) return gameObject;
	var filterList = GetFilterList(gameObject);
	var bokehRadius, bokehAmount = 1, bokehContrast = .2;
	Object.defineProperty(gameObject, "bokehRadius", {
		get: function() {
			return bokehRadius;
		},
		set: function(value) {
			if (bokehRadius === value) return;
			bokehRadius = value;
			if (bokehRadius === null || bokehRadius === false) {
				if (gameObject._bokeh) {
					filterList.remove(gameObject._bokeh);
					gameObject._bokeh = void 0;
				}
			} else {
				if (!gameObject._bokeh) gameObject._bokeh = filterList.addBokeh(bokehRadius, bokehAmount, bokehContrast);
				gameObject._bokeh.radius = bokehRadius;
			}
		}
	});
	Object.defineProperty(gameObject, "bokehAmount", {
		get: function() {
			return bokehAmount;
		},
		set: function(value) {
			if (bokehAmount === value) return;
			bokehAmount = value;
			if (gameObject._bokeh) gameObject._bokeh.amount = bokehAmount;
		}
	});
	Object.defineProperty(gameObject, "bokehContrast", {
		get: function() {
			return bokehContrast;
		},
		set: function(value) {
			if (bokehContrast === value) return;
			bokehContrast = value;
			if (gameObject._bokeh) gameObject._bokeh.contrast = bokehContrast;
		}
	});
	gameObject.bokehRadius = null;
	AddClearEffectCallback(gameObject, "bokehRadius");
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/colormatrix/AddBrightnessProperties.js
var AddBrightnessProperties = function(gameObject) {
	AddColorMatrixEffectPropertiesBase(gameObject, "brightness", 1);
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/colormatrix/AddBrownProperties.js
var AddBrownProperties = function(gameObject) {
	AddColorMatrixEffectPropertiesBase(gameObject, "brown");
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/renderer/filterpluginbase/RegisterFilter.js
var RegisterFilter = function(game, FilterClass) {
	var filterName = FilterClass.FilterName;
	var renderNodes = GetGame(game).renderer.renderNodes;
	if (renderNodes.hasNode(filterName)) return false;
	renderNodes.addNodeConstructor(filterName, FilterClass);
	return true;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/renderer/AddFilterListMethod.js
var AddFilterListMethod = function(name, callback) {
	var FilterListComponent = __webpack_exports__GameObjects.Components.FilterList.prototype;
	if (FilterListComponent[name]) return;
	FilterListComponent[name] = callback;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/shaders/circle/const.js
var FilterName$2 = "FilterP3Circle";
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/shaders/circle/circle-frag.js
var frag$2 = `\
#pragma phaserTemplate(shaderName)

#ifdef GL_FRAGMENT_PRECISION_HIGH
#define highmedp highp
#else
#define highmedp mediump
#endif
precision highmedp float;

// Scene buffer
uniform sampler2D uMainSampler; 
varying vec2 outTexCoord;

// Effect parameters
uniform vec2 texSize;
uniform vec3 color;
uniform vec4 backgroundColor;
uniform vec3 config;

#pragma phaserTemplate(fragmentHeader)

void main (void) {
    float thickness = config.x;
    float scale = config.y;
    float feather = config.z;

    vec4 texture = texture2D(uMainSampler, outTexCoord);

    vec2 position = (gl_FragCoord.xy / texSize.xy) * 2.0 - 1.0;

    float aspectRatio = texSize.x / texSize.y;

    position.x *= aspectRatio;

    float grad = length(position);

    //  height > width
    float outer = aspectRatio;
    float inner = outer - (thickness * 2.0 / texSize.y);

    //  width > height
    if (aspectRatio >= 1.0)
    {
        float f = 2.0 + (texSize.y / texSize.x);
        outer = 1.0;
        inner = 1.0 - (thickness * f / texSize.x);
    }

    outer *= scale;
    inner *= scale;

    float circle = smoothstep(outer, outer - 0.01, grad);

    float ring = circle - smoothstep(inner, inner - feather, grad);

    texture = mix(backgroundColor * backgroundColor.a, texture, texture.a);

    texture = (texture * (circle - ring));

    gl_FragColor = vec4(texture.rgb + (ring * color), texture.a);
}
`;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/shaders/circle/CircleFilter.js
var CircleFilter = class extends __webpack_exports__Renderer.WebGL.RenderNodes.BaseFilterShader {
	static FilterName = FilterName$2;
	constructor(manager) {
		super(FilterName$2, manager, null, frag$2);
	}
	setupUniforms(controller, drawingContext) {
		const programManager = this.programManager;
		programManager.setUniform("texSize", [drawingContext.width, drawingContext.height]);
		programManager.setUniform("color", controller.glcolor);
		programManager.setUniform("backgroundColor", controller.glcolor2);
		programManager.setUniform("config", [
			controller.thickness,
			controller.scale,
			controller.feather
		]);
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/shaders/circle/CircleController.js
var GetValue$35 = __webpack_exports__Utils.Objects.GetValue;
var CircleController = class extends __webpack_exports__Filters.Controller {
	static FilterName = FilterName$2;
	constructor(camera, config) {
		super(camera, FilterName$2);
		this.thickness = 8;
		this.scale = 1;
		this.feather = .005;
		this.glcolor = [
			1,
			.2,
			.7
		];
		this.glcolor2 = [
			1,
			0,
			0,
			.4
		];
		this.resetFromJSON(config);
	}
	resetFromJSON(o) {
		this.setThickness(GetValue$35(o, "thickness", 8));
		this.setScale(GetValue$35(o, "scale", 1));
		this.setFeather(GetValue$35(o, "feather", .005));
		this.setColor(GetValue$35(o, "color", 16724914));
		this.setBackgroundColor(GetValue$35(o, "backgroundColor", 16711680));
		this.setBackgroundAlpha(GetValue$35(o, "backgroundAlpha", .4));
		return this;
	}
	get color() {
		var color = this.glcolor;
		return (color[0] * 255 << 16) + (color[1] * 255 << 8) + (color[2] * 255 | 0);
	}
	set color(value) {
		var color = this.glcolor;
		color[0] = (value >> 16 & 255) / 255;
		color[1] = (value >> 8 & 255) / 255;
		color[2] = (value & 255) / 255;
	}
	get backgroundColor() {
		var color = this.glcolor2;
		return (color[0] * 255 << 16) + (color[1] * 255 << 8) + (color[2] * 255 | 0);
	}
	set backgroundColor(value) {
		var color = this.glcolor2;
		color[0] = (value >> 16 & 255) / 255;
		color[1] = (value >> 8 & 255) / 255;
		color[2] = (value & 255) / 255;
	}
	get backgroundAlpha() {
		return this.glcolor2[3];
	}
	set backgroundAlpha(value) {
		var color = this.glcolor2;
		color[3] = value;
	}
	setThickness(thickness) {
		this.thickness = thickness;
		return this;
	}
	setScale(scale) {
		this.scale = scale;
		return this;
	}
	setFeather(feather) {
		this.feather = feather;
		return this;
	}
	setColor(color) {
		this.color = color;
		return this;
	}
	setBackgroundColor(color) {
		this.backgroundColor = color;
		return this;
	}
	setBackgroundAlpha(alpha) {
		this.backgroundAlpha = alpha;
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/shaders/p3fx/InstallCircleFX.js
var InstallCircleFX = function(game) {
	game = GetGame(game);
	if (!RegisterFilter(game, CircleFilter)) return false;
	AddFilterListMethod("addP3Bloom", function(color, offsetX, offsetY, blurStrength, strength, steps) {
		if (color === void 0) color = 16777215;
		if (offsetX === void 0) offsetX = 1;
		if (offsetY === void 0) offsetY = 1;
		if (blurStrength === void 0) blurStrength = 1;
		if (strength === void 0) strength = 1;
		if (steps === void 0) steps = 4;
		return this.add(new BloomController(this.camera, {
			color,
			offsetX,
			offsetY,
			blurStrength,
			strength,
			steps
		}));
	});
	AddFilterListMethod("addP3Circle", function(thickness, color, backgroundColor, scale, feather) {
		if (thickness === void 0) thickness = 8;
		if (color === void 0) color = 16724914;
		if (backgroundColor === void 0) backgroundColor = 16711680;
		if (scale === void 0) scale = 1;
		if (feather === void 0) feather = .005;
		return this.add(new CircleController(this.camera, {
			thickness,
			color,
			backgroundColor,
			scale,
			feather
		}));
	});
	return true;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/AddCircleProperties.js
var AddCircleProperties = function(gameObject) {
	if (HasProperty(gameObject, "circleColor")) return gameObject;
	InstallCircleFX(gameObject);
	var filterList = GetFilterList(gameObject);
	var circleColor, circleThickness = 8, circleBackgroundColor = 0, circleBackgroundAlpha = .4, circleScale = 1, circleFeather = .005;
	Object.defineProperty(gameObject, "circleColor", {
		get: function() {
			return circleColor;
		},
		set: function(value) {
			if (circleColor === value) return;
			circleColor = value;
			if (circleColor === null || circleColor === false) {
				if (gameObject._circle) {
					filterList.remove(gameObject._circle);
					gameObject._circle = void 0;
				}
			} else {
				if (!gameObject._circle) {
					gameObject._circle = filterList.addP3Circle(circleThickness, circleColor, circleBackgroundColor, circleScale, circleFeather);
					gameObject.circleBackgroundAlpha = circleBackgroundAlpha;
				}
				gameObject._circle.color = circleColor;
			}
		}
	});
	Object.defineProperty(gameObject, "circleThickness", {
		get: function() {
			return circleThickness;
		},
		set: function(value) {
			if (circleThickness === value) return;
			circleThickness = value;
			if (gameObject._circle) gameObject._circle.thickness = circleThickness;
		}
	});
	Object.defineProperty(gameObject, "circleBackgroundColor", {
		get: function() {
			return circleBackgroundColor;
		},
		set: function(value) {
			if (circleBackgroundColor === value) return;
			circleBackgroundColor = value;
			if (gameObject._circle) gameObject._circle.backgroundColor = circleBackgroundColor;
		}
	});
	Object.defineProperty(gameObject, "circleBackgroundAlpha", {
		get: function() {
			return circleBackgroundAlpha;
		},
		set: function(value) {
			if (circleBackgroundAlpha === value) return;
			circleBackgroundAlpha = value;
			if (gameObject._circle) gameObject._circle.glcolor2[3] = circleBackgroundAlpha;
		}
	});
	Object.defineProperty(gameObject, "circleScale", {
		get: function() {
			return circleScale;
		},
		set: function(value) {
			if (circleScale === value) return;
			circleScale = value;
			if (gameObject._circle) gameObject._circle.scale = circleScale;
		}
	});
	Object.defineProperty(gameObject, "circleFeather", {
		get: function() {
			return circleFeather;
		},
		set: function(value) {
			if (circleFeather === value) return;
			circleFeather = value;
			if (gameObject._circle) gameObject._circle.feather = circleFeather;
		}
	});
	gameObject.circleColor = null;
	AddClearEffectCallback(gameObject, "circleColor");
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/colormatrix/AddContrastProperties.js
var AddContrastProperties = function(gameObject) {
	AddColorMatrixEffectPropertiesBase(gameObject, "contrast", 1);
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/colormatrix/AddDesaturateProperties.js
var AddDesaturateProperties = function(gameObject) {
	AddColorMatrixEffectPropertiesBase(gameObject, "desaturate", 1);
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/colormatrix/AddDesaturateLuminanceProperties.js
var AddDesaturateLuminanceProperties = function(gameObject) {
	AddColorMatrixEffectPropertiesBase(gameObject, "desaturateLuminance");
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/AddDisplacementProperties.js
var AddDisplacementProperties = function(gameObject) {
	if (HasProperty(gameObject, "displacementKey")) return gameObject;
	var filterList = GetFilterList(gameObject);
	var displacementKey, displacementX = .005, displacementY = .005;
	Object.defineProperty(gameObject, "displacementKey", {
		get: function() {
			return displacementKey;
		},
		set: function(value) {
			if (displacementKey === value) return;
			displacementKey = value;
			if (displacementKey === null || displacementKey === false) {
				if (gameObject._displacement) {
					filterList.remove(gameObject._displacement);
					gameObject._displacement = void 0;
				}
			} else {
				if (!gameObject._displacement) gameObject._displacement = filterList.addDisplacement(displacementKey, displacementX, displacementY);
				gameObject._displacement.setTexture(displacementKey);
			}
		}
	});
	Object.defineProperty(gameObject, "displacementX", {
		get: function() {
			return displacementX;
		},
		set: function(value) {
			if (displacementX === value) return;
			displacementX = value;
			if (gameObject._displacement) gameObject._displacement.x = displacementX;
		}
	});
	Object.defineProperty(gameObject, "displacementY", {
		get: function() {
			return displacementY;
		},
		set: function(value) {
			if (displacementY === value) return;
			displacementY = value;
			if (gameObject._displacement) gameObject._displacement.y = displacementY;
		}
	});
	gameObject.displacementKey = null;
	AddClearEffectCallback(gameObject, "displacementKey");
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/AddGlowProperties.js
var AddGlowProperties = function(gameObject) {
	if (HasProperty(gameObject, "glowColor")) return gameObject;
	var filterList = GetFilterList(gameObject);
	var glowColor, glowOuterStrength = 4, glowInnerStrength = 0;
	Object.defineProperty(gameObject, "glowColor", {
		get: function() {
			return glowColor;
		},
		set: function(value) {
			if (glowColor === value) return;
			glowColor = value;
			if (glowColor === null || glowColor === false) {
				if (gameObject._glow) {
					filterList.remove(gameObject._glow);
					gameObject._glow = void 0;
				}
			} else {
				if (!gameObject._glow) gameObject._glow = filterList.addGlow(glowColor, glowOuterStrength, glowInnerStrength).setPaddingOverride(null);
				gameObject._glow.color = glowColor;
			}
		}
	});
	Object.defineProperty(gameObject, "glowOuterStrength", {
		get: function() {
			return glowOuterStrength;
		},
		set: function(value) {
			if (glowOuterStrength === value) return;
			glowOuterStrength = value;
			if (gameObject._glow) gameObject._glow.outerStrength = glowOuterStrength;
		}
	});
	Object.defineProperty(gameObject, "glowInnerStrength", {
		get: function() {
			return glowInnerStrength;
		},
		set: function(value) {
			if (glowInnerStrength === value) return;
			glowInnerStrength = value;
			if (gameObject._glow) gameObject._glow.innerStrength = glowInnerStrength;
		}
	});
	gameObject.glowColor = null;
	AddClearEffectCallback(gameObject, "glowColor");
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/shaders/gradient/const.js
var FilterName$1 = "FilterP3Gradient";
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/shaders/gradient/gradient-frag.js
var frag$1 = `\
#pragma phaserTemplate(shaderName)

#ifdef GL_FRAGMENT_PRECISION_HIGH
#define highmedp highp
#else
#define highmedp mediump
#endif
precision highmedp float;

#define SRGB_TO_LINEAR(c) pow((c), vec3(2.2))
#define LINEAR_TO_SRGB(c) pow((c), vec3(1.0 / 2.2))
#define SRGB(r, g, b) SRGB_TO_LINEAR(vec3(float(r), float(g), float(b)) / 255.0)

// Scene buffer
uniform sampler2D uMainSampler; 
varying vec2 outTexCoord;

// Effect parameters
uniform float alpha;
uniform vec2 positionFrom;
uniform vec2 positionTo;
uniform vec3 color1;
uniform vec3 color2;
uniform int size;

#pragma phaserTemplate(fragmentHeader)

float gradientNoise(in vec2 uv)
{
    const vec3 magic = vec3(0.06711056, 0.00583715, 52.9829189);
    return fract(magic.z * fract(dot(uv, magic.xy)));
}

float stepped (in float s, in float scale, in int steps)
{
    return steps > 0 ? floor( s / ((1.0 * scale) / float(steps))) * 1.0 / float(steps - 1) : s;
}

void main ()
{
    vec2 a = positionFrom;
    vec2 b = positionTo;
    vec2 ba = b - a;

    float d = dot(outTexCoord - a, ba) / dot(ba, ba);
    float t = size > 0 ? stepped(d, 1.0, size) : d;

    t = smoothstep(0.0, 1.0, clamp(t, 0.0, 1.0));

    vec3 color = mix(SRGB(color1.r, color1.g, color1.b), SRGB(color2.r, color2.g, color2.b), t);

    color = LINEAR_TO_SRGB(color);
    color += (1.0 / 255.0) * gradientNoise(outTexCoord) - (0.5 / 255.0);

    vec4 texture = texture2D(uMainSampler, outTexCoord);

    gl_FragColor = vec4(mix(color.rgb, texture.rgb, alpha), 1.0) * texture.a;
}
`;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/shaders/gradient/GradientFilter.js
var GradientFilter = class extends __webpack_exports__Renderer.WebGL.RenderNodes.BaseFilterShader {
	static FilterName = FilterName$1;
	constructor(manager) {
		super(FilterName$1, manager, null, frag$1);
	}
	setupUniforms(controller, drawingContext) {
		const programManager = this.programManager;
		programManager.setUniform("alpha", controller.alpha);
		programManager.setUniform("positionFrom", [controller.fromX, controller.fromY]);
		programManager.setUniform("positionTo", [controller.toX, controller.toY]);
		programManager.setUniform("color1", controller.glcolor1);
		programManager.setUniform("color2", controller.glcolor2);
		programManager.setUniform("size", controller.size);
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/shaders/gradient/GradientController.js
var GetValue$34 = __webpack_exports__Utils.Objects.GetValue;
var GradientController = class extends __webpack_exports__Filters.Controller {
	static FilterName = FilterName$1;
	constructor(camera, config) {
		super(camera, FilterName$1);
		this.alpha = .2;
		this.fromX = 0;
		this.fromY = 0;
		this.toX = 0;
		this.toY = 1;
		this.glcolor1 = [
			255,
			0,
			0
		];
		this.glcolor2 = [
			0,
			255,
			0
		];
		this.size = 0;
		this.resetFromJSON(config);
	}
	resetFromJSON(o) {
		this.setAlpha(GetValue$34(o, "alpha", .2));
		this.setFromPosition(GetValue$34(o, "fromX", 0), GetValue$34(o, "fromY", 0));
		this.setToPosition(GetValue$34(o, "toX", 0), GetValue$34(o, "toY", 1));
		this.setColor1(GetValue$34(o, "color1", 16711680));
		this.setColor2(GetValue$34(o, "color2", 65280));
		this.setSize(GetValue$34(o, "size", 0));
		return this;
	}
	get color1() {
		var color = this.glcolor1;
		return (color[0] << 16) + (color[1] << 8) + (color[2] | 0);
	}
	set color1(value) {
		var color = this.glcolor1;
		color[0] = value >> 16 & 255;
		color[1] = value >> 8 & 255;
		color[2] = value & 255;
	}
	get color2() {
		var color = this.glcolor2;
		return (color[0] << 16) + (color[1] << 8) + (color[2] | 0);
	}
	set color2(value) {
		var color = this.glcolor2;
		color[0] = value >> 16 & 255;
		color[1] = value >> 8 & 255;
		color[2] = value & 255;
	}
	setAlpha(alpha) {
		this.alpha = alpha;
		return this;
	}
	setFromPosition(x, y) {
		this.fromX = x;
		this.fromY = y;
		return this;
	}
	setToPosition(x, y) {
		this.toX = x;
		this.toY = y;
		return this;
	}
	setColor1(color1) {
		this.color1 = color1;
		return this;
	}
	setColor2(color2) {
		this.color2 = color2;
		return this;
	}
	setSize(size) {
		this.size = size;
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/shaders/p3fx/InstallGradientFX.js
var InstallGradientFX = function(game) {
	game = GetGame(game);
	if (!RegisterFilter(game, GradientFilter)) return false;
	AddFilterListMethod("addP3Gradient", function(color1, color2, alpha, fromX, fromY, toX, toY, size) {
		if (color1 === void 0) color1 = 16711680;
		if (color2 === void 0) color2 = 65280;
		if (alpha === void 0) alpha = .2;
		if (fromX === void 0) fromX = 0;
		if (fromY === void 0) fromY = 0;
		if (toX === void 0) toX = 0;
		if (toY === void 0) toY = 1;
		if (size === void 0) size = 0;
		return this.add(new GradientController(this.camera, {
			color1,
			color2,
			alpha,
			fromX,
			fromY,
			toX,
			toY,
			size
		}));
	});
	return true;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/AddGradientProperties.js
var AddGradientProperties = function(gameObject) {
	if (HasProperty(gameObject, "gradientColor")) return gameObject;
	InstallGradientFX(gameObject);
	var filterList = GetFilterList(gameObject);
	var gradientColor1, gradientColor2, gradientAlpha = .5, gradientFromX = 0, gradientFromY = 0, gradientToX = 0, gradientToY = 1, gradientSize = 0;
	Object.defineProperty(gameObject, "gradientColor", {
		get: function() {
			return [gradientColor1, gradientColor2];
		},
		set: function(value) {
			var color1, color2;
			if (value === null || value === false) {
				color1 = null;
				color2 = null;
			} else {
				color1 = value[0];
				color2 = value[1];
			}
			if (gradientColor1 === color1 && gradientColor2 === color2) return;
			gradientColor1 = color1;
			gradientColor2 = color2;
			if (gradientColor1 === null || gradientColor1 === false) {
				if (gameObject._gradient) {
					filterList.remove(gameObject._gradient);
					gameObject._gradient = void 0;
				}
			} else {
				if (!gameObject._gradient) gameObject._gradient = filterList.addP3Gradient(gradientColor1, gradientColor2, gradientAlpha, gradientFromX, gradientFromY, gradientToX, gradientToY, gradientSize);
				gameObject._gradient.color1 = gradientColor1;
				gameObject._gradient.color2 = gradientColor2;
			}
		}
	});
	Object.defineProperty(gameObject, "gradientColor1", {
		get: function() {
			return gradientColor1;
		},
		set: function(value) {
			if (value === null || value === false) {
				gameObject.gradientColor = value;
				return;
			}
			if (gradientColor1 === value) return;
			gradientColor1 = value;
			if (gameObject._gradient) gameObject._gradient.color1 = gradientColor1;
		}
	});
	Object.defineProperty(gameObject, "gradientColor2", {
		get: function() {
			return gradientColor2;
		},
		set: function(value) {
			if (value === null || value === false) {
				gameObject.gradientColor = value;
				return;
			}
			if (gradientColor2 === value) return;
			gradientColor2 = value;
			if (gameObject._gradient) gameObject._gradient.color2 = gradientColor2;
		}
	});
	Object.defineProperty(gameObject, "gradientAlpha", {
		get: function() {
			return gradientAlpha;
		},
		set: function(value) {
			if (gradientAlpha === value) return;
			gradientAlpha = value;
			if (gameObject._gradient) gameObject._gradient.alpha = gradientAlpha;
		}
	});
	Object.defineProperty(gameObject, "gradientFromX", {
		get: function() {
			return gradientFromX;
		},
		set: function(value) {
			if (gradientFromX === value) return;
			gradientFromX = value;
			if (gameObject._gradient) gameObject._gradient.fromX = gradientFromX;
		}
	});
	Object.defineProperty(gameObject, "gradientFromY", {
		get: function() {
			return gradientFromY;
		},
		set: function(value) {
			if (gradientFromY === value) return;
			gradientFromY = value;
			if (gameObject._gradient) gameObject._gradient.fromY = gradientFromY;
		}
	});
	Object.defineProperty(gameObject, "gradientToX", {
		get: function() {
			return gradientToX;
		},
		set: function(value) {
			if (gradientToX === value) return;
			gradientToX = value;
			if (gameObject._gradient) gameObject._gradient.toX = gradientToX;
		}
	});
	Object.defineProperty(gameObject, "gradientToY", {
		get: function() {
			return gradientToY;
		},
		set: function(value) {
			if (gradientToY === value) return;
			gradientToY = value;
			if (gameObject._gradient) gameObject._gradient.toY = gradientToY;
		}
	});
	Object.defineProperty(gameObject, "gradientSize", {
		get: function() {
			return gradientSize;
		},
		set: function(value) {
			if (gradientSize === value) return;
			gradientSize = value;
			if (gameObject._gradient) gameObject._gradient.size = gradientSize;
		}
	});
	gameObject.gradientColor = null;
	AddClearEffectCallback(gameObject, "gradientColor");
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/colormatrix/AddGrayscaleProperties.js
var AddGrayscaleProperties = function(gameObject) {
	AddColorMatrixEffectPropertiesBase(gameObject, "grayscale", 1);
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/colormatrix/AddHueProperties.js
var AddHueProperties = function(gameObject) {
	AddColorMatrixEffectPropertiesBase(gameObject, "hue", 1);
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/colormatrix/AddKodachromeProperties.js
var AddKodachromeProperties = function(gameObject) {
	AddColorMatrixEffectPropertiesBase(gameObject, "kodachrome");
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/colormatrix/AddLSDProperties.js
var AddLSDProperties = function(gameObject) {
	AddColorMatrixEffectPropertiesBase(gameObject, "lsd");
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/colormatrix/AddNegativeProperties.js
var AddNegativeProperties = function(gameObject) {
	AddColorMatrixEffectPropertiesBase(gameObject, "negative");
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/AddPixelateProperties.js
var AddPixelateProperties = function(gameObject) {
	if (HasProperty(gameObject, "pixelate")) return gameObject;
	var filterList = GetFilterList(gameObject);
	var pixelate;
	Object.defineProperty(gameObject, "pixelate", {
		get: function() {
			return pixelate;
		},
		set: function(value) {
			if (pixelate === value) return;
			pixelate = value;
			if (pixelate === null || pixelate === false) {
				if (gameObject._pixelateEffect) {
					filterList.remove(gameObject._pixelateEffect);
					gameObject._pixelateEffect = void 0;
				}
			} else {
				if (!gameObject._pixelateEffect) gameObject._pixelateEffect = filterList.addPixelate();
				gameObject._pixelateEffect.amount = pixelate;
			}
		}
	});
	gameObject.pixelate = null;
	AddClearEffectCallback(gameObject, "pixelate");
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/colormatrix/AddPolaroidProperties.js
var AddPolaroidProperties = function(gameObject) {
	AddColorMatrixEffectPropertiesBase(gameObject, "polaroid");
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/math/Clamp.js
/**
* @author       Richard Davey <rich@photonstorm.com>
* @copyright    2019 Photon Storm Ltd.
* @license      {@link https://opensource.org/licenses/MIT|MIT License}
*/
/**
* Force a value within the boundaries by clamping it to the range `min`, `max`.
*
* @function Phaser.Math.Clamp
* @since 3.0.0
*
* @param {number} value - The value to be clamped.
* @param {number} min - The minimum bounds.
* @param {number} max - The maximum bounds.
*
* @return {number} The clamped value.
*/
var Clamp$3 = function(value, min, max) {
	return Math.max(min, Math.min(max, value));
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/AddRevealProperties.js
var AddRevealProperties = function(gameObject) {
	if (HasProperty(gameObject, "revealLeft")) return gameObject;
	var filterList = GetFilterList(gameObject);
	var revealLeft, revealRight, revealUp, revealDown, revealWidth = .1;
	var ClearRevealFlags = function() {
		revealLeft = null;
		revealRight = null;
		revealUp = null;
		revealDown = null;
	};
	var RemoveEffect = function(gameObject) {
		if (gameObject._revealEffect) {
			filterList.remove(gameObject._revealEffect);
			gameObject._revealEffect = void 0;
		}
	};
	Object.defineProperty(gameObject, "revealLeft", {
		get: function() {
			return revealLeft;
		},
		set: function(value) {
			if (revealLeft === value) return;
			ClearRevealFlags();
			revealLeft = value;
			if (revealLeft === null || revealLeft === false) RemoveEffect(gameObject);
			else {
				revealLeft = Clamp$3(revealLeft, 0, 1);
				if (!gameObject._revealEffect) gameObject._revealEffect = filterList.addWipe(revealWidth, 0, 0, 1);
				gameObject._revealEffect.direction = 1;
				gameObject._revealEffect.axis = 0;
				gameObject._revealEffect.progress = revealLeft;
			}
		}
	});
	Object.defineProperty(gameObject, "revealRight", {
		get: function() {
			return revealRight;
		},
		set: function(value) {
			if (revealRight === value) return;
			ClearRevealFlags();
			revealRight = value;
			if (revealRight === null || revealRight === false) RemoveEffect(gameObject);
			else {
				revealRight = Clamp$3(revealRight, 0, 1);
				if (!gameObject._revealEffect) gameObject._revealEffect = filterList.addWipe(revealWidth, 0, 0, 1);
				gameObject._revealEffect.direction = 0;
				gameObject._revealEffect.axis = 0;
				gameObject._revealEffect.progress = revealRight;
			}
		}
	});
	Object.defineProperty(gameObject, "revealUp", {
		get: function() {
			return revealUp;
		},
		set: function(value) {
			if (revealUp === value) return;
			ClearRevealFlags();
			revealUp = value;
			if (revealUp === null || revealUp === false) RemoveEffect(gameObject);
			else {
				revealUp = Clamp$3(revealUp, 0, 1);
				if (!gameObject._revealEffect) gameObject._revealEffect = filterList.addWipe(revealWidth, 0, 0, 1);
				gameObject._revealEffect.direction = 1;
				gameObject._revealEffect.axis = 1;
				gameObject._revealEffect.progress = revealUp;
			}
		}
	});
	Object.defineProperty(gameObject, "revealDown", {
		get: function() {
			return revealDown;
		},
		set: function(value) {
			if (revealDown === value) return;
			ClearRevealFlags();
			revealDown = value;
			if (revealDown === null || revealDown === false) RemoveEffect(gameObject);
			else {
				revealDown = Clamp$3(revealDown, 0, 1);
				if (!gameObject._revealEffect) gameObject._revealEffect = filterList.addWipe(revealWidth, 0, 0, 1);
				gameObject._revealEffect.direction = 0;
				gameObject._revealEffect.axis = 1;
				gameObject._revealEffect.progress = revealDown;
			}
		}
	});
	Object.defineProperty(gameObject, "revealWidth", {
		get: function() {
			return revealWidth;
		},
		set: function(value) {
			if (revealWidth === value) return;
			revealWidth = Clamp$3(value, 0, 1);
			if (gameObject._revealEffect) gameObject._revealEffect.wipeWidth = revealWidth;
		}
	});
	gameObject.revealLeft = null;
	AddClearEffectCallback(gameObject, "revealLeft");
	AddClearEffectCallback(gameObject, "revealRight");
	AddClearEffectCallback(gameObject, "revealUp");
	AddClearEffectCallback(gameObject, "revealDown");
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/colormatrix/AddSaturateProperties.js
var AddSaturateProperties = function(gameObject) {
	AddColorMatrixEffectPropertiesBase(gameObject, "saturate", 1);
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/colormatrix/AddSepiaProperties.js
var AddSepiaProperties = function(gameObject) {
	AddColorMatrixEffectPropertiesBase(gameObject, "sepia");
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/AddShadowProperties.js
var AddShadowProperties = function(gameObject) {
	if (HasProperty(gameObject, "shadowColor")) return gameObject;
	var filterList = GetFilterList(gameObject);
	var shadowColor, shadowX = 0, shadowY = 0, shadowDecay = .1, shadowPower = 1, shadowSamples = 6, shadowIntensity = 1;
	Object.defineProperty(gameObject, "shadowColor", {
		get: function() {
			return shadowColor;
		},
		set: function(value) {
			if (shadowColor === value) return;
			shadowColor = value;
			if (shadowColor === null || shadowColor === false) {
				if (gameObject._shadow) {
					filterList.remove(gameObject._shadow);
					gameObject._shadow = void 0;
				}
			} else {
				if (!gameObject._shadow) gameObject._shadow = filterList.addShadow(shadowX, shadowY, shadowDecay, shadowPower, shadowColor, shadowSamples, shadowIntensity).setPaddingOverride(null);
				gameObject._shadow.color = shadowColor;
			}
		}
	});
	Object.defineProperty(gameObject, "shadowX", {
		get: function() {
			return shadowX;
		},
		set: function(value) {
			if (shadowX === value) return;
			shadowX = value;
			if (gameObject._shadow) gameObject._shadow.x = shadowX;
		}
	});
	Object.defineProperty(gameObject, "shadowY", {
		get: function() {
			return shadowY;
		},
		set: function(value) {
			if (shadowY === value) return;
			shadowY = value;
			if (gameObject._shadow) gameObject._shadow.y = shadowY;
		}
	});
	Object.defineProperty(gameObject, "decay", {
		get: function() {
			return shadowDecay;
		},
		set: function(value) {
			if (shadowDecay === value) return;
			shadowDecay = value;
			if (gameObject._shadow) gameObject._shadow.decay = shadowDecay;
		}
	});
	Object.defineProperty(gameObject, "shadowPower", {
		get: function() {
			return shadowPower;
		},
		set: function(value) {
			if (shadowPower === value) return;
			shadowPower = value;
			if (gameObject._shadow) gameObject._shadow.power = shadowPower;
		}
	});
	Object.defineProperty(gameObject, "shadowSamples", {
		get: function() {
			return shadowSamples;
		},
		set: function(value) {
			if (shadowSamples === value) return;
			shadowSamples = value;
			if (gameObject._shadow) gameObject._shadow.samples = shadowSamples;
		}
	});
	Object.defineProperty(gameObject, "shadowIntensity", {
		get: function() {
			return shadowIntensity;
		},
		set: function(value) {
			if (shadowIntensity === value) return;
			shadowIntensity = value;
			if (gameObject._shadow) gameObject._shadow.intensity = shadowIntensity;
		}
	});
	gameObject.shadowColor = null;
	AddClearEffectCallback(gameObject, "shadowColor");
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/colormatrix/AddShiftToBGRProperties.js
var AddShiftToBGRProperties = function(gameObject) {
	AddColorMatrixEffectPropertiesBase(gameObject, "shiftToBGR");
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/shaders/shine/const.js
var FilterName = "FilterP3Shine";
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/shaders/shine/shine-frag.js
var frag = `\
#pragma phaserTemplate(shaderName)

#ifdef GL_FRAGMENT_PRECISION_HIGH
#define highmedp highp
#else
#define highmedp mediump
#endif
precision highmedp float;

// Scene buffer
uniform sampler2D uMainSampler; 
varying vec2 outTexCoord;

// Effect parameters
uniform vec4 config;
uniform bool reveal;
uniform vec2 texSize;

#pragma phaserTemplate(fragmentHeader)

void main (void) {
    float speed = config.x;
    float time = config.y;
    float lineWidth = config.z;
    float gradient = config.w;

	vec2 uv = gl_FragCoord.xy / texSize;

    vec4 tex = texture2D(uMainSampler, outTexCoord);

    vec4 col1 = vec4(0.3, 0.0, 0.0, 1.0);
    vec4 col2 = vec4(0.85, 0.85, 0.85, 1.0);

    uv.x = uv.x - mod(time * speed, 2.0) + 0.5;
    float y = uv.x * gradient;

    float s = smoothstep(y - lineWidth, y, uv.y) - smoothstep(y, y + lineWidth, uv.y);

    gl_FragColor = (((s * col1) + (s * col2)) * tex);

    if (!reveal)
    {
        //  Apply the shine effect
        gl_FragColor += tex;
    }
}
`;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/shaders/utils/GetCurrentTime.js
var MaxPeriod = 36e5;
var GetCurrentTime = function(scene, prevTime) {
	var currentTime = prevTime + GetTickDelta(scene);
	if (currentTime >= MaxPeriod) currentTime -= MaxPeriod;
	return currentTime;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/shaders/shine/ShineFilter.js
var ShineFilter = class extends __webpack_exports__Renderer.WebGL.RenderNodes.BaseFilterShader {
	static FilterName = FilterName;
	constructor(manager) {
		super(FilterName, manager, null, frag);
	}
	setupUniforms(controller, drawingContext) {
		const programManager = this.programManager;
		controller.now = GetCurrentTime(this.manager.renderer.game, controller.now);
		programManager.setUniform("config", [
			controller.speed,
			controller.now,
			controller.lineWidth,
			controller.gradient
		]);
		programManager.setUniform("reveal", controller.reveal);
		programManager.setUniform("texSize", [drawingContext.width, drawingContext.height]);
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/shaders/shine/ShineController.js
var GetValue$33 = __webpack_exports__Utils.Objects.GetValue;
var ShineController = class extends __webpack_exports__Filters.Controller {
	static FilterName = FilterName;
	constructor(camera, config) {
		super(camera, FilterName);
		this.now = 0;
		this.speed = .5;
		this.lineWidth = .5;
		this.gradient = 3;
		this.reveal = false;
		this.resetFromJSON(config);
	}
	resetFromJSON(o) {
		this.setSpeed(GetValue$33(o, "speed", .5));
		this.setLineWidth(GetValue$33(o, "lineWidth", .5));
		this.setGradient(GetValue$33(o, "gradient", 3));
		this.setReveal(GetValue$33(o, "reveal", false));
		return this;
	}
	setSpeed(speed) {
		this.speed = speed;
		return this;
	}
	setLineWidth(lineWidth) {
		this.lineWidth = lineWidth;
		return this;
	}
	setGradient(gradient) {
		this.gradient = gradient;
		return this;
	}
	setReveal(reveal) {
		this.reveal = reveal;
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/shaders/p3fx/InstallShineFX.js
var InstallShineFX = function(game) {
	game = GetGame(game);
	if (!RegisterFilter(game, ShineFilter)) return false;
	AddFilterListMethod("addP3Shine", function(speed, lineWidth, gradient, reveal) {
		if (speed === void 0) speed = .5;
		if (lineWidth === void 0) lineWidth = .5;
		if (gradient === void 0) gradient = 3;
		if (reveal === void 0) reveal = false;
		return this.add(new ShineController(this.camera, {
			speed,
			lineWidth,
			gradient,
			reveal
		}));
	});
	return true;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/AddShineProperties.js
var AddShineProperties = function(gameObject) {
	if (HasProperty(gameObject, "shineSpeed")) return gameObject;
	InstallShineFX(gameObject);
	var filterList = GetFilterList(gameObject);
	var shineSpeed, shineLineWidth = .5, shineGradient = 3;
	Object.defineProperty(gameObject, "shineSpeed", {
		get: function() {
			return shineSpeed;
		},
		set: function(value) {
			if (shineSpeed === value) return;
			shineSpeed = value;
			if (shineSpeed === null || shineSpeed === false) {
				if (gameObject._shine) {
					filterList.remove(gameObject._shine);
					gameObject._shine = void 0;
				}
			} else {
				if (!gameObject._shine) gameObject._shine = filterList.addP3Shine(shineSpeed, shineLineWidth, shineGradient);
				gameObject._shine.speed = shineSpeed;
			}
		}
	});
	Object.defineProperty(gameObject, "shineLineWidth", {
		get: function() {
			return shineLineWidth;
		},
		set: function(value) {
			if (shineLineWidth === value) return;
			shineLineWidth = value;
			if (gameObject._shine) gameObject._shine.lineWidth = shineLineWidth;
		}
	});
	Object.defineProperty(gameObject, "shineGradient", {
		get: function() {
			return shineGradient;
		},
		set: function(value) {
			if (shineGradient === value) return;
			shineGradient = value;
			if (gameObject._shine) gameObject._shine.gradient = shineGradient;
		}
	});
	gameObject.shineSpeed = null;
	AddClearEffectCallback(gameObject, "shineSpeed");
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/colormatrix/AddTechnicolorProperties.js
var AddTechnicolorProperties = function(gameObject) {
	AddColorMatrixEffectPropertiesBase(gameObject, "technicolor");
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/AddTiltShiftProperties.js
var AddTiltShiftProperties = function(gameObject) {
	if (HasProperty(gameObject, "tiltShiftRadius")) return gameObject;
	var filterList = GetFilterList(gameObject);
	var tiltShiftRadius, tiltShiftAmount = 1, tiltShiftContrast = .2, tiltShiftBlurX = 1, tiltShiftBlurY = 1, tiltShiftStrength = 1;
	Object.defineProperty(gameObject, "tiltShiftRadius", {
		get: function() {
			return tiltShiftRadius;
		},
		set: function(value) {
			if (tiltShiftRadius === value) return;
			tiltShiftRadius = value;
			if (tiltShiftRadius === null || tiltShiftRadius === false) {
				if (gameObject._tiltShift) {
					filterList.remove(gameObject._tiltShift);
					gameObject._tiltShift = void 0;
				}
			} else {
				if (!gameObject._tiltShift) gameObject._tiltShift = filterList.addTiltShift(tiltShiftRadius, tiltShiftAmount, tiltShiftContrast, tiltShiftBlurX, tiltShiftBlurY, tiltShiftStrength);
				gameObject._tiltShift.radius = tiltShiftRadius;
			}
		}
	});
	Object.defineProperty(gameObject, "tiltShiftAmount", {
		get: function() {
			return tiltShiftAmount;
		},
		set: function(value) {
			if (tiltShiftAmount === value) return;
			tiltShiftAmount = value;
			if (gameObject._tiltShift) gameObject._tiltShift.amount = tiltShiftAmount;
		}
	});
	Object.defineProperty(gameObject, "tiltShiftContrast", {
		get: function() {
			return tiltShiftContrast;
		},
		set: function(value) {
			if (tiltShiftContrast === value) return;
			tiltShiftContrast = value;
			if (gameObject._tiltShift) gameObject._tiltShift.contrast = tiltShiftContrast;
		}
	});
	Object.defineProperty(gameObject, "tiltShiftBlurX", {
		get: function() {
			return tiltShiftBlurX;
		},
		set: function(value) {
			if (tiltShiftBlurX === value) return;
			tiltShiftBlurX = value;
			if (gameObject._tiltShift) gameObject._tiltShift.blurX = tiltShiftBlurX;
		}
	});
	Object.defineProperty(gameObject, "tiltShiftBlurY", {
		get: function() {
			return tiltShiftBlurY;
		},
		set: function(value) {
			if (tiltShiftBlurY === value) return;
			tiltShiftBlurY = value;
			if (gameObject._tiltShift) gameObject._tiltShift.blurY = tiltShiftBlurY;
		}
	});
	Object.defineProperty(gameObject, "tiltShiftStrength", {
		get: function() {
			return tiltShiftStrength;
		},
		set: function(value) {
			if (tiltShiftStrength === value) return;
			tiltShiftStrength = value;
			if (gameObject._tiltShift) gameObject._tiltShift.strength = tiltShiftStrength;
		}
	});
	gameObject.tiltShiftRadius = null;
	AddClearEffectCallback(gameObject, "tiltShiftRadius");
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/AddVignetteProperties.js
var AddVignetteProperties = function(gameObject) {
	if (HasProperty(gameObject, "vignetteRadius")) return gameObject;
	var filterList = GetFilterList(gameObject);
	var vignetteRadius, vignetteX = .5, vignetteY = .5, vignetteStrength = .5;
	Object.defineProperty(gameObject, "vignetteRadius", {
		get: function() {
			return vignetteRadius;
		},
		set: function(value) {
			if (vignetteRadius === value) return;
			vignetteRadius = value;
			if (vignetteRadius === null || vignetteRadius === false) {
				if (gameObject._vignette) {
					filterList.remove(gameObject._vignette);
					gameObject._vignette = void 0;
				}
			} else {
				if (!gameObject._vignette) gameObject._vignette = filterList.addVignette(vignetteX, 1 - vignetteY, vignetteRadius, vignetteStrength);
				gameObject._vignette.radius = vignetteRadius;
			}
		}
	});
	Object.defineProperty(gameObject, "vignetteX", {
		get: function() {
			return vignetteX;
		},
		set: function(value) {
			if (vignetteX === value) return;
			vignetteX = value;
			if (gameObject._vignette) gameObject._vignette.x = vignetteX;
		}
	});
	Object.defineProperty(gameObject, "vignetteY", {
		get: function() {
			return vignetteY;
		},
		set: function(value) {
			if (vignetteY === value) return;
			vignetteY = value;
			if (gameObject._vignette) gameObject._vignette.y = 1 - vignetteY;
		}
	});
	Object.defineProperty(gameObject, "vignetteStrength", {
		get: function() {
			return vignetteStrength;
		},
		set: function(value) {
			if (vignetteStrength === value) return;
			vignetteStrength = value;
			if (gameObject._vignette) gameObject._vignette.strength = vignetteStrength;
		}
	});
	gameObject.vignetteRadius = null;
	AddClearEffectCallback(gameObject, "vignetteRadius");
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/colormatrix/AddVintagePinholeProperties.js
var AddVintagePinholeProperties = function(gameObject) {
	AddColorMatrixEffectPropertiesBase(gameObject, "vintagePinhole");
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/AddWipeProperties.js
var AddWipeProperties = function(gameObject) {
	if (HasProperty(gameObject, "wipeLeft")) return gameObject;
	var filterList = GetFilterList(gameObject);
	var wipeLeft, wipeRight, wipeUp, wipeDown, wipeWidth = .1;
	var ClearWipeFlags = function() {
		wipeLeft = null;
		wipeRight = null;
		wipeUp = null;
		wipeDown = null;
	};
	var RemoveEffect = function(gameObject) {
		if (gameObject._wipeEffect) {
			filterList.remove(gameObject._wipeEffect);
			gameObject._wipeEffect = void 0;
		}
	};
	Object.defineProperty(gameObject, "wipeLeft", {
		get: function() {
			return wipeLeft;
		},
		set: function(value) {
			if (wipeLeft === value) return;
			ClearWipeFlags();
			wipeLeft = value;
			if (wipeLeft === null || wipeLeft === false) RemoveEffect(gameObject);
			else {
				wipeLeft = Clamp$3(wipeLeft, 0, 1);
				if (!gameObject._wipeEffect) gameObject._wipeEffect = filterList.addWipe(wipeWidth, 0, 0, 0);
				gameObject._wipeEffect.direction = 1;
				gameObject._wipeEffect.axis = 0;
				gameObject._wipeEffect.progress = wipeLeft;
			}
		}
	});
	Object.defineProperty(gameObject, "wipeRight", {
		get: function() {
			return wipeRight;
		},
		set: function(value) {
			if (wipeRight === value) return;
			ClearWipeFlags();
			wipeRight = value;
			if (wipeRight === null || wipeRight === false) RemoveEffect(gameObject);
			else {
				wipeRight = Clamp$3(wipeRight, 0, 1);
				if (!gameObject._wipeEffect) gameObject._wipeEffect = filterList.addWipe(wipeWidth, 0, 0, 0);
				gameObject._wipeEffect.direction = 0;
				gameObject._wipeEffect.axis = 0;
				gameObject._wipeEffect.progress = wipeRight;
			}
		}
	});
	Object.defineProperty(gameObject, "wipeUp", {
		get: function() {
			return wipeUp;
		},
		set: function(value) {
			if (wipeUp === value) return;
			ClearWipeFlags();
			wipeUp = value;
			if (wipeUp === null || wipeUp === false) RemoveEffect(gameObject);
			else {
				wipeUp = Clamp$3(wipeUp, 0, 1);
				if (!gameObject._wipeEffect) gameObject._wipeEffect = filterList.addWipe(wipeWidth, 0, 0, 0);
				gameObject._wipeEffect.direction = 1;
				gameObject._wipeEffect.axis = 1;
				gameObject._wipeEffect.progress = wipeUp;
			}
		}
	});
	Object.defineProperty(gameObject, "wipeDown", {
		get: function() {
			return wipeDown;
		},
		set: function(value) {
			if (wipeDown === value) return;
			ClearWipeFlags();
			wipeDown = value;
			if (wipeDown === null || wipeDown === false) RemoveEffect(gameObject);
			else {
				wipeDown = Clamp$3(wipeDown, 0, 1);
				if (!gameObject._wipeEffect) gameObject._wipeEffect = filterList.addWipe(wipeWidth, 0, 0, 0);
				gameObject._wipeEffect.direction = 0;
				gameObject._wipeEffect.axis = 1;
				gameObject._wipeEffect.progress = wipeDown;
			}
		}
	});
	Object.defineProperty(gameObject, "wipeWidth", {
		get: function() {
			return wipeWidth;
		},
		set: function(value) {
			if (wipeWidth === value) return;
			wipeWidth = Clamp$3(value, 0, 1);
			if (gameObject._wipeEffect) gameObject._wipeEffect.wipeWidth = wipeWidth;
		}
	});
	gameObject.wipeLeft = null;
	AddClearEffectCallback(gameObject, "wipeLeft");
	AddClearEffectCallback(gameObject, "wipeRight");
	AddClearEffectCallback(gameObject, "wipeUp");
	AddClearEffectCallback(gameObject, "wipeDown");
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/EffectMap.js
var EffectMap = {
	barrel: AddBarrelProperties,
	blackWhite: AddBlackWhiteProperties,
	blocky: AddBlockyProperties,
	bloom: AddBloomProperties,
	blur: AddBlurProperties,
	bokeh: AddBokehProperties,
	brightness: AddBrightnessProperties,
	brown: AddBrownProperties,
	circle: AddCircleProperties,
	contrast: AddContrastProperties,
	desaturate: AddDesaturateProperties,
	desaturateLuminance: AddDesaturateLuminanceProperties,
	displacement: AddDisplacementProperties,
	glow: AddGlowProperties,
	gradient: AddGradientProperties,
	grayscale: AddGrayscaleProperties,
	hue: AddHueProperties,
	kodachrome: AddKodachromeProperties,
	lsd: AddLSDProperties,
	negative: AddNegativeProperties,
	pixelate: AddPixelateProperties,
	polaroid: AddPolaroidProperties,
	reveal: AddRevealProperties,
	saturate: AddSaturateProperties,
	sepia: AddSepiaProperties,
	shadow: AddShadowProperties,
	shiftToBGR: AddShiftToBGRProperties,
	shine: AddShineProperties,
	technicolor: AddTechnicolorProperties,
	tiltShift: AddTiltShiftProperties,
	vignette: AddVignetteProperties,
	vintagePinhole: AddVintagePinholeProperties,
	wipe: AddWipeProperties
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/effectproperties/AddEffectProperties.js
var AddEffectProperties = function(gameObject, config) {
	if (config === void 0) config = true;
	else if (typeof config === "string") config = { config: true };
	else if (Array.isArray(config)) {
		var nameList = config;
		var config = {};
		for (var i = 0, cnt = nameList.length; i < cnt; i++) config[nameList[i]] = true;
	}
	if (config === true) for (var name in EffectMap) EffectMap[name](gameObject);
	else for (var name in config) if (config[name] && EffectMap[name]) EffectMap[name](gameObject);
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/effectproperties.js
var effectproperties_default = AddEffectProperties;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/statesnineslice/Style.js
var Style$2 = class extends ComponentBase {
	constructor(gameObject, style) {
		super(gameObject);
		return new Proxy(this, this);
	}
	get(target, prop) {
		if (HasProperty(target, prop)) return target[prop];
		var gameObject = target.parent;
		if (HasProperty(gameObject, prop)) return gameObject[prop];
	}
	set(target, prop, value) {
		if (HasProperty(target, prop)) target[prop] = value;
		else if (HasProperty(target.parent, prop)) target.parent[prop] = value;
		return true;
	}
	get key() {
		return this.parent.texture.key;
	}
	set key(value) {
		if (this.key === value) return;
		this.parent.setTexture(value, this.frame);
	}
	get frame() {
		return this.parent.frame.name;
	}
	set frame(value) {
		if (this.frame === value) return;
		this.parent.setFrame(value);
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/statesnineslice/StatesNineSlice.js
var PhaserNineSlice = __webpack_exports__GameObjects.NineSlice;
var GetValue$32 = __webpack_exports__Utils.Objects.GetValue;
var StatesNineSlice = class extends PhaserNineSlice {
	constructor(scene, config) {
		if (config === void 0) config = {};
		var x = GetValue$32(config, "x", 0);
		var y = GetValue$32(config, "y", 0);
		var key = GetValue$32(config, "key", null);
		var frame = GetValue$32(config, "frame", null);
		var width = GetValue$32(config, "width", 0);
		var height = GetValue$32(config, "height", 0);
		var leftWidth = GetValue$32(config, "leftWidth", 0);
		var rightWidth = GetValue$32(config, "rightWidth", 0);
		var topHeight = GetValue$32(config, "topHeight", 0);
		var bottomHeight = GetValue$32(config, "bottomHeight", 0);
		super(scene, x, y, key, frame, width, height, leftWidth, rightWidth, topHeight, bottomHeight);
		this.type = "rexStatesNineSlice";
		var effectConfig = GetValue$32(config, "effects", true);
		if (effectConfig) effectproperties_default(this, effectConfig);
		this.style = new Style$2(this, config);
		config.style = this.style;
		this.addStyleManager(config);
		delete config.style;
	}
};
Object.assign(StatesNineSlice.prototype, HelperMethods_default);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/statesimage/Style.js
var Style$1 = class extends ComponentBase {
	constructor(gameObject, style) {
		super(gameObject);
		return new Proxy(this, this);
	}
	get(target, prop) {
		if (HasProperty(target, prop)) return target[prop];
		var gameObject = target.parent;
		if (HasProperty(gameObject, prop)) return gameObject[prop];
	}
	set(target, prop, value) {
		if (HasProperty(target, prop)) target[prop] = value;
		else if (HasProperty(target.parent, prop)) target.parent[prop] = value;
		return true;
	}
	get key() {
		return this.parent.texture.key;
	}
	set key(value) {
		this.parent.setTexture(value, this.frame);
	}
	get frame() {
		return this.parent.frame.name;
	}
	set frame(value) {
		this.parent.setFrame(value);
	}
	get scale() {
		return this.parent.scaleX;
	}
	set scale(value) {
		this.parent.setScale(value);
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/statesimage/StatesImage.js
var PhaserImage = __webpack_exports__GameObjects.Image;
var GetValue$31 = __webpack_exports__Utils.Objects.GetValue;
var StatesImage = class extends PhaserImage {
	constructor(scene, config) {
		if (config === void 0) config = {};
		var x = GetValue$31(config, "x", 0);
		var y = GetValue$31(config, "y", 0);
		var key = GetValue$31(config, "key", "");
		var frame = GetValue$31(config, "frame", void 0);
		super(scene, x, y, key, frame);
		this.type = "rexStatesImage";
		var effectConfig = GetValue$31(config, "effects", true);
		if (effectConfig) effectproperties_default(this, effectConfig);
		this.style = new Style$1(this, config);
		config.style = this.style;
		this.addStyleManager(config);
		delete config.style;
	}
};
Object.assign(StatesImage.prototype, HelperMethods_default);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/ninepatch/texture/SetGetFrameNameCallback.js
var SetGetFrameNameCallback = function(callback) {
	if (callback === void 0) callback = DefaultGetFrameNameCallback;
	this.getFrameNameCallback = callback;
	return this;
};
var DefaultGetFrameNameCallback = function(colIndex, rowIndex, baseFrameName) {
	if (baseFrameName === "__BASE") return `${colIndex},${rowIndex}`;
	else return `${baseFrameName}:${colIndex},${rowIndex}`;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/object/DeepClone.js
function DeepClone(obj) {
	if (obj === null || typeof obj !== "object") return obj;
	if (Array.isArray(obj)) return obj.map((item) => DeepClone(item));
	if (obj instanceof Date) return new Date(obj);
	if (obj instanceof RegExp) return new RegExp(obj);
	if (Object.getPrototypeOf(obj) !== Object.prototype) return obj;
	const clonedObj = {};
	for (let key in obj) if (obj.hasOwnProperty(key)) clonedObj[key] = DeepClone(obj[key]);
	return clonedObj;
}
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/ninepatch/texture/SetBaseTexture.js
var SetBaseTexture = function(key, baseFrameName, columns, rows) {
	if (Array.isArray(baseFrameName)) {
		rows = columns;
		columns = baseFrameName;
		baseFrameName = void 0;
	}
	if (baseFrameName == null) baseFrameName = "__BASE";
	if (typeof columns === "number" && arguments.length >= 6) {
		columns = [
			arguments[2],
			void 0,
			arguments[3]
		];
		rows = [
			arguments[4],
			void 0,
			arguments[5]
		];
	} else if (columns === void 0 && rows === void 0 && this.columns.data !== void 0 && this.rows.data !== void 0) {
		columns = this.columns.data;
		rows = this.rows.data;
	} else {
		columns = DeepClone(columns);
		rows = DeepClone(rows);
	}
	this.textureKey = key;
	this.baseFrameName = baseFrameName;
	this.columns.data = columns;
	this.columns.count = columns ? columns.length : 0;
	this.columns.stretch = 0;
	this.columns.minWidth = 0;
	this.columns.scale = 1;
	this.rows.data = rows;
	this.rows.count = rows ? rows.length : 0;
	this.rows.stretch = 0;
	this.rows.minHeight = 0;
	this.rows.scale = 1;
	var texture = this.scene.sys.textures.get(key);
	if (!texture) {
		this.clear();
		return this;
	}
	if (!columns || !rows) {
		this.clear();
		return this;
	}
	var baseFrame = texture.get(baseFrameName);
	var remainderTextureWidth = baseFrame.width;
	var unknownColumnWidthCount = 0;
	for (var i = 0, cnt = columns.length; i < cnt; i++) if (columns[i] === void 0) unknownColumnWidthCount++;
	else if (typeof columns[i] === "number") remainderTextureWidth -= columns[i];
	else remainderTextureWidth -= columns[i].width;
	var unknownColumnWidth = unknownColumnWidthCount > 0 ? remainderTextureWidth / unknownColumnWidthCount : 0;
	var remainderTextureHeight = baseFrame.height;
	var unknownRowHeightCount = 0;
	for (var i = 0, cnt = rows.length; i < cnt; i++) if (rows[i] === void 0) unknownRowHeightCount++;
	else if (typeof rows[i] === "number") remainderTextureHeight -= rows[i];
	else remainderTextureHeight -= rows[i].width;
	var unknownRowHeight = unknownRowHeightCount ? remainderTextureHeight / unknownRowHeightCount : 0;
	var row, col, rowHeight, colWidth, frameName;
	var offsetX = 0, offsetY = 0;
	for (var j = 0, jcnt = rows.length; j < jcnt; j++) {
		if (rows[j] === void 0) rows[j] = unknownRowHeight;
		if (typeof rows[j] === "number") rows[j] = {
			height: rows[j],
			stretch: j % 2
		};
		row = rows[j];
		rowHeight = row.height;
		this.rows.stretch += row.stretch | 0;
		this.rows.minHeight += row.stretch > 0 ? 0 : rowHeight;
		offsetX = 0;
		for (var i = 0, icnt = columns.length; i < icnt; i++) {
			if (columns[i] === void 0) columns[i] = unknownColumnWidth;
			if (typeof columns[i] === "number") columns[i] = {
				width: columns[i],
				stretch: i % 2
			};
			col = columns[i];
			colWidth = col.width;
			if (j === 0) {
				this.columns.stretch += col.stretch | 0;
				this.columns.minWidth += col.stretch > 0 ? 0 : colWidth;
			}
			if (colWidth >= 1 && rowHeight >= 1) {
				frameName = this.getFrameNameCallback(i, j, baseFrameName);
				var frameNameType = typeof frameName;
				if (frameNameType === "string" || frameNameType === "number") texture.add(frameName, 0, offsetX + baseFrame.cutX, offsetY + baseFrame.cutY, colWidth, rowHeight);
			}
			offsetX += colWidth;
		}
		offsetY += rowHeight;
	}
	this.updateTexture();
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/ninepatch/texture/UpdateTexture.js
var UpdateTexture = function() {
	this.clear();
	if (this.textureKey === void 0) return this;
	var texture = this.scene.sys.textures.get(this.textureKey);
	if (!texture) return this;
	var minWidth = this.columns.minWidth * this.maxFixedPartScaleX;
	var minHeight = this.rows.minHeight * this.maxFixedPartScaleY;
	var stretchWidth = this.width - minWidth;
	var stretchHeight = this.height - minHeight;
	var fixedPartScaleX = stretchWidth >= 0 ? this.maxFixedPartScaleX : this.width / minWidth;
	var fixedPartScaleY = stretchHeight >= 0 ? this.maxFixedPartScaleY : this.height / minHeight;
	if (this.preserveRatio) {
		var minScale = Math.min(fixedPartScaleX, fixedPartScaleY);
		if (fixedPartScaleX > minScale) {
			var compensationWidth = (fixedPartScaleX - minScale) * minWidth;
			if (stretchWidth >= 0) stretchWidth += compensationWidth;
			else stretchWidth = compensationWidth;
			fixedPartScaleX = minScale;
		}
		if (fixedPartScaleY > minScale) {
			var compensationHeight = (fixedPartScaleY - minScale) * minHeight;
			if (stretchHeight >= 0) stretchHeight += compensationHeight;
			else stretchHeight = compensationHeight;
			fixedPartScaleY = minScale;
		}
	}
	this.columns.scale = fixedPartScaleX;
	this.rows.scale = fixedPartScaleY;
	var proportionWidth;
	if (stretchWidth > 0) proportionWidth = this.columns.stretch > 0 ? stretchWidth / this.columns.stretch : 0;
	else proportionWidth = 0;
	var proportionHeight;
	if (stretchHeight > 0) proportionHeight = this.rows.stretch > 0 ? stretchHeight / this.rows.stretch : 0;
	else proportionHeight = 0;
	var frameName, col, row, colWidth, rowHeight;
	var offsetX = 0, offsetY = 0;
	var imageType;
	this._beginDraw();
	for (var j = 0, jcnt = this.rows.count; j < jcnt; j++) {
		row = this.rows.data[j];
		rowHeight = row.stretch === 0 ? row.height * fixedPartScaleY : proportionHeight * row.stretch;
		offsetX = 0;
		for (var i = 0, icnt = this.columns.count; i < icnt; i++) {
			col = this.columns.data[i];
			colWidth = col.stretch === 0 ? col.width * fixedPartScaleX : proportionWidth * col.stretch;
			frameName = this.getFrameNameCallback(i, j, this.baseFrameName);
			if (texture.has(frameName) && colWidth > 0 && rowHeight > 0) {
				if (row.stretch === 0 && col.stretch === 0) imageType = 0;
				else if (this.getStretchMode(i, j) === 0) imageType = 0;
				else imageType = 1;
				if (imageType === 0) this._drawImage(this.textureKey, frameName, offsetX, offsetY, colWidth, rowHeight);
				else this._drawTileSprite(this.textureKey, frameName, offsetX, offsetY, colWidth, rowHeight);
			}
			offsetX += colWidth;
		}
		offsetY += rowHeight;
	}
	this._endDraw();
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/ninepatch/texture/SetStretchMode.js
var IsPlainObject$6 = __webpack_exports__Utils.Objects.IsPlainObject;
var GetValue$30 = __webpack_exports__Utils.Objects.GetValue;
var SetStretchMode = function(mode) {
	if (IsPlainObject$6(mode)) {
		this.stretchMode.edge = parseMode(GetValue$30(mode, "edge", 0));
		this.stretchMode.internal = parseMode(GetValue$30(mode, "internal", 0));
	} else {
		mode = parseMode(mode);
		this.stretchMode.edge = mode;
		this.stretchMode.internal = mode;
	}
	return this;
};
var parseMode = function(mode) {
	if (typeof mode === "string") mode = EXTENDMODE[mode];
	return mode;
};
var EXTENDMODE = {
	scale: 0,
	repeat: 1
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/ninepatch/utils/IsEdge.js
var IsEdge = function(colIndex, rowIndex) {
	return colIndex === 0 || colIndex === this.columns.count - 1 || rowIndex === 0 || rowIndex === this.rows.count - 1;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/ninepatch/texture/GetStretchMode.js
var GetStretchMode = function(colIndex, rowIndex) {
	return IsEdge.call(this, colIndex, rowIndex) ? this.stretchMode.edge : this.stretchMode.internal;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/ninepatch/texture/SetPreserveRatio.js
var SetPreserveRatio = function(enable) {
	if (enable == void 0) enable = true;
	this.preserveRatio = enable;
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/ninepatch/texture/SetMaxFixedPartScale.js
var SetMaxFixedPartScale = function(scaleX, scaleY) {
	if (scaleY === void 0) scaleY = scaleX;
	this.maxFixedPartScaleX = scaleX;
	this.maxFixedPartScaleY = scaleY;
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/ninepatch/Methods.js
var Methods_default = {
	_beginDraw: NOOP,
	_drawImage: NOOP,
	_drawTileSprite: NOOP,
	_endDraw: NOOP,
	setGetFrameNameCallback: SetGetFrameNameCallback,
	setBaseTexture: SetBaseTexture,
	updateTexture: UpdateTexture,
	setStretchMode: SetStretchMode,
	getStretchMode: GetStretchMode,
	setPreserveRatio: SetPreserveRatio,
	setMaxFixedPartScale: SetMaxFixedPartScale
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/ninepatch/NinePatch.js
var IsPlainObject$5 = __webpack_exports__Utils.Objects.IsPlainObject;
var GetValue$29 = __webpack_exports__Utils.Objects.GetValue;
var NinePatchBase = function(GOClass, type) {
	class NinePatch extends GOClass {
		constructor(scene, x, y, width, height, key, baseFrame, columns, rows, config) {
			if (IsPlainObject$5(x)) {
				config = x;
				x = GetValue$29(config, "x", 0);
				y = GetValue$29(config, "y", 0);
				width = GetValue$29(config, "width", 1);
				height = GetValue$29(config, "height", 1);
				key = GetValue$29(config, "key", void 0);
				baseFrame = GetValue$29(config, "baseFrame", void 0);
				columns = GetValue$29(config, "columns", void 0);
				rows = GetValue$29(config, "rows", void 0);
			} else if (IsPlainObject$5(width)) {
				config = width;
				width = GetValue$29(config, "width", 1);
				height = GetValue$29(config, "height", 1);
				key = GetValue$29(config, "key", void 0);
				baseFrame = GetValue$29(config, "baseFrame", void 0);
				columns = GetValue$29(config, "columns", void 0);
				rows = GetValue$29(config, "rows", void 0);
			} else if (IsPlainObject$5(key)) {
				config = key;
				key = GetValue$29(config, "key", void 0);
				baseFrame = GetValue$29(config, "baseFrame", void 0);
				columns = GetValue$29(config, "columns", void 0);
				rows = GetValue$29(config, "rows", void 0);
			} else if (IsPlainObject$5(baseFrame)) {
				config = baseFrame;
				baseFrame = GetValue$29(config, "baseFrame", void 0);
				columns = GetValue$29(config, "columns", void 0);
				rows = GetValue$29(config, "rows", void 0);
			} else if (Array.isArray(baseFrame)) {
				config = rows;
				rows = columns;
				columns = baseFrame;
				baseFrame = GetValue$29(config, "baseFrame", void 0);
			} else if (IsPlainObject$5(columns)) {
				config = columns;
				columns = GetValue$29(config, "columns", void 0);
				rows = GetValue$29(config, "rows", void 0);
			}
			if (baseFrame === void 0) baseFrame = GetValue$29(config, "frame", void 0);
			if (columns === void 0) {
				var leftWidth = GetValue$29(config, "leftWidth", void 0);
				var rightWidth = GetValue$29(config, "rightWidth", void 0);
				if (leftWidth !== void 0 && rightWidth !== void 0) columns = [
					leftWidth,
					void 0,
					rightWidth
				];
			}
			if (rows === void 0) {
				var topHeight = GetValue$29(config, "topHeight", void 0);
				var bottomHeight = GetValue$29(config, "bottomHeight", void 0);
				if (topHeight !== void 0 && bottomHeight !== void 0) rows = [
					topHeight,
					void 0,
					bottomHeight
				];
			}
			super(scene);
			this.type = type;
			this.setPosition(x, y).resize(width, height).setOrigin(.5, .5);
			this.columns = {};
			this.rows = {};
			this.stretchMode = {};
			this._tileSprite = void 0;
			this._image = void 0;
			this.setGetFrameNameCallback(GetValue$29(config, "getFrameNameCallback", void 0));
			this.setStretchMode(GetValue$29(config, "stretchMode", 0));
			this.setPreserveRatio(GetValue$29(config, "preserveRatio", true));
			var maxFixedPartScale = GetValue$29(config, "maxFixedPartScale", 1);
			var maxFixedPartScaleX = GetValue$29(config, "maxFixedPartScaleX", maxFixedPartScale);
			var maxFixedPartScaleY = GetValue$29(config, "maxFixedPartScaleY", void 0);
			this.setMaxFixedPartScale(maxFixedPartScaleX, maxFixedPartScaleY);
			this.setBaseTexture(key, baseFrame, columns, rows);
		}
		get minWidth() {
			return this.columns.minWidth;
		}
		get minHeight() {
			return this.rows.minHeight;
		}
		get fixedPartScaleX() {
			return this.columns.scale;
		}
		get fixedPartScaleY() {
			return this.rows.scale;
		}
		resize(width, height) {
			if (this.width === width && this.height === height) return this;
			if (super.resize) super.resize(width, height);
			else super.setSize(width, height);
			this.updateTexture();
			return this;
		}
		get leftWidth() {
			return this.columns.data[0];
		}
		get rightWidth() {
			return this.columns.data[this.columns.count - 1];
		}
		get topHeight() {
			return this.rows.data[0];
		}
		get bottomHeight() {
			return this.rows.data[this.rows.count - 1];
		}
	}
	Object.assign(NinePatch.prototype, Methods_default);
	return NinePatch;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/rendertexture/utils/DrawImage.js
var DrawImage = function(key, frame, x, y, width, height) {
	var textureFrame = this.scene.sys.textures.getFrame(key, frame);
	if (!textureFrame) return;
	this.stamp(key, frame, x, y, {
		originX: 0,
		originY: 0,
		scaleX: width / textureFrame.realWidth,
		scaleY: height / textureFrame.realHeight
	});
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/rendertexture/utils/DrawTileSprite.js
var DrawTileSprite = function(key, frame, x, y, width, height) {
	this.repeat(key, frame, x, y, width, height);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/rendertexture/utils/EndDraw.js
var EndDraw = function() {
	this.render();
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/rendertexture/ninepatch/NinePatch.js
var RenderTexture = __webpack_exports__GameObjects.RenderTexture;
var NinePatch = class extends NinePatchBase(RenderTexture, "rexNinePatch") {};
var Methods$4 = {
	_drawImage: DrawImage,
	_drawTileSprite: DrawTileSprite,
	_endDraw: EndDraw
};
Object.assign(NinePatch.prototype, Methods$4);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/ninepatch/NinePatch.js
var NinePatch_default = NinePatch;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/statesninepatch/Style.js
var Style = class extends ComponentBase {
	constructor(gameObject, style) {
		super(gameObject);
		return new Proxy(this, this);
	}
	get(target, prop) {
		if (HasProperty(target, prop)) return target[prop];
		var gameObject = target.parent;
		if (HasProperty(gameObject, prop)) return gameObject[prop];
	}
	set(target, prop, value) {
		if (HasProperty(target, prop)) target[prop] = value;
		else if (HasProperty(target.parent, prop)) target.parent[prop] = value;
		return true;
	}
	get key() {
		return this.parent.textureKey;
	}
	set key(value) {
		if (this.key === value) return;
		this.parent.setBaseTexture(value, this.baseFrameName);
	}
	get frame() {
		return this.parent.baseFrameName;
	}
	set frame(value) {
		if (this.frame === value) return;
		this.parent.setBaseTexture(this.parent.textureKey, value);
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/statesninepatch/StatesNinePatch.js
var GetValue$28 = __webpack_exports__Utils.Objects.GetValue;
var StatesNinePatch = class extends NinePatch_default {
	constructor(scene, config) {
		if (config === void 0) config = {};
		super(scene, config);
		this.type = "rexStatesNinePatch";
		var effectConfig = GetValue$28(config, "effects", true);
		if (effectConfig) effectproperties_default(this, effectConfig);
		this.style = new Style(this, config);
		config.style = this.style;
		this.addStyleManager(config);
		delete config.style;
	}
};
Object.assign(StatesNinePatch.prototype, HelperMethods_default);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/build/DecorateGameObject.js
var Properties = [
	"alpha",
	"tint",
	"flipX",
	"flipY"
];
var DecorateGameObject = function(gameObject, config) {
	if (!config) return gameObject;
	for (var i = 0, cnt = Properties.length; i < cnt; i++) {
		var propertyName = Properties[i];
		if (propertyName in config && propertyName in gameObject) gameObject[propertyName] = config[propertyName];
	}
	if ("origin" in config && "originX" in gameObject) gameObject.setOrigin(config.origin);
	else {
		var originX, originY;
		if ("originX" in config && "originX" in gameObject) originX = config.originX;
		if ("originY" in config && "originY" in gameObject) originY = config.originY;
		if (originX !== void 0 && originY !== void 0) gameObject.setOrigin(originX, originY);
	}
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/build/CreateBackground.js
var CreateBackground = function(scene, config) {
	var gameObjectType;
	if (config) {
		if (config.hasOwnProperty("$type")) gameObjectType = config.$type;
		else if (config.hasOwnProperty("barColor")) gameObjectType = "bar";
		else if (config.hasOwnProperty("leftWidth")) gameObjectType = "nineSlice";
		else if (config.hasOwnProperty("key")) gameObjectType = "image";
	}
	var gameObject;
	switch (gameObjectType) {
		case "bar":
			gameObject = new StatesBarRectangle(scene, config);
			break;
		case "image":
			gameObject = new StatesImage(scene, config);
			break;
		case "nineSlice":
			if (!config.hasOwnProperty("stretchMode")) gameObject = new StatesNineSlice(scene, config);
			else gameObject = new StatesNinePatch(scene, config);
			break;
		default: gameObject = new StatesRoundRectangle(scene, config);
	}
	DecorateGameObject(gameObject, config);
	scene.add.existing(gameObject);
	return gameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/slider/methods/PositionToPercent.js
var Percent = __webpack_exports__Math.Percent;
var PositionToPercent = function(startPoint, endPoint, currentPoint) {
	var value;
	if (startPoint.y === endPoint.y) value = Percent(currentPoint.x, startPoint.x, endPoint.x);
	else if (startPoint.x === endPoint.x) value = Percent(currentPoint.y, startPoint.y, endPoint.y);
	return value;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/slider/methods/input/GetValueByPosition.js
var GetValueByPosition = function(x, y) {
	tmpPoint$3.x = x;
	tmpPoint$3.y = y;
	var startPoint, endPoint;
	if (!this.reverseAxis) {
		startPoint = this.getStartPoint();
		endPoint = this.getEndPoint();
	} else {
		startPoint = this.getEndPoint();
		endPoint = this.getStartPoint();
	}
	return PositionToPercent(startPoint, endPoint, tmpPoint$3);
};
var tmpPoint$3 = {};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/slider/methods/input/OnDragThumb.js
var OnDragThumb = function(pointer, dragX, dragY) {
	if (!this.enable || !this.inputActive) return;
	this.value = GetValueByPosition.call(this, dragX, dragY);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/slider/methods/input/OnTouchTrack.js
var OnTouchTrack = function(pointer) {
	if (!this.enable || !this.inputActive) return;
	if (!pointer.isDown) return;
	var value = GetValueByPosition.call(this, pointer.worldX, pointer.worldY);
	this.stopEaseValue();
	if (this.easeValueDuration === 0 || Math.abs(this.value - value) < .1) this.value = value;
	else this.easeValueTo(value);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/slider/methods/input/RegisterInputEvents.js
var GetValue$27 = __webpack_exports__Utils.Objects.GetValue;
var RegisterInputEvents = function(config) {
	this.inputActive = false;
	var inputMode = GetValue$27(config, "input", 0);
	if (typeof inputMode === "string") inputMode = INPUTMODE[inputMode];
	var thumb = this.childrenMap.thumb;
	switch (inputMode) {
		case 0:
			if (thumb) {
				thumb.setInteractive();
				this.scene.input.setDraggable(thumb);
				thumb.on("dragstart", function(pointer) {
					this.inputActive = true;
					this.eventEmitter.emit("inputstart", pointer);
				}, this).on("dragend", function(pointer) {
					this.inputActive = false;
					this.eventEmitter.emit("inputend", pointer);
				}, this).on("drag", OnDragThumb, this);
			}
			break;
		case 1:
			this.setInteractive().on("pointerdown", function(pointer) {
				this.inputActive = true;
				this.eventEmitter.emit("inputstart", pointer);
			}, this).on("pointerdown", OnTouchTrack, this);
			var OnReleaseTrack = function(pointer) {
				if (!this.inputActive) return;
				this.inputActive = false;
				this.eventEmitter.emit("inputend", pointer);
			};
			this.scene.input.on("pointerup", OnReleaseTrack, this).on("pointermove", OnTouchTrack, this);
			this.once("destroy", function() {
				this.scene.input.on("pointerup", OnReleaseTrack, this).off("pointermove", OnTouchTrack, this);
			}, this);
	}
};
var INPUTMODE = {
	pan: 0,
	drag: 0,
	click: 1,
	none: -1
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/slider/methods/GetThumbAlignPoint.js
var GetThumbAlignPoint = function(align, out) {
	if (out === void 0) out = tmpPoint$2;
	var thumb = this.childrenMap.thumb;
	var currentX = thumb.x;
	var currentY = thumb.y;
	AlignIn(thumb, this.innerLeft, this.innerTop, this.innerWidth, this.innerHeight, align);
	out.x = thumb.x;
	out.y = thumb.y;
	thumb.x = currentX;
	thumb.y = currentY;
	return out;
};
var tmpPoint$2 = {};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/slider/methods/GetStartPoint.js
var AlignLeft$1 = __webpack_exports__Display.Align.LEFT_CENTER;
var AlignTop$1 = __webpack_exports__Display.Align.TOP_CENTER;
var GetStartPoint = function(out) {
	if (out === void 0) out = tmpPoint$1;
	if (this.childrenMap.thumb) {
		var align = this.orientation === 0 ? AlignLeft$1 : AlignTop$1;
		GetThumbAlignPoint.call(this, align, out);
	} else if (this.orientation === 0) {
		out.x = this.innerLeft + 1;
		out.y = this.centerY;
	} else {
		out.x = this.centerX;
		out.y = this.innerTop + 1;
	}
	return out;
};
var tmpPoint$1 = {};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/slider/methods/GetEndPoint.js
var AlignRight$1 = __webpack_exports__Display.Align.RIGHT_CENTER;
var AlignBottom$1 = __webpack_exports__Display.Align.BOTTOM_CENTER;
var GetEndoint = function(out) {
	if (out === void 0) out = tmpPoint;
	if (this.childrenMap.thumb) {
		var align = this.orientation === 0 ? AlignRight$1 : AlignBottom$1;
		GetThumbAlignPoint.call(this, align, out);
	} else if (this.orientation === 0) {
		out.x = this.innerRight - 1;
		out.y = this.centerY;
	} else {
		out.x = this.centerX;
		out.y = this.innerBottom - 1;
	}
	return out;
};
var tmpPoint = {};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/slider/methods/PercentToPosition.js
var Linear = __webpack_exports__Math.Linear;
var PercentToPosition = function(t, startPoint, endPoint, out) {
	if (out === void 0) out = tmpOut;
	out.x = Linear(startPoint.x, endPoint.x, t);
	out.y = Linear(startPoint.y, endPoint.y, t);
	return out;
};
var tmpOut = {};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/slider/methods/UpdateThumb.js
var UpdateThumb = function(t) {
	var thumb = this.childrenMap.thumb;
	if (thumb === void 0) return this;
	if (t === void 0) t = this.value;
	var startPoint, endPoint;
	if (!this.reverseAxis) {
		startPoint = this.getStartPoint();
		endPoint = this.getEndPoint();
	} else {
		startPoint = this.getEndPoint();
		endPoint = this.getStartPoint();
	}
	PercentToPosition(t, startPoint, endPoint, thumb);
	thumb.x += this.thumbOffsetX;
	thumb.y += this.thumbOffsetY;
	this.resetChildPositionState(thumb);
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/slider/methods/UpdateIndicator.js
var AlignLeft = __webpack_exports__Display.Align.LEFT_CENTER;
var AlignTop = __webpack_exports__Display.Align.TOP_CENTER;
var AlignRight = __webpack_exports__Display.Align.RIGHT_CENTER;
var AlignBottom = __webpack_exports__Display.Align.BOTTOM_CENTER;
var UpdateIndicator = function(t) {
	var indicator = this.childrenMap.indicator;
	if (indicator === void 0) return this;
	if (t === void 0) t = this.value;
	var reverseAxis = this.reverseAxis;
	var newWidth, newHeight;
	var thumb = this.childrenMap.thumb;
	if (thumb) {
		if (this.orientation === 0) {
			var thumbWidth = GetDisplayWidth(thumb);
			if (!reverseAxis) {
				var thumbLeft = thumb.x - thumbWidth * thumb.originX;
				newWidth = thumbLeft + thumbWidth - this.left;
			} else {
				var thumbLeft = thumb.x - thumbWidth * thumb.originX;
				newWidth = this.right - thumbLeft;
			}
		} else {
			var thumbHeight = GetDisplayHeight(thumb);
			if (!reverseAxis) {
				var thumbTop = thumb.y - thumbHeight * thumb.originY;
				newHeight = thumbTop + thumbHeight - this.top;
			} else {
				var thumbTop = thumb.y - thumbHeight * thumb.originY;
				newHeight = this.bottom - thumbTop;
			}
		}
	} else if (this.orientation === 0) newWidth = this.width * t;
	else newHeight = this.height * t;
	ResizeGameObject(indicator, newWidth, newHeight);
	var align;
	if (!reverseAxis) align = this.orientation === 0 ? AlignLeft : AlignTop;
	else align = this.orientation === 0 ? AlignRight : AlignBottom;
	QuickSet(indicator, this, align);
	this.resetChildPositionState(indicator);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/slider/Slider.js
var GetValue$26 = __webpack_exports__Utils.Objects.GetValue;
var IsPlainObject$4 = __webpack_exports__Utils.Objects.IsPlainObject;
var Clamp$2 = __webpack_exports__Math.Clamp;
var SnapTo$2 = __webpack_exports__Math.Snap.To;
var Slider = class extends ProgressBase_default(Sizer) {
	constructor(scene, config) {
		super(scene, config);
		this.type = "rexSlider";
		this.bootProgressBase(config);
		this.reverseAxis = GetValue$26(config, "reverseAxis", false);
		var background = GetValue$26(config, "background", void 0);
		var track = GetValue$26(config, "track", void 0);
		var indicator = GetValue$26(config, "indicator", void 0);
		var thumb = GetValue$26(config, "thumb", void 0);
		if (background) {
			if (IsPlainObject$4(background)) background = CreateBackground(scene, background);
			this.addBackground(background);
		}
		if (track) {
			if (IsPlainObject$4(track)) track = CreateBackground(scene, track);
			this.add(track, {
				proportion: 1,
				expand: true,
				minWidth: this.orientation === 0 ? 0 : void 0,
				minHeight: this.orientation === 1 ? 0 : void 0
			});
		}
		if (indicator) {
			if (IsPlainObject$4(indicator)) indicator = CreateBackground(scene, indicator);
			this.pin(indicator);
		}
		if (thumb) {
			if (IsPlainObject$4(thumb)) thumb = CreateBackground(scene, thumb);
			this.pin(thumb);
			var thumbOffsetX = GetValue$26(config, "thumbOffsetX", 0);
			var thumbOffsetY = GetValue$26(config, "thumbOffsetY", 0);
			this.setThumbOffset(thumbOffsetX, thumbOffsetY);
		}
		this.addChildrenMap("background", background);
		this.addChildrenMap("track", track);
		this.addChildrenMap("indicator", indicator);
		this.addChildrenMap("thumb", thumb);
		this.setEnable(GetValue$26(config, "enable", void 0));
		var gap = GetValue$26(config, "tick", void 0);
		if (gap === void 0) gap = GetValue$26(config, "gap", void 0);
		this.setGap(gap);
		RegisterInputEvents.call(this, config);
		this.setValue(GetValue$26(config, "value", 0), GetValue$26(config, "min", void 0), GetValue$26(config, "max", void 0));
	}
	setEnable(enable) {
		if (enable === void 0) enable = true;
		this.enable = enable;
		return this;
	}
	setGap(gap, min, max) {
		if (gap && min !== void 0) gap = gap / (max - min);
		this.gap = gap;
		return this;
	}
	setTick(tick, min, max) {
		this.setGap(tick, min, max);
		return this;
	}
	get tick() {
		return this.gap;
	}
	set tick(value) {
		this.gap = value;
	}
	setThumbOffset(x, y) {
		this.thumbOffsetX = x;
		this.thumbOffsetY = y;
		return this;
	}
	get value() {
		return this._value;
	}
	set value(value) {
		if (this.gap !== void 0) value = SnapTo$2(value, this.gap);
		var oldValue = this._value;
		this._value = Clamp$2(value, 0, 1);
		if (oldValue !== this._value) {
			this.updateThumb(this._value);
			this.updateIndicator(this._value);
			this.eventEmitter.emit("valuechange", this._value, oldValue, this.eventEmitter);
		}
	}
	postLayout(parent, newWidth, newHeight) {
		this.updateThumb();
		this.updateIndicator();
		super.postLayout(parent, newWidth, newHeight);
		return this;
	}
};
var methods$1 = {
	getStartPoint: GetStartPoint,
	getEndPoint: GetEndoint,
	updateThumb: UpdateThumb,
	updateIndicator: UpdateIndicator
};
Object.assign(Slider.prototype, methods$1);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/scrollbar/ScrollBar.js
var GetValue$25 = __webpack_exports__Utils.Objects.GetValue;
var ScrollBar = class extends Sizer {
	constructor(scene, config) {
		super(scene, config);
		this.type = "rexScrollBar";
		var background = GetValue$25(config, "background", void 0);
		var buttonsConfig = GetValue$25(config, "buttons", void 0);
		var button0 = GetValue$25(buttonsConfig, "top", GetValue$25(buttonsConfig, "left", void 0));
		var button1 = GetValue$25(buttonsConfig, "bottom", GetValue$25(buttonsConfig, "right", void 0));
		var slider, sliderConfig = GetValue$25(config, "slider", void 0);
		if (background) this.addBackground(background);
		if (button0) {
			this.add(button0);
			var inTouching = new InTouching_default(button0);
			inTouching.on("intouch", function() {
				if (!this.enable) return;
				var step = !slider.reverseAxis ? -this.scrollStep : this.scrollStep;
				this.value += step;
			}, this);
		}
		if (sliderConfig) {
			sliderConfig.orientation = this.orientation;
			sliderConfig.eventEmitter = this;
			sliderConfig.value = null;
			var proportion;
			if (this.orientation === 0) proportion = GetValue$25(sliderConfig, "width", void 0) === void 0 ? 1 : 0;
			else proportion = GetValue$25(sliderConfig, "height", void 0) === void 0 ? 1 : 0;
			slider = new Slider(scene, sliderConfig);
			scene.add.existing(slider);
			this.add(slider, { proportion });
		}
		if (button1) {
			this.add(button1);
			var inTouching = new InTouching_default(button1);
			inTouching.on("intouch", function() {
				if (!this.enable) return;
				var step = !slider.reverseAxis ? this.scrollStep : -this.scrollStep;
				this.value += step;
			}, this);
		}
		var buttons = [button0, button1];
		this.addChildrenMap("background", background);
		this.addChildrenMap("slider", slider);
		this.addChildrenMap("buttons", buttons);
		var callback = GetValue$25(config, "valuechangeCallback", null);
		if (callback !== null) {
			var scope = GetValue$25(config, "valuechangeCallbackScope", void 0);
			this.on("valuechange", callback, scope);
		}
		this.setEnable(GetValue$25(config, "enable", void 0));
		this.setValue(GetValue$25(config, "value", 0));
		this.setScrollStep(GetValue$25(buttonsConfig, "step", .01));
	}
	setScrollStep(value) {
		this.scrollStep = value;
		return this;
	}
	get enable() {
		if (this.childrenMap.slider) return this.childrenMap.slider.enable;
		else return false;
	}
	set enable(value) {
		if (this.childrenMap.slider) this.childrenMap.slider.setEnable(value);
	}
	setEnable(enable) {
		if (enable === void 0) enable = true;
		this.enable = enable;
		return this;
	}
	get value() {
		if (this.childrenMap.slider) return this.childrenMap.slider.value;
		else return 0;
	}
	set value(value) {
		if (!this.childrenMap.slider) return;
		this.childrenMap.slider.value = value;
	}
	setValue(value, min, max) {
		if (this.childrenMap.slider) this.childrenMap.slider.setValue(value, min, max);
		return this;
	}
	addValue(inc, min, max) {
		if (this.childrenMap.slider) this.childrenMap.slider.addValue(inc, min, max);
		return this;
	}
	getValue(min, max) {
		if (this.childrenMap.slider) return this.childrenMap.slider.getValue(min, max);
		else return 0;
	}
	easeValueTo(value, min, max) {
		if (this.childrenMap.slider) this.childrenMap.slider.easeValueTo(value, min, max);
		return this;
	}
	stopEaseValue() {
		if (this.childrenMap.slider) this.childrenMap.slider.stopEaseValue();
		return this;
	}
	setEaseValueDuration(duration) {
		if (this.childrenMap.slider) this.childrenMap.slider.setEaseValueDuration(duration);
		return this;
	}
	setEaseValueFunction(ease) {
		if (this.childrenMap.slider) this.childrenMap.slider.setEaseValueFunction(ease);
		return this;
	}
	setGap(gap, min, max) {
		if (this.childrenMap.slider) this.childrenMap.slider.setGap(gap, min, max);
		return this;
	}
	get gap() {
		if (this.childrenMap.slider) return this.childrenMap.slider.gap;
	}
	set gap(value) {
		if (this.childrenMap.slider) this.childrenMap.slider.gap = value;
	}
	setTick(tick, min, max) {
		this.setGap(tick, min, max);
		return this;
	}
	get tick() {
		if (this.childrenMap.slider) return this.childrenMap.slider.tick;
	}
	set tick(value) {
		if (this.childrenMap.slider) this.childrenMap.slider.tick = value;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/scrollable/methods/CreateScrollbar.js
var CreateScrollbar = function(scene, config) {
	if (config === void 0) config = {};
	var sliderConfig = Clone(config);
	config = { slider: sliderConfig };
	config.orientation = sliderConfig.orientation;
	delete sliderConfig.orientation;
	config.background = sliderConfig.background;
	delete sliderConfig.background;
	config.buttons = sliderConfig.buttons;
	delete sliderConfig.buttons;
	config.value = null;
	var scrollBar = new ScrollBar(scene, config);
	scene.add.existing(scrollBar);
	var slider = scrollBar.childrenMap.slider;
	scrollBar.addChildrenMap("track", slider.childrenMap.track);
	scrollBar.addChildrenMap("indicator", slider.childrenMap.indicator);
	scrollBar.addChildrenMap("thumb", slider.childrenMap.thumb);
	return scrollBar;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/input/scroller/methods/StateActions.js
var SnapTo$1 = __webpack_exports__Math.Snap.To;
__webpack_exports__Math.Clamp;
var OnDragStart = function() {
	this.emit("dragstart");
};
var OnDragEnd = function() {
	this.emit("dragend");
};
var Dragging = function() {
	this.value += this.dragDelta;
};
var OnSliding = function() {
	var start = this.value;
	var speed = this.dragSpeed;
	var snapStep = this.snapStep;
	if (!!!snapStep) {
		if (speed === 0) {
			this._slowDown.stop();
			this._state.next();
		} else {
			var dec = this.slidingDeceleration;
			this._slowDown.init(start, speed > 0, speed, dec);
		}
	} else {
		var end = start;
		var dist = speed === 0 ? 0 : speed * speed / (2 * this.slidingDeceleration);
		end += speed > 0 ? dist : -dist;
		end = SnapTo$1(end, snapStep, this.minValue);
		dist = Math.abs(end - start);
		if (dist > 0) {
			var dec;
			if (speed === 0) {
				dec = this.backDeceleration;
				speed = Math.sqrt(2 * dec * dist);
			} else {
				dec = speed * speed / (2 * dist);
				dec *= .99;
			}
			this._slowDown.init(start, void 0, speed, dec, end);
		} else {
			this._slowDown.stop();
			this._state.next();
		}
	}
};
var Sliding = function(time, delta) {
	delta *= .001;
	var newValue = this._slowDown.update(delta).value;
	if (this.overMax(newValue)) {
		this.value = this.maxValue;
		this._slowDown.stop();
	} else if (this.overMin(newValue)) {
		this.value = this.minValue;
		this._slowDown.stop();
	} else this.value = newValue;
};
var OnBack = function() {
	var start = this.value;
	var end = this.outOfMinBound ? this.minValue : this.maxValue;
	var dist = Math.abs(end - start);
	var dec = this.backDeceleration;
	var speed = Math.sqrt(2 * dec * dist);
	this._slowDown.init(start, void 0, speed, dec, end);
};
var Back = function(time, delta) {
	delta *= .001;
	this.value = this._slowDown.update(delta).value;
	if (!this._slowDown.isMoving) this._state.next();
};
var Stop = function() {
	this._slowDown.stop();
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/input/scroller/methods/State.js
var State = class extends fsm_default {
	constructor(parent, config) {
		super(config);
		this.parent = parent;
		this.init();
	}
	init() {
		this.start("IDLE");
	}
	next_IDLE() {
		var nextState, parent = this.parent;
		if (parent.dragState.isDown) nextState = parent.dragThreshold === 0 ? "DRAG" : "DRAGBEGIN";
		return nextState;
	}
	update_IDLE(time, delta) {
		this.next();
	}
	next_DRAGBEGIN() {
		var nextState, parent = this.parent, dragState = parent.dragState;
		if (dragState.isDown) nextState = dragState.pointer.getDistance() >= parent.dragThreshold ? "DRAG" : "DRAGBEGIN";
		else nextState = "IDLE";
		return nextState;
	}
	update_DRAGBEGIN(time, delta) {
		this.next();
	}
	next_DRAG() {
		var nextState, parent = this.parent;
		if (parent.dragState.isUp) {
			if (parent.outOfBounds) nextState = "BACK";
			else if (parent.slidingEnable) nextState = "SLIDE";
			else nextState = "IDLE";
		}
		return nextState;
	}
	update_DRAG(time, delta) {
		var parent = this.parent;
		if (parent.dragState.justMoved) Dragging.call(parent);
		this.next();
	}
	enter_DRAG() {
		OnDragStart.call(this.parent);
	}
	exit_DRAG() {
		OnDragEnd.call(this.parent);
	}
	next_SLIDE() {
		var nextState, parent = this.parent;
		if (parent.dragState.isDown) nextState = "DRAG";
		else if (!parent.isSliding) nextState = "IDLE";
		return nextState;
	}
	enter_SLIDE() {
		OnSliding.call(this.parent);
	}
	exit_SLIDE() {
		Stop.call(this.parent);
	}
	update_SLIDE(time, delta) {
		Sliding.call(this.parent, time, delta);
		this.next();
	}
	next_BACK() {
		var nextState, parent = this.parent;
		if (parent.dragState.isDown) nextState = "DRAG";
		else if (!parent.isPullBack) nextState = "IDLE";
		return nextState;
	}
	enter_BACK() {
		OnBack.call(this.parent);
	}
	exit_BACK() {
		Stop.call(this.parent);
	}
	update_BACK(time, delta) {
		Back.call(this.parent, time, delta);
		this.next();
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/input/dragspeed/DragSpeed.js
var GetValue$24 = __webpack_exports__Utils.Objects.GetValue;
var DistanceBetween = __webpack_exports__Math.Distance.Between;
var DragSpeed = class extends ComponentBase {
	constructor(gameObject, config) {
		super(gameObject, config);
		this._enable = void 0;
		this.rectBoundsInteractive = GetValue$24(config, "rectBoundsInteractive", false);
		if (!this.rectBoundsInteractive) gameObject.setInteractive(GetValue$24(config, "inputConfig", void 0));
		this.resetFromJSON(config);
		this.boot();
	}
	resetFromJSON(o) {
		this.pointer = void 0;
		this.isInTouched = false;
		this.holdStartTime = void 0;
		this.x = void 0;
		this.y = void 0;
		this.preX = void 0;
		this.preY = void 0;
		this.localX = void 0;
		this.localY = void 0;
		this.justMoved = false;
		this.setEnable(GetValue$24(o, "enable", true));
		this.holdThreshold = GetValue$24(o, "holdThreshold", 50);
		this.pointerOutReleaseEnable = GetValue$24(o, "pointerOutRelease", true);
		return this;
	}
	boot() {
		var scene = this.scene;
		var gameObject = this.parent;
		if (!this.rectBoundsInteractive) {
			gameObject.on("pointerdown", this.onPointIn, this);
			gameObject.on("pointerup", this.onPointOut, this);
			if (this.pointerOutReleaseEnable) gameObject.on("pointerout", this.onPointOut, this);
			gameObject.on("pointermove", this.onPointerMove, this);
		} else {
			scene.input.on("pointerdown", this.onPointIn, this);
			scene.input.on("pointerup", this.onPointOut, this);
			scene.input.on("pointermove", this.onPointerMove, this);
		}
		scene.sys.events.on("preupdate", this.preupdate, this);
	}
	shutdown(fromScene) {
		if (this.isShutdown) return;
		var scene = this.scene;
		this.parent;
		if (!this.rectBoundsInteractive) {} else {
			scene.input.off("pointerdown", this.onPointIn, this);
			scene.input.off("pointerup", this.onPointOut, this);
			scene.input.off("pointermove", this.onPointerMove, this);
		}
		scene.sys.events.off("preupdate", this.preupdate, this);
		this.pointer = void 0;
		super.shutdown(fromScene);
	}
	get enable() {
		return this._enable;
	}
	set enable(e) {
		if (this._enable === e) return;
		if (!e) {
			this.isInTouched = false;
			this.pointer = void 0;
		}
		this._enable = e;
	}
	setEnable(e) {
		if (e === void 0) e = true;
		this.enable = e;
		return this;
	}
	toggleEnable() {
		this.setEnable(!this.enable);
		return this;
	}
	setPointerOutReleaseEnable(enable) {
		if (enable === void 0) enable = true;
		this.pointerOutReleaseEnable = enable;
		return this;
	}
	get isDown() {
		return this.pointer && this.pointer.isDown;
	}
	get isUp() {
		return !this.isDown;
	}
	get dx() {
		return this.x - this.preX;
	}
	get dy() {
		return this.y - this.preY;
	}
	get dt() {
		return GetTickDelta(this.scene);
	}
	get speed() {
		if (this.x === this.preX && this.y === this.preY) return 0;
		return DistanceBetween(this.preX, this.preY, this.x, this.y) / (this.dt * .001);
	}
	get speedX() {
		return this.dx / (this.dt * .001);
	}
	get speedY() {
		return this.dy / (this.dt * .001);
	}
	onPointIn(pointer, localX, localY) {
		if (!this.enable || !pointer.isDown || this.pointer !== void 0) return;
		if (this.rectBoundsInteractive && !IsPointerInBounds(this.parent, pointer)) return;
		this.pointer = pointer;
		this.localX = localX;
		this.localY = localY;
	}
	onPointOut(pointer) {
		if (!this.enable || this.pointer !== pointer) return;
		this.pointer = void 0;
	}
	onPointerMove(pointer, localX, localY) {
		if (!this.enable || !pointer.isDown || this.pointer !== pointer) return;
		if (this.rectBoundsInteractive && this.pointerOutReleaseEnable && !IsPointerInBounds(this.parent, pointer)) {
			this.onPointOut(pointer);
			return;
		}
		this.localX = localX;
		this.localY = localY;
	}
	preupdate(time, delta) {
		if (!this.enable) return;
		var pointer = this.pointer;
		this.justMoved = false;
		if (pointer && !this.isInTouched) {
			this.x = pointer.worldX;
			this.y = pointer.worldY;
			this.preX = pointer.worldX;
			this.preY = pointer.worldY;
			this.isInTouched = true;
			this.holdStartTime = void 0;
			this.emit("touchstart", pointer, this.localX, this.localY);
		} else if (pointer && this.isInTouched) {
			if (this.x === pointer.x && this.y === pointer.y) {
				if (this.holdStartTime === void 0) this.holdStartTime = time;
				else if (time - this.holdStartTime > this.holdThreshold) {
					this.preX = this.x;
					this.preY = this.y;
				}
			} else {
				this.preX = this.x;
				this.preY = this.y;
				this.x = pointer.worldX;
				this.y = pointer.worldY;
				this.holdStartTime = void 0;
				this.justMoved = true;
				this.emit("touchmove", pointer, this.localX, this.localY);
			}
		} else if (!pointer && this.isInTouched) {
			this.isInTouched = false;
			this.holdStartTime = void 0;
			this.emit("touchend", pointer);
		}
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/dragspeed.js
var dragspeed_default = DragSpeed;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/movement/Movement.js
var GetValue$23 = __webpack_exports__Utils.Objects.GetValue;
var Movement = class {
	constructor(config) {
		this.resetFromJSON(config);
	}
	resetFromJSON(o) {
		this.setValue(GetValue$23(o, "value", 0));
		this.setSpeed(GetValue$23(o, "speed", 0));
		this.setAcceleration(GetValue$23(o, "acceleration", 0));
		return this;
	}
	reset() {
		this.setValue(0);
		this.setSpeed(0);
		this.setAcceleration(0);
	}
	setValue(value) {
		this.value = value;
		return this;
	}
	setSpeed(speed) {
		this.speed = speed;
		return this;
	}
	setAcceleration(acc) {
		this.acceleration = acc;
		return this;
	}
	updateSpeed(delta) {
		if (this.acceleration !== 0) {
			this.speed += this.acceleration * delta;
			if (this.speed < 0) this.speed = 0;
		}
		return this;
	}
	getDeltaValue(delta) {
		this.updateSpeed(delta);
		if (this.speed <= 0) return 0;
		return this.speed * delta;
	}
	update(delta) {
		this.updateSpeed(delta);
		if (this.speed > 0) this.value += this.getDeltaValue(delta);
		return this;
	}
	get isMoving() {
		return this.speed > 0;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/movement/SlowDown.js
var SlowDown = class {
	constructor() {
		this.value;
		this.dir;
		this.movement = new Movement();
	}
	init(start, dir, speed, dec, end) {
		this.value = start;
		this.end = end;
		if (end !== void 0) this.dir = start < end;
		else this.dir = dir;
		speed = Math.abs(speed);
		this.movement.setSpeed(speed).setAcceleration(-dec);
		return this;
	}
	stop() {
		this.movement.reset();
	}
	update(delta) {
		var d = this.movement.getDeltaValue(delta);
		if (!this.dir) d = -d;
		if (this.end === void 0) this.value += d;
		else if (d === 0) this.value = this.end;
		else {
			this.value += d;
			if (this.dir) {
				if (this.value > this.end) this.value = this.end;
			} else if (this.value < this.end) this.value = this.end;
		}
		return this;
	}
	get isMoving() {
		return this.movement.isMoving;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/input/scroller/Scroller.js
var GetValue$22 = __webpack_exports__Utils.Objects.GetValue;
var Clamp$1 = __webpack_exports__Math.Clamp;
var Scroller = class extends ComponentBase {
	constructor(gameObject, config) {
		super(gameObject, config);
		var enable = GetValue$22(config, "enable", true);
		this._state = new State(this, {
			enable,
			eventEmitter: false
		});
		var drapSpeedConfig = {
			rectBoundsInteractive: GetValue$22(config, "rectBoundsInteractive", false),
			inputConfig: GetValue$22(config, "inputConfig", void 0),
			enable,
			pointerOutRelease: GetValue$22(config, "pointerOutRelease", true),
			eventEmitter: false
		};
		this.dragState = new dragspeed_default(gameObject, drapSpeedConfig);
		this._enable = void 0;
		this._value = void 0;
		this._slowDown = new SlowDown();
		this.setSnapStep(GetValue$22(config, "snapStep", void 0));
		var callback = GetValue$22(config, "valuechangeCallback", null);
		if (callback !== null) {
			var scope = GetValue$22(config, "valuechangeCallbackScope", void 0);
			this.on("valuechange", callback, scope);
		}
		callback = GetValue$22(config, "overmaxCallback", null);
		if (callback !== null) {
			var scope = GetValue$22(config, "overmaxCallbackScope", void 0);
			this.on("overmax", callback, scope);
		}
		callback = GetValue$22(config, "overminCallback", null);
		if (callback !== null) {
			var scope = GetValue$22(config, "overminCallbackScope", void 0);
			this.on("overmin", callback, scope);
		}
		this.resetFromJSON(config);
		this.boot();
	}
	resetFromJSON(o) {
		this.setOrientationMode(GetValue$22(o, "orientation", 0));
		this.setDragThreshold(GetValue$22(o, "threshold", 10));
		this.setSlidingDeceleration(GetValue$22(o, "slidingDeceleration", 5e3));
		this.setBackDeceleration(GetValue$22(o, "backDeceleration", 2e3));
		var dragRate = GetValue$22(o, "dragRate", 1);
		dragRate = dragRate * (GetValue$22(o, "dragReverse", false) ? -1 : 1);
		this.setDragRate(dragRate);
		var bounds = GetValue$22(o, "bounds", void 0);
		if (bounds) this.setBounds(bounds);
		else this.setBounds(GetValue$22(o, "max", 0), GetValue$22(o, "min", 0));
		this.setValue(GetValue$22(o, "value", this.maxValue || 0));
		this.setEnable(GetValue$22(o, "enable", true));
		return this;
	}
	boot() {
		this.scene.sys.events.on("preupdate", this._state.update, this._state);
	}
	shutdown(fromScene) {
		if (this.isShutdown) return;
		this.scene.sys.events.off("preupdate", this._state.update, this._state);
		this._state.destroy(fromScene);
		this.dragState.destroy(fromScene);
		this._state = void 0;
		this.dragState = void 0;
		super.shutdown(fromScene);
	}
	get enable() {
		return this._enable;
	}
	set enable(e) {
		if (this._enable === e) return;
		this._enable = e;
		this._state.setEnable(e);
		this.dragState.setEnable(e);
		return this;
	}
	setEnable(e) {
		if (e === void 0) e = true;
		this.enable = e;
		return this;
	}
	toggleEnable() {
		this.setEnable(!this.enable);
		return this;
	}
	setOrientationMode(m) {
		if (typeof m === "string") m = ORIENTATIONMODE[m];
		this.orientationMode = m;
		return this;
	}
	setDragThreshold(distance) {
		this.dragThreshold = distance;
		return this;
	}
	setSlidingDeceleration(dec) {
		this.slidingDeceleration = dec;
		return this;
	}
	setBackDeceleration(dec) {
		this.backDeceleration = dec;
		return this;
	}
	setDragRate(ratio) {
		this.dragRate = ratio;
		return this;
	}
	setBounds(value0, value1) {
		if (Array.isArray(value0)) {
			var bounds = value0;
			value0 = bounds[0];
			value1 = bounds[1];
		}
		if (value0 < value1) {
			this.minValue = value0;
			this.maxValue = value1;
		} else {
			this.minValue = value1;
			this.maxValue = value0;
		}
		return this;
	}
	setSnapStep(snapStep) {
		this.snapStep = snapStep;
		return this;
	}
	get value() {
		return this._value;
	}
	set value(value) {
		if (value === this._value) return;
		var oldValue = this._value;
		var isOverMax = this.overMax(value);
		var isOverMin = this.overMin(value);
		if (isOverMax) this.emit("overmax", value, oldValue);
		if (isOverMin) this.emit("overmin", value, oldValue);
		if (!this.backEnable) {
			if (isOverMax) value = this.maxValue;
			if (isOverMin) value = this.minValue;
		}
		this._value = value;
		this.emit("valuechange", value, oldValue);
	}
	setValue(value, clamp) {
		if (clamp === void 0) clamp = false;
		if (clamp) value = Clamp$1(value, this.minValue, this.maxValue);
		this.value = value;
		return this;
	}
	addValue(inc, clamp) {
		this.setValue(this.value + inc, clamp);
		return this;
	}
	get state() {
		return this._state.state;
	}
	get isDragging() {
		return this.dragState.isInTouched;
	}
	get outOfMaxBound() {
		return this.overMax(this.value);
	}
	get outOfMinBound() {
		return this.overMin(this.value);
	}
	get outOfBounds() {
		return this.outOfMinBound || this.outOfMaxBound;
	}
	overMax(value) {
		return this.maxValue != null && value > this.maxValue;
	}
	overMin(value) {
		return this.minValue != null && value < this.minValue;
	}
	get backEnable() {
		return typeof this.backDeceleration === "number";
	}
	get isPullBack() {
		return this._slowDown.isMoving;
	}
	get slidingEnable() {
		return typeof this.slidingDeceleration === "number";
	}
	get isSliding() {
		return this._slowDown.isMoving;
	}
	get dragDelta() {
		var delta;
		if (this.orientationMode === 0) delta = this.dragState.dy;
		else if (this.orientationMode === 1) delta = this.dragState.dx;
		else delta = 0;
		delta *= this.dragRate;
		return delta;
	}
	get dragSpeed() {
		var speed;
		if (this.orientationMode === 0) speed = this.dragState.speedY;
		else if (this.orientationMode === 1) speed = this.dragState.speedX;
		else speed = 0;
		speed *= this.dragRate;
		return speed;
	}
};
var ORIENTATIONMODE = {
	y: 0,
	v: 0,
	vertical: 0,
	x: 1,
	h: 1,
	horizontal: 1
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/scroller.js
var scroller_default = Scroller;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/input/mousewheelscroller/MouseWheelScroller.js
var GetValue$21 = __webpack_exports__Utils.Objects.GetValue;
var MouseWheelScroller = class extends ComponentBase {
	constructor(gameObject, config) {
		super(gameObject, config);
		if (this.parent !== this.scene) this.focusMode = GetValue$21(config, "focus", true);
		else this.focusMode = false;
		if (typeof this.focusMode === "boolean") this.focusMode = this.focusMode ? 1 : 0;
		this.setSpeed(GetValue$21(config, "speed", .1));
		this.setEnable(GetValue$21(config, "enable", true));
		switch (this.focusMode) {
			case 0:
			case 2:
				this.scene.input.on("wheel", this.onSceneScroll, this);
				break;
			default: gameObject.setInteractive(GetValue$21(config, "inputConfig", void 0)).on("wheel", function(pointer, dx, dy, dz, event) {
				this.tryScroll(dy);
			}, this);
		}
	}
	destroy() {
		switch (this.focusMode) {
			case 0:
			case 2: this.scene.input.off("wheel", this.onSceneScroll, this);
		}
	}
	onSceneScroll(pointer, currentlyOver, dx, dy, dz, event) {
		if (this.focusMode === 2) {
			if (!IsPointerInBounds(this.parent, pointer)) return;
		}
		this.tryScroll(dy);
	}
	setEnable(e) {
		if (e === void 0) e = true;
		this.enable = e;
		return this;
	}
	setSpeed(speed) {
		this.speed = speed;
		return this;
	}
	tryScroll(dy) {
		if (!this.enable) return;
		this.scroll(dy);
		return this;
	}
	scroll(dy) {
		dy *= this.speed;
		this.emit("scroll", dy, this.parent, this);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/scrollable/methods/AddSlider.js
var GetValue$20 = __webpack_exports__Utils.Objects.GetValue;
var SnapTo = __webpack_exports__Math.Snap.To;
var AddSlider = function(topPatent, sliderParent, axis, config) {
	axis = axis.toUpperCase();
	var isAxisY = axis === "Y";
	var isScrollXYMode = topPatent.scrollMode === 2;
	var child = topPatent.childrenMap.child;
	var snapStep;
	var snapStepKey = `snapStep${axis}`;
	if (isScrollXYMode) snapStep = GetValue$20(config, snapStepKey, void 0);
	else {
		var snapStep = GetValue$20(config, "snapStep", void 0);
		if (snapStep === void 0) snapStep = GetValue$20(config, snapStepKey, void 0);
	}
	topPatent[snapStepKey] = snapStep;
	var sliderConfig, slider;
	var sliderConfigKey = `slider${axis}`;
	if (isScrollXYMode) sliderConfig = GetValue$20(config, sliderConfigKey, void 0);
	else if (config.hasOwnProperty(sliderConfigKey)) sliderConfig = GetValue$20(config, sliderConfigKey, void 0);
	else sliderConfig = GetValue$20(config, "slider", void 0);
	if (sliderConfig) {
		if (sliderConfig === true) sliderConfig = {};
		sliderConfig.orientation = isAxisY ? 1 : 0;
		slider = CreateScrollbar(topPatent.scene, sliderConfig);
		var column, row, padding;
		var sliderPosition = GetValue$20(sliderConfig, "position", 0);
		if (typeof sliderPosition === "string") sliderPosition = SLIDER_POSITION_MAP[sliderPosition];
		var sliderPadding = GetValue$20(config, `space.slider${axis}`, void 0);
		var childPadding;
		if (sliderPadding === void 0) {
			sliderPadding = GetValue$20(config, "space.slider", void 0);
			if (sliderPadding === void 0) {
				if (isScrollXYMode) sliderPadding = 0;
				else childPadding = GetValue$20(config, "space.child", 0);
			}
		}
		var isNumberSliderPadding;
		var isNumberChildPadding;
		if (childPadding === void 0) {
			isNumberSliderPadding = typeof sliderPadding === "number";
			isNumberChildPadding = false;
		} else {
			isNumberSliderPadding = typeof childPadding === "number";
			isNumberChildPadding = isNumberSliderPadding;
		}
		if (isAxisY) {
			if (sliderPosition === 0) {
				column = 2;
				row = 1;
				if (childPadding === void 0) padding = isNumberSliderPadding ? { left: sliderPadding } : sliderPadding;
				else if (isNumberChildPadding) padding = { left: childPadding };
				else padding = { left: GetValue$20(childPadding, "right", 0) };
			} else {
				column = 0;
				row = 1;
				if (childPadding === void 0) padding = isNumberSliderPadding ? { right: sliderPadding } : sliderPadding;
				else if (isNumberChildPadding) padding = { right: childPadding };
				else padding = { right: GetValue$20(childPadding, "left", 0) };
			}
		} else if (sliderPosition === 0) {
			column = 1;
			row = 2;
			if (childPadding === void 0) padding = isNumberSliderPadding ? { top: sliderPadding } : sliderPadding;
			else if (isNumberChildPadding) padding = { top: childPadding };
			else padding = { top: GetValue$20(childPadding, "bottom", 0) };
		} else {
			column = 1;
			row = 0;
			if (childPadding === void 0) padding = isNumberSliderPadding ? { bottom: sliderPadding } : sliderPadding;
			else if (isNumberChildPadding) padding = { bottom: childPadding };
			else padding = { bottom: GetValue$20(childPadding, "top", 0) };
		}
		sliderParent.add(slider, {
			column,
			row,
			align: "center",
			padding,
			expand: true
		});
		topPatent[`hideUnscrollableSlider${axis}`] = GetValue$20(sliderConfig, "hideUnscrollableSlider", false);
		topPatent[`disableUnscrollableDrag${axis}`] = GetValue$20(sliderConfig, "disableUnscrollableDrag", false);
		topPatent[`adaptThumb${axis}SizeMode`] = GetValue$20(sliderConfig, "adaptThumbSize", false);
		topPatent[`minThumb${axis}Size`] = GetValue$20(sliderConfig, "minThumbSize", void 0);
	} else {
		topPatent[`hideUnscrollableSlider${axis}`] = false;
		topPatent[`disableUnscrollableDrag${axis}`] = false;
		topPatent[`adaptThumb${axis}SizeMode`] = false;
		topPatent[`minThumb${axis}Size`] = void 0;
	}
	var scrollDetectionMode = GetValue$20(config, "scrollDetectionMode");
	if (typeof scrollDetectionMode === "string") scrollDetectionMode = SCROLLDECTIONMODE_MAP[scrollDetectionMode];
	var scrollerConfig, scroller;
	var scrollerConfigKey = `scroller${axis}`;
	if (isScrollXYMode) scrollerConfig = GetValue$20(config, scrollerConfigKey, true);
	else if (config.hasOwnProperty(scrollerConfigKey)) scrollerConfig = GetValue$20(config, scrollerConfigKey, true);
	else scrollerConfig = GetValue$20(config, "scroller", true);
	if (scrollerConfig && child) {
		if (scrollerConfig === true) scrollerConfig = {};
		scrollerConfig.orientation = isAxisY ? 0 : 1;
		if (scrollDetectionMode !== void 0) scrollerConfig.rectBoundsInteractive = scrollDetectionMode === 1;
		scrollerConfig.snapStep = snapStep;
		scroller = new scroller_default(child, scrollerConfig);
		if (child.isRexContainerLite) {
			if (!child.layerRendererEnable) child.sendChildToBack(child);
		}
	}
	var mouseWheelScrollerConfig = GetValue$20(config, isScrollXYMode ? `mouseWheelScroller${axis}` : "mouseWheelScroller", false), mouseWheelScroller;
	if (mouseWheelScrollerConfig && child) {
		if (scrollDetectionMode !== void 0) mouseWheelScrollerConfig.focus = scrollDetectionMode === 1 ? 2 : 0;
		mouseWheelScroller = new MouseWheelScroller(child, mouseWheelScrollerConfig);
	}
	topPatent.addChildrenMap(`slider${axis}`, slider);
	topPatent.addChildrenMap(`scroller${axis}`, scroller);
	topPatent.addChildrenMap(`mouseWheelScroller${axis}`, mouseWheelScroller);
	if (!isScrollXYMode || isAxisY) {
		topPatent["hideUnscrollableSlider"] = topPatent[`hideUnscrollableSlider${axis}`];
		topPatent["disableUnscrollableDrag"] = topPatent[`disableUnscrollableDrag${axis}`];
		topPatent["adaptThumbSizeMode"] = topPatent[`adaptThumb${axis}SizeMode`];
		topPatent["minThumbSize"] = topPatent[`minThumb${axis}Size`];
		topPatent.addChildrenMap("slider", slider);
		topPatent.addChildrenMap("scroller", scroller);
		topPatent.addChildrenMap("mouseWheelScroller", mouseWheelScroller);
	}
	if (slider) {
		var keyST, eventName;
		if (isScrollXYMode) {
			keyST = isAxisY ? "t" : "s";
			eventName = `scroll${axis}`;
		} else {
			keyST = "t";
			eventName = "scroll";
		}
		slider.on("valuechange", function(newValue) {
			topPatent[keyST] = newValue;
			topPatent.emit(eventName, topPatent);
		}).on("inputend", function() {
			var snapStep = topPatent[`snapStep${axis}`];
			if (snapStep) {
				var min = topPatent[isAxisY ? `topChildOY` : `leftChildOX`];
				var max = topPatent[isAxisY ? `bottomChildOY` : `rightChildOX`];
				var valueEnd = topPatent[`childO${axis}`];
				var valueTo = SnapTo(valueEnd, snapStep, min);
				var easeDuration = 500 * (Math.abs(valueTo - valueEnd) / snapStep);
				slider.setEaseValueDuration(easeDuration).easeValueTo(valueTo, min, max);
			}
		});
	}
	if (scroller) {
		var keyChildOXY, eventName;
		if (isScrollXYMode) {
			keyChildOXY = `childO${axis}`;
			eventName = `scroll${axis}`;
		} else {
			keyChildOXY = "childOY";
			eventName = "scroll";
		}
		scroller.on("valuechange", function(newValue) {
			topPatent[keyChildOXY] = newValue;
			topPatent.emit(eventName, topPatent);
		});
	}
	if (mouseWheelScroller) {
		var methodAddChildOXY;
		if (isScrollXYMode) methodAddChildOXY = `addChildO${axis}`;
		else methodAddChildOXY = "addChildOY";
		mouseWheelScroller.on("scroll", function(incValue) {
			var snapStep = topPatent[snapStepKey];
			if (snapStep) incValue = snapStep;
			topPatent[methodAddChildOXY](-incValue, true);
		});
	}
};
var SLIDER_POSITION_MAP = {
	right: 0,
	left: 1,
	bottom: 0,
	top: 1
};
var SCROLLDECTIONMODE_MAP = {
	gameObject: 0,
	rectBounds: 1
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/scrollable/methods/CreateScrollableSizer.js
var GetValue$19 = __webpack_exports__Utils.Objects.GetValue;
var CreateScrollableSizer = function(parent, config) {
	var scene = parent.scene;
	var columnProportions = [
		0,
		1,
		0
	], rowProportions = [
		0,
		1,
		0
	];
	var parentMinWidth = GetValue$19(config, "width");
	var parentMinHeight = GetValue$19(config, "height");
	if (!parentMinWidth) {
		if (!GetValue$19(config, "child.expandWidth", true)) columnProportions[1] = 0;
	}
	if (!parentMinHeight) {
		if (!GetValue$19(config, "child.expandHeight", true)) rowProportions[1] = 0;
	}
	var scrollableSizer = new GridSizer(scene, {
		column: 3,
		row: 3,
		columnProportions,
		rowProportions
	});
	AddChild$1(parent, scrollableSizer, config);
	switch (parent.scrollMode) {
		case 0:
			AddSlider(parent, scrollableSizer, "y", config);
			break;
		case 1:
			AddSlider(parent, scrollableSizer, "x", config);
			break;
		default:
			AddSlider(parent, scrollableSizer, "y", config);
			AddSlider(parent, scrollableSizer, "x", config);
	}
	return scrollableSizer;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/utils/scrollable/Scrollable.js
var GetValue$18 = __webpack_exports__Utils.Objects.GetValue;
var Scrollable = class extends Sizer {
	constructor(scene, config) {
		if (config === void 0) config = {};
		var scrollMode = GetScrollMode(config);
		config.orientation = !(scrollMode === 1) ? 1 : 0;
		super(scene, config);
		this.type = GetValue$18(config, "type", "rexScrollable");
		this.scrollMode = scrollMode;
		var background = GetValue$18(config, "background", void 0);
		if (background) {
			this.addBackground(background);
			this.addChildrenMap("background", background);
		}
		var scrollableSizer = CreateScrollableSizer(this, config);
		this.add(scrollableSizer, {
			proportion: 1,
			align: "center",
			padding: 0,
			expand: true
		});
		this.addChildrenMap("scrollableSizer", scrollableSizer);
		var header = GetValue$18(config, "header", void 0);
		if (header) {
			var headerSpace = GetValue$18(config, "space.header", 0);
			var headerAlign = GetValue$18(config, "align.header", "center");
			var headerExpand = GetValue$18(config, "expand.header", true);
			this.addHeader(header, headerSpace, headerAlign, headerExpand);
		}
		var footer = GetValue$18(config, "footer", void 0);
		if (footer) {
			var footerSpace = GetValue$18(config, "space.footer", 0);
			var footerAlign = GetValue$18(config, "align.footer", "center");
			var footerExpand = GetValue$18(config, "expand.footer", true);
			this.addFooter(footer, footerSpace, footerAlign, footerExpand);
		}
		this.runLayoutFlag = false;
	}
	postLayout(parent, newWidth, newHeight) {
		var s = 0, t = 0;
		if (!this.runLayoutFlag) this.runLayoutFlag = true;
		else {
			t = this.t;
			if (this.scrollMode === 2) s = this.s;
		}
		this.resizeController();
		this.setT(t);
		if (this.scrollMode === 2) this.setS(s);
		super.postLayout(parent, newWidth, newHeight);
		return this;
	}
	set t(value) {
		var childMargin = this.childMargin;
		if (childMargin.top !== 0 || childMargin.bottom !== 0) {
			var child = this.childrenMap.child;
			var innerHeight = child.topChildOY - child.bottomChildOY;
			var innerChildOY = (innerHeight + childMargin.top + childMargin.bottom) * value - childMargin.top;
			value = innerHeight !== 0 ? innerChildOY / innerHeight : 0;
		}
		this.childrenMap.child.t = value;
		this.updateController();
	}
	get t() {
		var t = this.childrenMap.child.t;
		var childMargin = this.childMargin;
		if (childMargin.top !== 0 || childMargin.bottom !== 0) {
			var child = this.childrenMap.child;
			var innerHeight = child.topChildOY - child.bottomChildOY;
			var outerHeight = innerHeight + childMargin.top + childMargin.bottom;
			var outerChildOY = innerHeight * t + childMargin.top;
			t = outerHeight !== 0 ? outerChildOY / outerHeight : 0;
		}
		return t;
	}
	set s(value) {
		var childMargin = this.childMargin;
		if (childMargin.left !== 0 || childMargin.right !== 0) {
			var child = this.childrenMap.child;
			var innerWidth = child.leftChildOX - child.rightChildOX;
			var innerChildOX = (innerWidth + childMargin.left + childMargin.right) * value - childMargin.left;
			value = innerWidth !== 0 ? innerChildOX / innerWidth : 0;
		}
		this.childrenMap.child.s = value;
		this.updateController();
	}
	get s() {
		var s = this.childrenMap.child.s;
		var childMargin = this.childMargin;
		if (childMargin.left !== 0 || childMargin.right !== 0) {
			var child = this.childrenMap.child;
			var innerWidth = child.leftChildOX - child.rightChildOX;
			var outerWidth = innerWidth + childMargin.left + childMargin.right;
			var outerChildOX = innerWidth * s + childMargin.left;
			s = outerWidth !== 0 ? outerChildOX / outerWidth : 0;
		}
		return s;
	}
	set childOY(value) {
		this.childrenMap.child.childOY = value;
		this.updateController();
	}
	get childOY() {
		return this.childrenMap.child.childOY;
	}
	set childOX(value) {
		this.childrenMap.child.childOX = value;
		this.updateController();
	}
	get childOX() {
		return this.childrenMap.child.childOX;
	}
	get topChildOY() {
		return this.childrenMap.child.topChildOY + this.childMargin.top;
	}
	get bottomChildOY() {
		return this.childrenMap.child.bottomChildOY - this.childMargin.bottom;
	}
	get leftChildOX() {
		return this.childrenMap.child.leftChildOX + this.childMargin.left;
	}
	get rightChildOX() {
		return this.childrenMap.child.rightChildOX - this.childMargin.right;
	}
	get childVisibleHeight() {
		return this.childrenMap.child.childVisibleHeight;
	}
	get childHeight() {
		return this.childrenMap.child.childHeight;
	}
	get childVisibleWidth() {
		return this.childrenMap.child.childVisibleWidth;
	}
	get childWidth() {
		return this.childrenMap.child.childWidth;
	}
	get isOverflow() {
		var child = this.childrenMap.child;
		return child.topChildOY !== child.bottomChildOY;
	}
	get isOverflowY() {
		return this.isOverflow;
	}
	get isOverflowX() {
		var child = this.childrenMap.child;
		return child.leftChildOX !== child.rightChildOX;
	}
	get sliderEnable() {
		var slider = this.childrenMap.slider;
		if (!slider) return false;
		return slider.enable;
	}
	set sliderEnable(value) {
		var slider = this.childrenMap.slider;
		if (!slider) return;
		slider.setEnable(value);
	}
	setSliderEnable(enabled) {
		if (enabled === void 0) enabled = true;
		this.sliderEnable = enabled;
		return this;
	}
	get sliderYEnable() {
		return this.sliderEnable;
	}
	set sliderYEnable(value) {
		this.sliderEnable = value;
	}
	setSliderYEnable(enabled) {
		this.setSliderEnable(enabled);
		return this;
	}
	get sliderXEnable() {
		var slider = this.childrenMap.sliderX;
		if (!slider) return false;
		return slider.enable;
	}
	set sliderXEnable(value) {
		var slider = this.childrenMap.sliderX;
		if (!slider) return;
		slider.setEnable(value);
	}
	setSliderXEnable(enabled) {
		if (enabled === void 0) enabled = true;
		this.sliderXEnable = enabled;
		return this;
	}
	get scrollerEnable() {
		var scroller = this.childrenMap.scroller;
		if (!scroller) return false;
		return scroller.enable;
	}
	set scrollerEnable(value) {
		var scroller = this.childrenMap.scroller;
		if (!scroller) return;
		scroller.setEnable(value);
	}
	setScrollerEnable(enabled) {
		if (enabled === void 0) enabled = true;
		this.scrollerEnable = enabled;
		return this;
	}
	get scrollerYEnable() {
		return this.scrollerEnable;
	}
	set scrollerYEnable(value) {
		this.scrollerEnable = value;
	}
	setScrollerYEnable(enabled) {
		this.setScrollerEnable(enabled);
		return this;
	}
	get scrollerXEnable() {
		var scroller = this.childrenMap.scrollerX;
		if (!scroller) return false;
		return scroller.enable;
	}
	set scrollerXEnable(value) {
		var scroller = this.childrenMap.scrollerX;
		if (!scroller) return;
		scroller.setEnable(value);
	}
	setScrollerXEnable(enabled) {
		if (enabled === void 0) enabled = true;
		this.scrollerXEnable = enabled;
		return this;
	}
	get scrollerXEnable() {
		var scroller = this.childrenMap.scrollerX;
		if (!scroller) return false;
		return scroller.enable;
	}
	set scrollerXEnable(value) {
		var scroller = this.childrenMap.scrollerX;
		if (!scroller) return;
		scroller.setEnable(value);
	}
	setScrollerXEnable(enabled) {
		if (enabled === void 0) enabled = true;
		this.scrollerXEnable = enabled;
		return this;
	}
	get mouseWheelScrollerEnable() {
		var mouseWheelScroller = this.childrenMap.mouseWheelScroller;
		if (!mouseWheelScroller) return false;
		return mouseWheelScroller.enable;
	}
	set mouseWheelScrollerEnable(value) {
		var mouseWheelScroller = this.childrenMap.mouseWheelScroller;
		if (!mouseWheelScroller) return;
		mouseWheelScroller.setEnable(value);
	}
	setMouseWheelScrollerEnable(enabled) {
		if (enabled === void 0) enabled = true;
		this.mouseWheelScrollerEnable = enabled;
		return this;
	}
	get mouseWheelScrollerYEnable() {
		return this.mouseWheelScrollerEnable;
	}
	set mouseWheelScrollerYEnable(value) {
		this.mouseWheelScrollerEnable = value;
	}
	setMouseWheelScrollerYEnable(enabled) {
		this.setMouseWheelScrollerEnable(enabled);
		return this;
	}
	get mouseWheelScrollerXEnable() {
		var mouseWheelScroller = this.childrenMap.mouseWheelScrollerX;
		if (!mouseWheelScroller) return false;
		return mouseWheelScroller.enable;
	}
	set mouseWheelScrollerXEnable(value) {
		var mouseWheelScroller = this.childrenMap.mouseWheelScrollerX;
		if (!mouseWheelScroller) return;
		mouseWheelScroller.setEnable(value);
	}
	setMouseWheelScrollerXEnable(enabled) {
		if (enabled === void 0) enabled = true;
		this.mouseWheelScrollerXEnable = enabled;
		return this;
	}
	setDropZoneEnable(enable) {
		if (enable === void 0) enable = true;
		var child = this.childrenMap.child;
		child.setInteractive();
		child.input.dropZone = enable;
		return this;
	}
};
Object.assign(Scrollable.prototype, Methods$7);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/text/IsTextGameObject.js
var TextClass = __webpack_exports__GameObjects.Text;
var IsTextGameObject = function(gameObject) {
	return gameObject instanceof TextClass;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/bitmaptext/IsBitmapTextGameObject.js
var BitmapTextClass = __webpack_exports__GameObjects.BitmapText;
var IsBitmapTextGameObject = function(gameObject) {
	return gameObject instanceof BitmapTextClass;
};
var GetTextObjectType = function(textObject) {
	var textObjectType;
	if (IsBitmapTextGameObject(textObject)) textObjectType = 2;
	else if (IsTextGameObject(textObject)) textObjectType = 0;
	else textObjectType = 1;
	return textObjectType;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/text/TextToLines.js
var TextToLines = function(textObject, text, lines) {
	switch (GetTextObjectType(textObject)) {
		case 0:
			lines = textObject.getWrappedText(text);
			break;
		case 1:
			lines = textObject.getPenManager(text, lines);
			break;
		case 2: if (textObject.maxWidth > 0) lines = textObject.setText(text).getTextBounds().wrappedText.split("\n");
		else lines = text.split("\n");
	}
	return lines;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/text/SetNoWrapText.js
var SetNoWrapText = function(textObject, text) {
	switch (GetTextObjectType(textObject)) {
		case 0:
			var style = textObject.style;
			var wordWrapWidth = style.wordWrapWidth;
			var wordWrapCallback = style.wordWrapCallback;
			style.wordWrapWidth = 0;
			style.wordWrapCallback = void 0;
			textObject.setText(text);
			style.wordWrapWidth = wordWrapWidth;
			style.wordWrapCallback = wordWrapCallback;
			break;
		case 1:
			var style = textObject.style;
			var wrapMode = style.wrapMode;
			style.wrapMode = 0;
			textObject.setText(text);
			style.wrapMode = wrapMode;
			break;
		case 2:
			var maxWidth = textObject._maxWidth;
			textObject._maxWidth = 0;
			textObject.setText(text);
			textObject._maxWidth = maxWidth;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/mask/defaultmaskgameobject/methods/SetPosition.js
var SetPosition = function(x, y) {
	var parent = this.parent;
	if (x === void 0) x = parent.x;
	if (y === void 0) y = parent.y;
	this._maskX = x;
	this._maskY = y;
	if (this._updateMaskPosition) this._updateMaskPosition();
	else {
		this.x = x;
		this.y = y;
	}
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/mask/defaultmaskgameobject/methods/Resize.js
var Resize$1 = function(width, height, padding) {
	var parent = this.parent;
	if (width === void 0) width = parent.width;
	if (height === void 0) height = parent.height;
	if (padding === void 0) padding = this.padding;
	else if (typeof padding === "number") padding = GetBoundsConfig(padding);
	var isSizeChanged = this._maskWidth !== width || this._maskHeight !== height;
	var isPaddingChanged = this.padding !== padding && !IsKeyValueEqual(this.padding, padding);
	if (!isSizeChanged && !isPaddingChanged) return this;
	this._maskWidth = width;
	this._maskHeight = height;
	if (isPaddingChanged) Clone(padding, this.padding);
	this._maskOriginX = parent.originX;
	this._maskOriginY = parent.originY;
	this._updateMaskGeometry();
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/mask/defaultmaskgameobject/methods/SetOrigin.js
var SetOrigin = function(originX, originY) {
	if (originY === void 0) originY = originX;
	var parent = this.parent;
	if (originX === void 0) originX = parent.originX;
	if (originY === void 0) originY = parent.originY;
	if (this._maskOriginX === originX && this._maskOriginY === originY) return this;
	this._maskOriginX = originX;
	this._maskOriginY = originY;
	this._updateMaskGeometry();
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/mask/defaultmaskgameobject/methods/Contains.js
var Contains$1 = function(x, y) {
	var localPoint = this.getLocalPoint(x, y, this._maskLocalPoint);
	this._maskLocalPoint = localPoint;
	return this.geom.contains(localPoint.x, localPoint.y);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/mask/defaultmaskgameobject/methods/Methods.js
var Methods$3 = {
	setPosition: SetPosition,
	resize: Resize$1,
	setOrigin: SetOrigin,
	contains: Contains$1
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/mask/GetMaskFilterViewTransformByScaleFactor.js
var TransformMatrix$2 = __webpack_exports__GameObjects.Components.TransformMatrix;
var GetMaskFilterViewTransformByScaleFactor = function(maskGameObject, scaleFactor, maskType, viewTransform) {
	if (scaleFactor === 1) return maskType;
	if (viewTransform === void 0) viewTransform = new TransformMatrix$2();
	var scale = 1 / scaleFactor;
	viewTransform.applyITRS(0, 0, 0, scale, scale);
	if (maskType === "world" && maskGameObject.parentContainer) viewTransform.multiply(maskGameObject.parentContainer.getWorldTransformMatrix(ParentTransform), viewTransform);
	return viewTransform;
};
var ParentTransform = new TransformMatrix$2();
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/system/GetRenderer.js
var GetRenderer = function(scene) {
	scene = GetSceneObject(scene);
	if (!scene) return null;
	return scene.sys.renderer;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/system/IsWebGLRenderMode.js
var IsWebGLRenderMode = function(scene) {
	var renderer = GetRenderer(scene);
	if (!renderer) return false;
	return !!renderer.gl;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/mask/defaultmaskgameobject/RectangleMask.js
var Base$2 = __webpack_exports__GameObjects.Rectangle;
var TransformMatrix$1 = __webpack_exports__GameObjects.Components.TransformMatrix;
var MaxMaskSize = 256;
var GetAutoMaskScaleFactor = function(width, height) {
	var maxSize = Math.max(width, height);
	var scaleFactor = 1;
	while (maxSize / scaleFactor > MaxMaskSize) scaleFactor *= 2;
	return scaleFactor;
};
var RectangleMask = class extends Base$2 {
	constructor(parent, padding) {
		super(parent.scene, 0, 0, 1, 1, 16777215, 1);
		this.parent = parent;
		this.padding = GetBoundsConfig(padding);
		this.useMaskScaleFactor = IsWebGLRenderMode(parent.scene);
		this.maskScaleFactor = 1;
		this._maskFilterViewTransform = new TransformMatrix$1();
		this._maskFilterController = void 0;
		this._maskFilterType = void 0;
		this.setPosition().resize().setVisible(false);
		if (parent.parentContainer) parent.parentContainer.add(this);
		else parent.scene.add.existing(this);
	}
	_updateMaskGeometry() {
		this._updateMaskScaleFactor();
		this._updateMaskPosition();
		var width = this._maskWidth;
		var height = this._maskHeight;
		var padding = this.padding;
		var originX = this._maskOriginX;
		var originY = this._maskOriginY;
		var displayOriginX = width * originX + padding.left;
		var displayOriginY = height * originY + padding.top;
		this.setSize(width + padding.left + padding.right, height + padding.top + padding.bottom);
		this.originX = originX;
		this.originY = originY;
		this._displayOriginX = displayOriginX;
		this._displayOriginY = displayOriginY;
		return this;
	}
	_updateMaskPosition() {
		this.x = this._maskX;
		this.y = this._maskY;
		this.setScale(1);
		return this;
	}
	_updateMaskScaleFactor() {
		var padding = this.padding;
		if (this._maskWidth === void 0 || this._maskHeight === void 0) {
			this.maskScaleFactor = 1;
			return this;
		}
		var width = this._maskWidth + padding.left + padding.right;
		var height = this._maskHeight + padding.top + padding.bottom;
		this.maskScaleFactor = this.useMaskScaleFactor ? GetAutoMaskScaleFactor(width, height) : 1;
		this._syncMaskFilterController(this._maskFilterController, this._maskFilterType);
		return this;
	}
	getMaskFilterScaleFactor() {
		return 1 / this.maskScaleFactor;
	}
	_syncMaskFilter(maskObject, maskType) {
		if (!maskObject || !maskObject.updateDynamicTexture) return this;
		maskObject._rexDefaultMaskGameObjectType = maskType;
		this._maskFilterController = maskObject;
		this._maskFilterType = maskType;
		this._installMaskFilterSync(maskObject);
		this._syncMaskFilterController(maskObject, maskType);
		return this;
	}
	_syncMaskFilterController(maskObject, maskType) {
		if (!maskObject || maskObject.maskGameObject !== this) {
			if (this._maskFilterController === maskObject) {
				this._maskFilterController = void 0;
				this._maskFilterType = void 0;
			}
			return this;
		}
		var scaleFactor = this.getMaskFilterScaleFactor();
		if (maskObject.scaleFactor !== scaleFactor) maskObject.scaleFactor = scaleFactor;
		var normalizeMaskType = maskType === "local" || maskType === "world" ? maskType : "world";
		maskObject.viewTransform = GetMaskFilterViewTransformByScaleFactor(this, this.maskScaleFactor, normalizeMaskType, this._maskFilterViewTransform);
		maskObject.needsUpdate = true;
		return this;
	}
	_installMaskFilterSync(maskObject) {
		if (maskObject._rexDefaultMaskGameObjectUpdateDynamicTexture) return this;
		var updateDynamicTexture = maskObject.updateDynamicTexture;
		maskObject.updateDynamicTexture = function(width, height) {
			var maskGameObject = this.maskGameObject;
			if (maskGameObject && maskGameObject._syncMaskFilterController) maskGameObject._syncMaskFilterController(this, this._rexDefaultMaskGameObjectType);
			updateDynamicTexture.call(this, width, height);
		};
		maskObject._rexDefaultMaskGameObjectUpdateDynamicTexture = updateDynamicTexture;
		return this;
	}
	destroy(fromScene) {
		this.parent = void 0;
		this._maskFilterController = void 0;
		this._maskFilterType = void 0;
		this._maskFilterViewTransform.destroy();
		super.destroy(fromScene);
		return this;
	}
};
Object.assign(RectangleMask.prototype, Methods$3);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/mask/defaultmaskgameobject/CircleMask.js
var Base$1 = __webpack_exports__GameObjects.Arc;
var CircleMask = class extends Base$1 {
	constructor(parent, padding) {
		super(parent.scene, 0, 0, 1, 0, 360, false, 16777215, 1);
		this.parent = parent;
		this.padding = GetBoundsConfig(padding);
		this.setPosition().resize().setVisible(false);
		if (parent.parentContainer) parent.parentContainer.add(this);
		else parent.scene.add.existing(this);
	}
	_updateMaskGeometry() {
		var width = this._maskWidth;
		var height = this._maskHeight;
		var padding = this.padding;
		var originX = this._maskOriginX;
		var originY = this._maskOriginY;
		var radius = Math.min(width, height) / 2 + padding.left;
		var diameter = radius * 2;
		var displayOriginX = radius + width * (originX - .5);
		var displayOriginY = radius + height * (originY - .5);
		this.setRadius(radius);
		this.geom.setTo(radius, radius, radius);
		this.originX = diameter === 0 ? .5 : displayOriginX / diameter;
		this.originY = diameter === 0 ? .5 : displayOriginY / diameter;
		this._displayOriginX = displayOriginX;
		this._displayOriginY = displayOriginY;
		return this;
	}
	destroy(fromScene) {
		this.parent = void 0;
		super.destroy(fromScene);
		return this;
	}
};
Object.assign(CircleMask.prototype, Methods$3);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/mask/defaultmaskgameobject/CreateDefaultMaskGameObject.js
var CreateDefaultMaskGameObject = function(parent, shapeType, padding) {
	if (shapeType === void 0) shapeType = 0;
	var MaskGameObjectClass;
	switch (shapeType) {
		case 0:
		case "rectangle":
			MaskGameObjectClass = RectangleMask;
			break;
		case 1:
		case "circle":
			MaskGameObjectClass = CircleMask;
			break;
		default: MaskGameObjectClass = RectangleMask;
	}
	return new MaskGameObjectClass(parent, padding);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/mask/MaskMethods.js
var MaskController = __webpack_exports__Filters.Mask;
var SetMask = function(gameObject, maskGameObject, invert, maskType) {
	if (IsWebGLRenderMode(gameObject)) {
		if (maskType === void 0) maskType = "shared";
		maskGameObject._maskType = maskType;
		switch (maskType) {
			case "local":
			case "world":
				WebGLSetPrivateMask(gameObject, maskGameObject, invert, maskType);
				break;
			default: WebGLSetSharedMask(gameObject, maskGameObject, invert);
		}
	} else CanvasSetMask(gameObject, maskGameObject);
};
var SyncMaskFilter = function(maskGameObject, maskObject, maskType) {
	if (maskGameObject._syncMaskFilter) maskGameObject._syncMaskFilter(maskObject, maskType);
};
var WarnInvalidMaskFilterUsage = function(message) {
	if (typeof console !== "undefined" && console.warn) console.warn(message);
};
var AssignMaskObject = function(maskGameObject, maskObject, maskObjectType, maskTarget, maskType) {
	maskGameObject._maskObject = maskObject;
	maskGameObject._maskObjectType = maskObjectType;
	maskGameObject._maskTarget = maskTarget;
	if (maskObject) maskObject._maskType = maskType;
};
var ClearAssignedMaskObject = function(maskGameObject, maskObject) {
	if (maskGameObject._maskObject !== maskObject) return;
	maskGameObject._maskObject = void 0;
	maskGameObject._maskObjectType = void 0;
	maskGameObject._maskTarget = void 0;
};
var WebGLSetSharedMask = function(gameObject, maskGameObject, invert) {
	var maskObject = maskGameObject._maskObject;
	if (!maskObject) {
		maskObject = new MaskController(maskGameObject.scene.cameras.main, maskGameObject, invert);
		maskObject.ignoreDestroy = true;
		AssignMaskObject(maskGameObject, maskObject, "shared", void 0, maskGameObject._maskType);
		SyncMaskFilter(maskGameObject, maskObject, maskGameObject._maskType);
		maskGameObject.once("destroy", function() {
			maskObject.destroy();
			ClearAssignedMaskObject(maskGameObject, maskObject);
		});
	} else {
		if (maskGameObject._maskObjectType !== "shared") {
			WarnInvalidMaskFilterUsage("MaskMethods: this mask game object is already used by a private mask filter.");
			return;
		}
		if (invert !== void 0 && maskObject.invert !== void 0) maskObject.invert = invert;
		AssignMaskObject(maskGameObject, maskObject, "shared", void 0, maskGameObject._maskType);
		SyncMaskFilter(maskGameObject, maskObject, maskGameObject._maskType);
	}
	if (gameObject.mask === maskObject) return;
	if (!gameObject.filters) {
		if (!gameObject.enableFilters) return;
		gameObject.enableFilters();
	}
	var list = gameObject.filters.external.list;
	if (gameObject.mask) {
		var index = list.indexOf(gameObject.mask);
		list[index] = maskObject;
	} else list.push(maskObject);
	gameObject.mask = maskObject;
};
var WebGLSetPrivateMask = function(gameObject, maskGameObject, invert, maskType) {
	if (!gameObject.filters) {
		if (!gameObject.enableFilters) return;
		gameObject.enableFilters();
	}
	if (gameObject.mask) ClearMask(gameObject);
	var filtersList = maskType === "local" ? gameObject.filters.internal : gameObject.filters.external;
	if (maskGameObject._maskObject) {
		if (maskGameObject._maskObjectType === "shared") {
			WarnInvalidMaskFilterUsage("MaskMethods: this mask game object is already used by a shared mask filter.");
			return;
		}
		if (maskGameObject._maskTarget !== gameObject) {
			WarnInvalidMaskFilterUsage("MaskMethods: a private mask filter can only be used by one target game object.");
			return;
		}
	}
	var maskObject = filtersList.addMask(maskGameObject, invert, void 0, maskType);
	AssignMaskObject(maskGameObject, maskObject, maskType, gameObject, maskType);
	SyncMaskFilter(maskGameObject, maskObject, maskType);
	gameObject.mask = maskObject;
};
var CanvasSetMask = function(gameObject, maskGameObject) {
	var maskObject = maskGameObject._maskObject;
	if (!maskObject) {
		maskObject = maskGameObject.createGeometryMask();
		AssignMaskObject(maskGameObject, maskObject, "canvas", void 0, void 0);
		maskGameObject.once("destroy", function() {
			maskObject.destroy();
			ClearAssignedMaskObject(maskGameObject, maskObject);
		});
	}
	gameObject.mask = maskObject;
};
var ClearMask = function(gameObject) {
	if (!gameObject.mask) return;
	if (IsWebGLRenderMode(gameObject)) {
		var maskType = gameObject.mask._maskType || gameObject.mask.maskGameObject._maskType;
		switch (maskType) {
			case "local":
			case "world":
				WebGLClearPrivateMask(gameObject, maskType);
				break;
			default: WebglClearSharedMask(gameObject);
		}
	} else CanvasClearMask(gameObject);
};
var WebglClearSharedMask = function(gameObject) {
	if (!gameObject.mask) return;
	gameObject.filters.external.remove(gameObject.mask, false);
	gameObject.mask = null;
};
var WebGLClearPrivateMask = function(gameObject, maskType) {
	if (!gameObject.mask) return;
	var maskObject = gameObject.mask;
	var maskGameObject = maskObject.maskGameObject;
	var filtersList = maskType === "local" ? gameObject.filters.internal : gameObject.filters.external;
	ClearAssignedMaskObject(maskGameObject, maskObject);
	filtersList.remove(maskObject, true);
	gameObject.mask = null;
};
var CanvasClearMask = function(gameObject) {
	gameObject.mask = null;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/container/containerlite/mask/AddChildMask.js
var AddChildMask = function(maskTarget, sizeTarget, shape, padding) {
	var maskGameObject = CreateDefaultMaskGameObject(sizeTarget, shape, padding);
	if (maskTarget && !maskTarget.isRexSizer) SetMask(maskTarget, maskGameObject);
	this.pin(maskGameObject);
	return maskGameObject;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/textarea/textblock/BaseTextBlock.js
var IsPlainObject$3 = __webpack_exports__Utils.Objects.IsPlainObject;
var GetValue$17 = __webpack_exports__Utils.Objects.GetValue;
var ALIGN_LEFTTOP = __webpack_exports__Display.Align.TOP_LEFT;
var BaseTextBlock = class extends Base$3 {
	constructor(scene, x, y, minWidth, minHeight, config) {
		if (IsPlainObject$3(x)) {
			config = x;
			x = GetValue$17(config, "x", 0);
			y = GetValue$17(config, "y", 0);
			minWidth = GetValue$17(config, "width", void 0);
			minHeight = GetValue$17(config, "height", void 0);
		} else if (IsPlainObject$3(minWidth)) {
			config = minWidth;
			minWidth = GetValue$17(config, "width", void 0);
			minHeight = GetValue$17(config, "height", void 0);
		}
		super(scene, x, y, minWidth, minHeight, config);
		this.type = "rexBaseTextBlock";
		this.textObject = void 0;
		this.textObjectType = void 0;
		this.textMask = void 0;
		this.textObjectWidth = void 0;
		this._textObjectRealHeight = 0;
		this.linesCount = 0;
		this.text = GetValue$17(config, "content", "");
		this._textOY = 0;
		this.execeedTopState = false;
		this.execeedBottomState = false;
		this.setClampMode(GetValue$17(config, "clampTextOY", true));
		this.alwaysScrollable = GetValue$17(config, "alwaysScrollable", false);
		var background = GetValue$17(config, "background", void 0);
		var textObject = GetValue$17(config, "text", void 0);
		if (textObject === void 0) textObject = CreateDefaultTextObject(scene);
		this.textCropEnable = GetValue$17(config, "textCrop", !!textObject.setCrop);
		var textMaskEnable = GetValue$17(config, "textMask", !this.textCropEnable);
		if (background) this.addBackground(background);
		this.add(textObject);
		this.sizerChildren = [textObject];
		var sizerConfig = this.getSizerConfig(textObject);
		sizerConfig.align = ALIGN_LEFTTOP;
		sizerConfig.padding = GetBoundsConfig_default(0);
		sizerConfig.expand = true;
		this.textObject = textObject;
		this.textObjectType = GetTextObjectType(textObject);
		sizerConfig.preOffsetY = 0;
		sizerConfig.offsetY = 0;
		if (textMaskEnable) this.textMask = AddChildMask.call(this, this.textObject, this);
		this.addChildrenMap("background", background);
		this.addChildrenMap("text", textObject);
	}
	destroy(fromScene) {
		if (!this.scene || this.ignoreDestroy) return;
		this.textObject = void 0;
		this.textMask = void 0;
		super.destroy(fromScene);
	}
	setClampMode(mode) {
		if (mode === void 0) mode = true;
		this.clampTextOY = mode;
		return this;
	}
	clearTextMetricsCache() {}
	preLayout() {
		this.clearTextMetricsCache();
		PreLayout$2.call(this);
		return this;
	}
	layoutChildren() {
		var child, childConfig, padding;
		var startX = this.left, startY = this.top;
		var x, y, width, height;
		child = this.textObject;
		if (!child.rexSizer.hidden) {
			childConfig = child.rexSizer;
			padding = childConfig.padding;
			x = startX + padding.left * this.scaleX;
			y = startY + padding.top * this.scaleY;
			width = this.width * this.scaleX - (padding.left + padding.right) * this.scaleX;
			height = this.height * this.scaleY - (padding.top + padding.bottom) * this.scaleY;
			this.resizeText(child, width, height);
			AlignIn(child, x, y, width, height, childConfig.align);
			childConfig.preOffsetY = 0;
			this.resetTextObjectPosition();
			if (this.textMask) {
				this.textMask.setPosition().resize();
				this.resetChildPositionState(this.textMask);
			}
		}
	}
	resizeText(textObject, width, height) {
		return this;
	}
	resetTextObjectPosition() {
		var config = this.textObject.rexSizer;
		this.textObject.y += config.offsetY - config.preOffsetY;
		config.preOffsetY = config.offsetY;
		this.resetChildPositionState(this.textObject);
		if (this.textCropEnable) this.cropTextObject();
	}
	cropTextObject() {
		if (!this.textObject.setCrop) return;
		var offsetY = this.textObject.rexSizer.offsetY;
		var cropY, cropHeight;
		if (offsetY <= 0) {
			cropY = -offsetY;
			cropHeight = this.height;
		} else {
			cropY = 0;
			cropHeight = this.height - offsetY;
		}
		this.textObject.setCrop(0, cropY, this.width, cropHeight);
	}
	textOYExceedTop(oy) {
		if (oy === void 0) oy = this.textOY;
		return oy > this.topTextOY;
	}
	textOYExeceedBottom(oy) {
		if (oy === void 0) oy = this.textOY;
		return oy < this.bottomTextOY;
	}
	get textOY() {
		return this._textOY;
	}
	set textOY(oy) {
		var topTextOY = this.topTextOY;
		var bottomTextOY = this.bottomTextOY;
		var textOYExceedTop = this.textOYExceedTop(oy);
		var textOYExeceedBottom = this.textOYExeceedBottom(oy);
		if (this.clampTextOY) {
			if (textOYExceedTop) oy = topTextOY;
			else if (textOYExeceedBottom) oy = bottomTextOY;
		}
		if (this._textOY !== oy) {
			this._textOY = oy;
			this.updateTextObject();
		}
		if (textOYExceedTop) {
			if (!this.execeedTopState) this.emit("execeedtop", this, oy, topTextOY);
		}
		this.execeedTopState = textOYExceedTop;
		if (textOYExeceedBottom) {
			if (!this.execeedBottomState) this.emit("execeedbottom", this, oy, bottomTextOY);
		}
		this.execeedBottomState = textOYExeceedBottom;
	}
	setTextOY(oy) {
		this.textOY = oy;
		return this;
	}
	set t(value) {
		var bottomTextOY = this.bottomTextOY;
		this.textOY = bottomTextOY === 0 ? 0 : bottomTextOY * value;
	}
	get t() {
		var bottomTextOY = this.bottomTextOY;
		if (bottomTextOY === 0) return 0;
		return this.textOY / bottomTextOY;
	}
	setTextOYByPercentage(percentage) {
		this.t = percentage;
		return this;
	}
	get topTextOY() {
		return 0;
	}
	get bottomTextOY() {
		return -this.textVisibleHeight;
	}
	get textVisibleHeight() {
		return 0;
	}
	get textHeight() {
		return 0;
	}
	get textObjectHeight() {
		return 0;
	}
};
var CreateDefaultTextObject = function(scene) {
	return scene.add.text(0, 0, "");
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/textarea/textblock/TextBlock.js
var TextBlock = class extends BaseTextBlock {
	constructor(scene, x, y, minWidth, minHeight, config) {
		super(scene, x, y, minWidth, minHeight, config);
		this.type = "rexTextBlock";
		this.lines = void 0;
		this._textLineHeight = void 0;
		this._textLineSpacing = void 0;
		this._visibleLinesCount = void 0;
		this._textHeight = void 0;
		this._textVisibleHeight = void 0;
	}
	destroy(fromScene) {
		if (!this.scene || this.ignoreDestroy) return;
		if (this.lines) {
			this.lines.length = 0;
			this.lines = void 0;
		}
		super.destroy(fromScene);
	}
	clearTextMetricsCache() {
		this._textLineHeight = void 0;
		this._textLineSpacing = void 0;
		this._visibleLinesCount = void 0;
		this._textHeight = void 0;
		this._textVisibleHeight = void 0;
	}
	setText(text) {
		if (text !== void 0) this.text = text;
		this.lines = TextToLines(this.textObject, this.text, this.lines);
		this.linesCount = this.lines.length;
		this._textHeight = void 0;
		this._textVisibleHeight = void 0;
		this.updateTextObject();
		return this;
	}
	updateTextObject() {
		var startLineIndex = Math.max(Math.floor(this.textHeightToLinesCount(-this.textOY)), 0);
		var textOffset = this.linesCountToTextHeight(startLineIndex) + this.textOY;
		var text = this.getLines(startLineIndex);
		SetNoWrapText(this.textObject, text);
		this.textObject.rexSizer.offsetY = textOffset;
		this.resetTextObjectPosition();
		return this;
	}
	resizeText(textObject, width, height) {
		height += this.textLineHeight + this.textLineSpacing;
		if (this.textObjectWidth === width && this._textObjectRealHeight === height) return;
		this.textObjectWidth = width;
		this._textObjectRealHeight = height;
		switch (this.textObjectType) {
			case 0:
				textObject.setFixedSize(width, height);
				var style = textObject.style;
				style.wordWrapWidth = Math.max(width, 0);
				break;
			case 2: textObject.setMaxWidth(width);
		}
		this.setText();
	}
	getLines(startLineIdx) {
		var endLineIdx = startLineIdx + this.visibleLinesCount + 1;
		return this.lines.slice(startLineIdx, endLineIdx).join("\n");
	}
	textHeightToLinesCount(height) {
		return (height - this.textLineSpacing) / (this.textLineHeight + this.textLineSpacing);
	}
	linesCountToTextHeight(linesCount) {
		var height = linesCount * (this.textLineHeight + this.textLineSpacing);
		if (linesCount > 1) height -= this.textLineSpacing;
		return height;
	}
	get textLineHeight() {
		if (this._textLineHeight === void 0) {
			var lineHeight;
			switch (this.textObjectType) {
				case 0:
					var style = this.textObject.style;
					lineHeight = style.metrics.fontSize + style.strokeThickness;
					break;
				case 2:
					var scale = this.textObject.fontSize / this.textObject.fontData.size;
					lineHeight = this.textObject.fontData.lineHeight * scale;
			}
			this._textLineHeight = lineHeight;
		}
		return this._textLineHeight;
	}
	get textLineSpacing() {
		if (this._textLineSpacing === void 0) {
			var lineSpacing;
			switch (this.textObjectType) {
				case 0:
					lineSpacing = this.textObject.lineSpacing;
					break;
				case 2: lineSpacing = 0;
			}
			this._textLineSpacing = lineSpacing;
		}
		return this._textLineSpacing;
	}
	get visibleLinesCount() {
		if (this._visibleLinesCount === void 0) this._visibleLinesCount = Math.floor(this.textHeightToLinesCount(this._textObjectRealHeight));
		return this._visibleLinesCount;
	}
	get textHeight() {
		if (this._textHeight === void 0) this._textHeight = this.linesCountToTextHeight(this.linesCount);
		return this._textHeight;
	}
	get textObjectHeight() {
		return this._textObjectRealHeight - (this.textLineHeight + this.textLineSpacing);
	}
	get textVisibleHeight() {
		if (this._textVisibleHeight === void 0) {
			var h = this.textHeight - this.textObjectHeight;
			if (!this.alwaysScrollable && h < 0) h = 0;
			this._textVisibleHeight = h;
		}
		return this._textVisibleHeight;
	}
	get textOY() {
		return this._textOY;
	}
	set textOY(oy) {
		if (this.clampTextOY && this.visibleLinesCount > this.linesCount) oy = 0;
		super.textOY = oy;
	}
	scrollToLine(lineIndex) {
		var lineHeight = this.textLineHeight + this.textLineSpacing;
		this.textOY = -lineHeight * lineIndex;
		return this;
	}
	get lineIndex() {
		var lineHeight = this.textLineHeight + this.textLineSpacing;
		return Math.floor(-this.textOY / lineHeight);
	}
	scrollToNextLine(lineCount) {
		if (lineCount === void 0) lineCount = 1;
		this.scrollToLine(this.lineIndex + lineCount);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/textarea/textblock/TagTextBlock.js
var TagTextBlock = class extends BaseTextBlock {
	constructor(scene, x, y, minWidth, minHeight, config) {
		super(scene, x, y, minWidth, minHeight, config);
		this.type = "rexTagTextBlock";
	}
	setText(text) {
		if (text !== void 0) this.text = text;
		var textObject = this.textObject;
		if (textObject.text === this.text) textObject.updateText(true);
		else textObject.setText(this.text);
		this.linesCount = this.getLinesCount();
		this._textHeight = void 0;
		this._textVisibleHeight = void 0;
		this.textOY = this._textOY;
		return this;
	}
	updateTextObject() {
		this.textObject.scrollY = this._textOY;
		return this;
	}
	getLinesCount() {
		var lines = this.getLines();
		return lines ? lines.length : 0;
	}
	getLines() {
		var canvasText = this.textObject.canvasText;
		return canvasText ? canvasText.lines : null;
	}
	get textHeight() {
		return this.textObject.contentHeight;
	}
	get textObjectHeight() {
		return this.textObject.viewportHeight;
	}
	get textVisibleHeight() {
		var h = this.textHeight - this.textObjectHeight;
		if (!this.alwaysScrollable && h < 0) h = 0;
		return h;
	}
	resizeText(textObject, width, height) {
		if (this.textObjectWidth === width && this._textObjectRealHeight === height) return this;
		this.textObjectWidth = width;
		this._textObjectRealHeight = height;
		textObject.setFixedSize(width, height);
		var style = textObject.style;
		var wrapWidth = Math.max(width, 0);
		if (style.wrapMode === 0) style.wrapMode = 1;
		style.wrapWidth = wrapWidth;
		this.setText();
		return this;
	}
	resetTextObjectPosition() {
		this.resetChildPositionState(this.textObject);
	}
	scrollToLine(lineIndex) {
		var lines = this.getLines();
		if (!lines || lines.length === 0) {
			this.textOY = 0;
			return this;
		}
		if (lineIndex <= 0) {
			this.textOY = 0;
			return this;
		}
		if (lineIndex >= lines.length) {
			this.textOY = this.bottomTextOY;
			return this;
		}
		this.textOY = -lines[lineIndex].startOffset;
		return this;
	}
	get lineIndex() {
		var lines = this.getLines();
		if (!lines || lines.length === 0) return 0;
		return GetStartLineIndex(lines, -this.textOY);
	}
	scrollToNextLine(lineCount) {
		if (lineCount === void 0) lineCount = 1;
		this.scrollToLine(this.lineIndex + lineCount);
		return this;
	}
};
var GetStartLineIndex = function(lines, targetOffset) {
	var left = 0;
	var right = lines.length - 1;
	var result = lines.length;
	while (left <= right) {
		var mid = left + right >> 1;
		if (lines[mid].endOffset > targetOffset) {
			result = mid;
			right = mid - 1;
		} else left = mid + 1;
	}
	return result;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/textarea/InjectProperties.js
var InjectProperties$1 = function(textBlock) {
	Object.defineProperty(textBlock, "childOY", {
		configurable: true,
		get: function() {
			return textBlock.textOY;
		},
		set: function(value) {
			textBlock.textOY = value;
		}
	});
	Object.defineProperty(textBlock, "topChildOY", { get: function() {
		return textBlock.topTextOY;
	} });
	Object.defineProperty(textBlock, "bottomChildOY", { get: function() {
		return textBlock.bottomTextOY;
	} });
	Object.defineProperty(textBlock, "childVisibleHeight", { get: function() {
		return textBlock.textObjectHeight;
	} });
	Object.defineProperty(textBlock, "childHeight", { get: function() {
		return textBlock.textHeight;
	} });
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/textarea/SetTextMethods.js
var SetTextMethods_default$1 = {
	setText(text) {
		this.childrenMap.child.setText(text);
		this.resizeController();
		return this;
	},
	appendText(text) {
		this.setText(this.text + text);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/textarea/ScrollMethods.js
var EaseScrollChildOY = function(y0, y1, duration, ease) {
	if (duration === void 0 || duration <= 0) return;
	if (this._easeScrollChildOY === void 0) this._easeScrollChildOY = new EaseValueTask(this);
	this._easeScrollChildOY.restart({
		key: "childOY",
		from: y0,
		to: y1,
		duration,
		ease
	});
};
var ScrollMethods_default$1 = {
	scrollToLine(lineIndex, duration, ease) {
		var y0 = this.childOY;
		this.childrenMap.child.scrollToLine(lineIndex);
		var y1 = this.childOY;
		EaseScrollChildOY.call(this, y0, y1, duration, ease);
		return this;
	},
	scrollToNextLine(lineCount, duration, ease) {
		var y0 = this.childOY;
		this.childrenMap.child.scrollToNextLine(lineCount);
		var y1 = this.childOY;
		EaseScrollChildOY.call(this, y0, y1, duration, ease);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/textarea/TextArea.js
var GetValue$16 = __webpack_exports__Utils.Objects.GetValue;
var TextArea = class extends Scrollable {
	constructor(scene, config) {
		if (config === void 0) config = {};
		var textObject = GetValue$16(config, "text", void 0);
		var textWidth = GetValue$16(config, "textWidth", void 0);
		var textHeight = GetValue$16(config, "textHeight", void 0);
		var textCrop = GetValue$16(config, "textCrop", !!textObject.setCrop);
		var textMask = GetValue$16(config, "textMask", !textCrop);
		var content = GetValue$16(config, "content", "");
		var textBlockConfig = {
			width: textWidth,
			height: textHeight,
			text: textObject,
			textMask,
			textCrop: textCrop && !textMask,
			content,
			clampTextOY: GetValue$16(config, "clampChildOY", false),
			alwaysScrollable: GetValue$16(config, "alwaysScrollable", false)
		};
		var textBlock;
		if (textObject && GetTextObjectType(textObject) === 1) textBlock = new TagTextBlock(scene, textBlockConfig);
		else textBlock = new TextBlock(scene, textBlockConfig);
		scene.add.existing(textBlock);
		InjectProperties$1(textBlock);
		config.scrollMode = 0;
		config.type = "rexTextArea";
		config.child = {
			gameObject: textBlock,
			expandWidth: textWidth === void 0,
			expandHeight: textHeight === void 0
		};
		var spaceConfig = GetValue$16(config, "space", void 0);
		if (spaceConfig) spaceConfig.child = GetValue$16(spaceConfig, "text", 0);
		super(scene, config);
		this.addChildrenMap("text", textObject);
	}
	get text() {
		return this.childrenMap.child.text;
	}
	get lineIndex() {
		return this.childrenMap.child.lineIndex;
	}
	get linesCount() {
		return this.childrenMap.child.linesCount;
	}
	get contentHeight() {
		return this.childrenMap.child.textHeight;
	}
};
Object.assign(TextArea.prototype, SetTextMethods_default$1, ScrollMethods_default$1);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dom/utils/Resize.js
var Resize = function(width, height) {
	if (this.scene.sys.scale.autoRound) {
		width = Math.floor(width);
		height = Math.floor(height);
	}
	if (this.width === width && this.height === height) return this;
	var style = this.node.style;
	style.width = `${width}px`;
	style.height = `${height}px`;
	this.updateSize();
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dom/inputtext/InputTextProperties.js
var ElementProperties$1 = {
	id: ["id", void 0],
	text: ["value", void 0],
	maxLength: ["maxLength", void 0],
	minLength: ["minLength", void 0],
	placeholder: ["placeholder", void 0],
	tooltip: ["title", void 0],
	readOnly: ["readOnly", false],
	spellCheck: ["spellcheck", false],
	autoComplete: ["autocomplete", "off"],
	autoCapitalize: ["autocapitalize", "off"]
};
var StyleProperties$1 = {
	align: ["textAlign", void 0],
	paddingLeft: ["padding-left", void 0],
	paddingRight: ["padding-right", void 0],
	paddingTop: ["padding-top", void 0],
	paddingBottom: ["padding-bottom", void 0],
	fontFamily: ["fontFamily", void 0],
	fontSize: ["font-size", void 0],
	color: ["color", "#ffffff"],
	backgroundColor: ["backgroundColor", "transparent"],
	border: ["border", 0],
	borderColor: ["borderColor", "transparent"],
	borderRadius: ["border-radius", void 0],
	outline: ["outline", "none"],
	direction: ["direction", void 0]
};
var ElementEvents = {
	input: "textchange",
	click: "click",
	dblclick: "dblclick",
	mousedown: "pointerdown",
	mousemove: "pointermove",
	mouseup: "pointerup",
	touchstart: "pointerdown",
	touchmove: "pointermove",
	touchend: "pointerup",
	keydown: "keydown",
	keyup: "keyup",
	keypress: "keypress",
	compositionstart: "compositionStart",
	compositionend: "compositionEnd",
	compositionupdate: "compositionUpdate",
	focus: "focus",
	blur: "blur",
	select: "select"
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dom/utils/SetProperties.js
var GetValue$15 = __webpack_exports__Utils.Objects.GetValue;
var SetProperties = function(properties, config, out) {
	if (out === void 0) out = {};
	var property, value;
	for (var key in properties) {
		property = properties[key];
		value = GetValue$15(config, key, property[1]);
		if (value !== void 0) out[property[0]] = value;
	}
	return out;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dom/utils/RouteEvents.js
var GetValue$14 = __webpack_exports__Utils.Objects.GetValue;
var RouteEvents = function(gameObject, element, elementEvents, config) {
	var preventDefault = GetValue$14(config, "preventDefault", false);
	var preTest = GetValue$14(config, "preTest");
	for (let elementEventName in elementEvents) element.addEventListener(elementEventName, function(e) {
		if (!preTest || preTest(gameObject, elementEventName)) gameObject.emit(elementEvents[elementEventName], gameObject, e);
		if (preventDefault) e.preventDefault();
	});
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dom/utils/StopPropagationTouchEvents.js
var StopPropagationTouchEvents = function(element) {
	element.addEventListener("touchstart", callback, false);
	element.addEventListener("touchmove", callback, false);
	element.addEventListener("touchend", callback, false);
	element.addEventListener("mousedown", callback, false);
	element.addEventListener("mouseup", callback, false);
	element.addEventListener("mousemove", callback, false);
};
var callback = function(e) {
	e.stopPropagation();
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dom/inputtext/InputText.js
var DOMElement = __webpack_exports__GameObjects.DOMElement;
var IsPlainObject$2 = __webpack_exports__Utils.Objects.IsPlainObject;
var GetValue$13 = __webpack_exports__Utils.Objects.GetValue;
var InputText = class extends DOMElement {
	constructor(scene, x, y, width, height, config) {
		if (IsPlainObject$2(x)) {
			config = x;
			x = GetValue$13(config, "x", 0);
			y = GetValue$13(config, "y", 0);
			width = GetValue$13(config, "width", 0);
			height = GetValue$13(config, "height", 0);
		} else if (IsPlainObject$2(width)) {
			config = width;
			width = GetValue$13(config, "width", 0);
			height = GetValue$13(config, "height", 0);
		}
		if (config === void 0) config = {};
		var element;
		var textType = GetValue$13(config, "inputType", void 0);
		if (textType === void 0) textType = GetValue$13(config, "type", "text");
		if (textType === "textarea") {
			element = document.createElement("textarea");
			element.style.resize = "none";
		} else {
			element = document.createElement("input");
			element.type = textType;
		}
		SetProperties(ElementProperties$1, config, element);
		var style = GetValue$13(config, "style", void 0);
		style = SetProperties(StyleProperties$1, config, style);
		var elementStyle = element.style;
		for (var key in config) if (key in ElementProperties$1 || key in StyleProperties$1) continue;
		else if (key in elementStyle) style[key] = config[key];
		else if (key in element) {
			if (key === "type") continue;
			element[key] = config[key];
		}
		style["box-sizing"] = "border-box";
		super(scene, x, y, element, style);
		this.type = "rexInputText";
		this.resize(width, height);
		RouteEvents(this, element, ElementEvents);
		StopPropagationTouchEvents(element);
		if (GetValue$13(config, "selectAll", false)) this.selectAll();
		this._isFocused = false;
		this.on("focus", function() {
			this._isFocused = true;
		}, this).on("blur", function() {
			this._isFocused = false;
		}, this);
	}
	get inputType() {
		if (this.node.tagName.toLowerCase() === "textarea") return "textarea";
		else return this.node.type;
	}
	get text() {
		return this.node.value;
	}
	set text(value) {
		this.node.value = value;
	}
	setText(value) {
		this.text = value;
		return this;
	}
	get maxLength() {
		return this.node.maxLength;
	}
	set maxLength(value) {
		this.node.maxLength = value;
	}
	setMaxLength(value) {
		this.maxLength = value;
		return this;
	}
	get minLength() {
		return this.node.minLength;
	}
	set minLength(value) {
		this.node.minLength = value;
	}
	setMinLength(value) {
		this.minLength = value;
		return this;
	}
	get placeholder() {
		return this.node.placeholder;
	}
	set placeholder(value) {
		this.node.placeholder = value;
	}
	setPlaceholder(value) {
		this.placeholder = value;
		return this;
	}
	selectText(selectionStart, selectionEnd) {
		if (selectionStart === void 0) this.node.select();
		else this.node.setSelectionRange(selectionStart, selectionEnd);
		return this;
	}
	selectAll() {
		this.selectText();
		return this;
	}
	get selectionStart() {
		return this.node.selectionStart;
	}
	get selectionEnd() {
		return this.node.selectionEnd;
	}
	get selectedText() {
		var node = this.node;
		return node.value.substring(node.selectionStart, node.selectionEnd);
	}
	get cursorPosition() {
		return this.node.selectionStart;
	}
	set cursorPosition(value) {
		this.node.setSelectionRange(value, value);
	}
	setCursorPosition(value) {
		if (value === void 0) value = this.text.length;
		else if (value < 0) value = this.text.length + value;
		this.cursorPosition = value;
		return this;
	}
	get tooltip() {
		return this.node.title;
	}
	set tooltip(value) {
		this.node.title = value;
	}
	setTooltip(value) {
		this.tooltip = value;
		return this;
	}
	setTextChangedCallback(callback) {
		this.onTextChanged = callback;
		return this;
	}
	get readOnly() {
		return this.node.readOnly;
	}
	set readOnly(value) {
		this.node.readOnly = value;
	}
	setReadOnly(value) {
		if (value === void 0) value = true;
		this.readOnly = value;
		return this;
	}
	get spellCheck() {
		return this.node.spellcheck;
	}
	set spellCheck(value) {
		this.node.spellcheck = value;
	}
	setSpellCheck(value) {
		this.spellCheck = value;
		return this;
	}
	get fontColor() {
		return this.node.style.color;
	}
	set fontColor(value) {
		this.node.style.color = value;
	}
	setFontColor(value) {
		this.fontColor = value;
		return this;
	}
	setStyle(key, value) {
		this.node.style[key] = value;
		return this;
	}
	getStyle(key) {
		return this.node.style[key];
	}
	scrollToBottom() {
		this.node.scrollTop = this.node.scrollHeight;
		return this;
	}
	setEnabled(enabled) {
		if (enabled === void 0) enabled = true;
		this.node.disabled = !enabled;
		return this;
	}
	setBlur() {
		this.node.blur();
		return this;
	}
	setFocus() {
		this.node.focus();
		return this;
	}
	get isFocused() {
		return this._isFocused;
	}
};
var methods = { resize: Resize };
Object.assign(InputText.prototype, methods);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/inputtext/InputText.js
var InputText_default = InputText;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/canvas/canvasbase/render/WebGLRenderer.js
var WebGLRenderer = function(renderer, src, drawingContext, parentMatrix) {
	if (src.dirty) {
		src.updateTexture();
		src.dirty = false;
	}
	if (src.width === 0 || src.height === 0) return;
	drawingContext.camera.addToRenderList(src);
	var customRenderNodes = src.customRenderNodes;
	var defaultRenderNodes = src.defaultRenderNodes;
	(customRenderNodes.Submitter || defaultRenderNodes.Submitter).run(drawingContext, src, parentMatrix, 0, customRenderNodes.Texturer || defaultRenderNodes.Texturer, customRenderNodes.Transformer || defaultRenderNodes.Transformer);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/canvas/canvasbase/render/CanvasRenderer.js
var CanvasRenderer = function(renderer, src, camera, parentMatrix) {
	if (src.dirty) {
		src.updateTexture();
		src.dirty = false;
	}
	if (src.width === 0 || src.height === 0) return;
	camera.addToRenderList(src);
	renderer.batchSprite(src, src.frame, camera, parentMatrix);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/canvas/canvasbase/render/Render.js
var Render_default = {
	renderWebGL: WebGLRenderer,
	renderCanvas: CanvasRenderer
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/canvas/canvasbase/CanvasMethods.js
var Color = __webpack_exports__Display.Color;
var CanvasMethods_default = {
	clear() {
		this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);
		this.dirty = true;
		return this;
	},
	fill(color) {
		this.context.fillStyle = color;
		this.context.fillRect(0, 0, this.canvas.width, this.canvas.height);
		this.dirty = true;
		return this;
	},
	drawFrame(key, frame, dx, dy, dWidth, dHeight, sxOffset, syOffset, sWidth, sHeight) {
		var textureFrame = this.scene.sys.textures.getFrame(key, frame);
		if (!textureFrame) return this;
		var frameWidth = textureFrame.cutWidth, frameHeight = textureFrame.cutHeight;
		if (dx === void 0) dx = 0;
		if (dy === void 0) dy = 0;
		if (dWidth === void 0) dWidth = frameWidth;
		if (dHeight === void 0) dHeight = frameHeight;
		if (sxOffset === void 0) sxOffset = 0;
		if (syOffset === void 0) syOffset = 0;
		if (sWidth === void 0) sWidth = frameWidth;
		if (sHeight === void 0) sHeight = frameHeight;
		var sx = textureFrame.cutX + sxOffset;
		var sy = textureFrame.cutY + syOffset;
		this.context.drawImage(textureFrame.source.image, sx, sy, sWidth, sHeight, dx, dy, dWidth, dHeight);
		this.dirty = true;
		return this;
	},
	getDataURL(type, encoderOptions) {
		return this.canvas.toDataURL(type, encoderOptions);
	},
	getPixel(x, y, out) {
		if (out === void 0) out = new Color();
		var rgb = this.context.getImageData(x, y, 1, 1);
		out.setTo(rgb.data[0], rgb.data[1], rgb.data[2], rgb.data[3]);
		return out;
	},
	setPixel(x, y, r, g, b, a) {
		if (typeof r !== "number") {
			var color = r;
			r = color.red;
			g = color.green;
			b = color.blue;
			a = color.alpha;
		}
		if (a === void 0) a = r !== 0 || g !== 0 || b !== 0 ? 255 : 0;
		var imgData = this.context.createImageData(1, 1);
		imgData.data[0] = r;
		imgData.data[1] = g;
		imgData.data[2] = b;
		imgData.data[3] = a;
		this.context.putImageData(imgData, x, y);
		this.dirty = true;
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/texture/CopyCanvasToTexture.js
var CopyCanvasToTexture = function(scene, srcCanvas, key, x, y, width, height) {
	var textures = scene.sys.textures;
	var renderer = scene.renderer;
	if (x === void 0) x = 0;
	if (y === void 0) y = 0;
	if (width === void 0) width = srcCanvas.width;
	if (height === void 0) height = srcCanvas.height;
	var texture;
	if (textures.exists(key)) texture = textures.get(key);
	else texture = textures.createCanvas(key, width, height);
	var destCanvas = texture.getSourceImage();
	if (destCanvas.width !== width) destCanvas.width = width;
	if (destCanvas.height !== height) destCanvas.height = height;
	var destCtx = destCanvas.getContext("2d", { willReadFrequently: true });
	destCtx.clearRect(0, 0, width, height);
	destCtx.drawImage(srcCanvas, x, y, width, height);
	if (renderer.gl && texture) renderer.canvasToTexture(destCanvas, texture.source[0].glTexture, true, 0);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/canvas/canvasbase/TextureMethods.js
var TextureMethods_default = {
	updateTexture(callback, scope) {
		var canvas = this.canvas;
		var context = this.context;
		if (callback) {
			var scale = this.resolution;
			if (scale !== 1) {
				this.context.save();
				this.context.scale(scale, scale);
			}
			if (scope) callback.call(scope, canvas, context);
			else callback(canvas, context);
			if (scale !== 1) this.context.restore();
		}
		var newWidth = canvas.width, newHeight = canvas.height;
		if (newWidth !== this.frame.width || newHeight !== this.frame.height) {
			this.frame.setSize(newWidth, newHeight);
			this.frame.source.updateSize(newWidth, newHeight);
			this.frame.updateUVs();
		}
		if (this.renderer && this.renderer.gl) {
			this.frame.source.glTexture = this.renderer.canvasToTexture(canvas, this.frame.source.glTexture, true);
			if (typeof WEBGL_DEBUG) this.frame.glTexture.spectorMetadata = { textureKey: "Canvas Game Object" };
		}
		this.dirty = false;
		var input = this.input;
		if (input && !input.customHitArea) {
			input.hitArea.width = this.width;
			input.hitArea.height = this.height;
		}
		return this;
	},
	generateTexture(key, x, y, width, height) {
		var srcCanvas = this.canvas;
		if (width === void 0) width = srcCanvas.width;
		else width *= this.resolution;
		if (height === void 0) height = srcCanvas.height;
		else height *= this.resolution;
		CopyCanvasToTexture(this.scene, srcCanvas, key, x, y, width, height);
		return this;
	},
	loadTexture(key, frame) {
		var textureFrame = this.scene.sys.textures.getFrame(key, frame);
		if (!textureFrame) return this;
		if (this.width !== textureFrame.cutWidth || this.height !== textureFrame.cutHeight) this.setSize(textureFrame.cutWidth, textureFrame.cutHeight);
		else this.clear();
		this.drawFrame(key, frame);
		this.dirty = true;
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/canvas/canvasbase/Canvas.js
CheckPhaserVersion();
var CanvasPool$1 = __webpack_exports__Display.Canvas.CanvasPool;
var GameObject$1 = __webpack_exports__GameObjects.GameObject;
var UUID = __webpack_exports__Utils.String.UUID;
var DefaultImageNodes = __webpack_exports__Renderer.WebGL.RenderNodes.Defaults.DefaultImageNodes;
var Canvas = class extends GameObject$1 {
	constructor(scene, x, y, width, height, resolution) {
		if (x === void 0) x = 0;
		if (y === void 0) y = 0;
		if (width === void 0) width = 1;
		if (height === void 0) height = 1;
		if (resolution === void 0) resolution = 1;
		super(scene, "rexCanvas");
		this.renderer = scene.sys.game.renderer;
		this._width = width;
		this._height = height;
		this.resolution = resolution;
		width = Math.max(Math.ceil(width * this.resolution), 1);
		height = Math.max(Math.ceil(height * this.resolution), 1);
		this.canvas = CanvasPool$1.create(this, width, height);
		this.dirty = false;
		this.setPosition(x, y);
		this.setOrigin(.5, .5);
		this.initRenderNodes(this._defaultRenderNodesMap);
		this._crop = this.resetCropObject();
		this._textureKey = UUID();
		this.texture = scene.sys.textures.addCanvas(this._textureKey, this.canvas);
		this.context = this.texture.context;
		this.frame = this.texture.get();
		this.frame.source.resolution = this.resolution;
		if (this.renderer && this.renderer.gl) {
			this.renderer.deleteTexture(this.frame.source.glTexture);
			this.frame.source.glTexture = null;
		}
		this.dirty = true;
	}
	preDestroy() {
		CanvasPool$1.remove(this.canvas);
		this.canvas = null;
		this.context = null;
		var texture = this.texture;
		if (texture) texture.destroy();
	}
	get _defaultRenderNodesMap() {
		return DefaultImageNodes;
	}
	setResolution(resolution) {
		if (this.resolution === resolution) return this;
		this.resolution = resolution;
		var width = Math.max(Math.ceil(this.width * resolution), 1);
		var height = Math.max(Math.ceil(this.height * resolution), 1);
		this.canvas.width = width;
		this.canvas.height = height;
		this.frame.source.resolution = resolution;
		this.dirty = true;
		return this;
	}
	get width() {
		return this._width;
	}
	set width(value) {
		this.setSize(value, this._height);
	}
	get height() {
		return this._height;
	}
	set height(value) {
		this.setSize(this._width, value);
	}
	setCanvasSize(width, height) {
		if (this._width === width && this._height === height) return this;
		this._width = width;
		this._height = height;
		this.updateDisplayOrigin();
		width = Math.max(Math.ceil(width * this.resolution), 1);
		height = Math.max(Math.ceil(height * this.resolution), 1);
		this.canvas.width = width;
		this.canvas.height = height;
		this.frame.setSize(width, height);
		this.frame.source.updateSize(width, height);
		this.frame.updateUVs();
		this.dirty = true;
		return this;
	}
	setSize(width, height) {
		this.setCanvasSize(width, height);
		return this;
	}
	get displayWidth() {
		return this.scaleX * this._width;
	}
	set displayWidth(value) {
		this.scaleX = value / this._width;
	}
	get displayHeight() {
		return this.scaleY * this._height;
	}
	set displayHeight(value) {
		this.scaleY = value / this._height;
	}
	setDisplaySize(width, height) {
		this.displayWidth = width;
		this.displayHeight = height;
		return this;
	}
	getCanvas(readOnly) {
		if (!readOnly) this.dirty = true;
		return this.canvas;
	}
	getContext(readOnly) {
		if (!readOnly) this.dirty = true;
		return this.context;
	}
	needRedraw() {
		this.dirty = true;
		return this;
	}
	resize(width, height) {
		this.setSize(width, height);
		return this;
	}
};
var Components = __webpack_exports__GameObjects.Components;
__webpack_exports__Class.mixin(Canvas, [
	Components.Alpha,
	Components.BlendMode,
	Components.Crop,
	Components.Depth,
	Components.Flip,
	Components.GetBounds,
	Components.Lighting,
	Components.Mask,
	Components.Origin,
	Components.RenderNodes,
	Components.ScrollFactor,
	Components.Tint,
	Components.Transform,
	Components.Visible,
	Render_default,
	CanvasMethods_default,
	TextureMethods_default
]);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/bob/Base.js
var Base = class {
	constructor(parent, type) {
		this.setParent(parent);
		this.type = type;
		this.renderable = false;
		this.reset().setActive();
	}
	destroy() {
		this.parent.removeChild(this);
	}
	setParent(parent) {
		this.parent = parent;
		return this;
	}
	get scene() {
		return this.parent.scene;
	}
	get canvas() {
		return this.parent ? this.parent.canvas : null;
	}
	get context() {
		return this.parent ? this.parent.context : null;
	}
	setDirty(dirty) {
		if (dirty && this.parent) this.parent.dirty = true;
		return this;
	}
	get active() {
		return this._active;
	}
	set active(value) {
		this.setDirty(this._active != value);
		this._active = value;
	}
	setActive(active) {
		if (active === void 0) active = true;
		this.active = active;
		return this;
	}
	modifyPorperties(o) {
		return this;
	}
	onFree() {
		this.reset().setParent();
	}
	reset() {
		return this;
	}
	render() {}
	contains(x, y) {
		return false;
	}
};
Object.assign(Base.prototype, DataMethods_default);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/bob/renderbase/RenderMethods.js
var RenderMethods_default = {
	renderContent() {},
	render() {
		if (!this.willRender) return this;
		var context = this.context;
		context.save();
		context.globalAlpha = this.alpha;
		if (this.toLocalPosition) {
			var x = this.drawX, y = this.drawY;
			if (this.autoRound) {
				x = Math.round(x);
				y = Math.round(y);
			}
			context.translate(x, y);
			context.scale(this.scaleX, this.scaleY);
			context.rotate(this.rotation);
		}
		if (this.drawBelowCallback) this.drawBelowCallback(this);
		this.renderContent();
		if (this.drawAboveCallback) this.drawAboveCallback(this);
		context.restore();
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/utils/transform/CanvasPositionToBobPosition.js
var RotateAround$1 = __webpack_exports__Math.RotateAround;
var CanvasPositionToBobPosition = function(canvasX, canvasY, bob, out) {
	if (out === void 0) out = {};
	else if (out === true) {
		if (globPoint$1 === void 0) globPoint$1 = {};
		out = globPoint$1;
	}
	out.x = (canvasX - bob.drawX) / bob.scaleX;
	out.y = (canvasY - bob.drawY) / bob.scaleY;
	if (bob.rotation !== 0) RotateAround$1(out, 0, 0, -bob.rotation);
	return out;
};
var globPoint$1;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/bob/renderbase/Contains.js
var Rectangle = __webpack_exports__Geom.Rectangle;
var Contains = function(canvasX, canvasY) {
	if (this.width === 0 || this.height === 0) return false;
	var bobPosition = CanvasPositionToBobPosition(canvasX, canvasY, this, true);
	return GetBobBounds(this).contains(bobPosition.x, bobPosition.y);
};
var GetBobBounds = function(bob) {
	if (bobBounds === void 0) bobBounds = new Rectangle();
	var x = bob.drawTLX, y = bob.drawTLY;
	bobBounds.setTo(x, y, bob.drawTRX - x, bob.drawBLY - y);
	return bobBounds;
};
var bobBounds;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/utils/transform/BobPositionToCanvasPosition.js
var RotateAround = __webpack_exports__Math.RotateAround;
var BobPositionToCanvasPosition = function(bob, bobX, bobY, out) {
	if (out === void 0) out = {};
	else if (out === true) {
		if (globPoint === void 0) globPoint = {};
		out = globPoint;
	}
	out.x = bobX;
	out.y = bobY;
	if (bob.rotation !== 0) RotateAround(out, 0, 0, bob.rotation);
	out.x = out.x * bob.scaleX + bob.drawX;
	out.y = out.y * bob.scaleY + bob.drawY;
	return out;
};
var globPoint;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/position/GameObjectLocalXYToWorldXY.js
var TransformMatrix = __webpack_exports__GameObjects.Components.TransformMatrix;
var GameObjectLocalXYToWorldXY = function(gameObject, localX, localY, out) {
	if (out === void 0) out = {};
	else if (out === true) out = globOut;
	var px = localX - gameObject.width * gameObject.originX;
	var py = localY - gameObject.height * gameObject.originY;
	if (tempMatrix === void 0) {
		tempMatrix = new TransformMatrix();
		parentMatrix = new TransformMatrix();
	}
	if (gameObject.parentContainer) gameObject.getWorldTransformMatrix(tempMatrix, parentMatrix);
	else tempMatrix.applyITRS(gameObject.x, gameObject.y, gameObject.rotation, gameObject.scaleX, gameObject.scaleY);
	tempMatrix.transformPoint(px, py, out);
	return out;
};
var tempMatrix;
var parentMatrix;
var globOut = {};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/utils/transform/BobPositionToWorldPosition.js
var BobPositionToWorldPosition = function(dynamicText, bob, bobX, bobY, out) {
	var localXY = BobPositionToCanvasPosition(bob, bobX, bobY, true);
	return GameObjectLocalXYToWorldXY(dynamicText, localXY.x, localXY.y, out);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/utils/transform/GetBobWorldPosition.js
var GetBobWorldPosition = function(dynamicText, bob, offsetX, offsetY, out) {
	if (typeof offsetX !== "number") {
		out = offsetX;
		offsetX = 0;
		offsetY = 0;
	}
	return BobPositionToWorldPosition(dynamicText, bob, bob.drawCenterX + offsetX, bob.drawCenterY + offsetY, out);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/bob/renderbase/GetWorldPosition.js
var GetWorldPosition = function(offsetX, offsetY, out) {
	return GetBobWorldPosition(this.parent, this, offsetX, offsetY, out);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/bob/renderbase/Methods.js
var Methods$2 = {
	contains: Contains,
	getWorldPosition: GetWorldPosition
};
Object.assign(Methods$2, RenderMethods_default);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/bob/renderbase/RenderBase.js
var DegToRad$1 = __webpack_exports__Math.DegToRad;
var RadToDeg = __webpack_exports__Math.RadToDeg;
var GetValue$12 = __webpack_exports__Utils.Objects.GetValue;
var RenderBase = class extends Base {
	constructor(parent, type) {
		super(parent, type);
		this.renderable = true;
		this.scrollFactorX = 1;
		this.scrollFactorY = 1;
		this.toLocalPosition = true;
		this.originX = 0;
		this.offsetX = 0;
		this.offsetY = 0;
	}
	get visible() {
		return this._visible;
	}
	set visible(value) {
		this.setDirty(this._visible != value);
		this._visible = value;
	}
	setVisible(visible) {
		if (visible === void 0) visible = true;
		this.visible = visible;
		return this;
	}
	get alpha() {
		return this._alpha;
	}
	set alpha(value) {
		this.setDirty(this._alpha != value);
		this._alpha = value;
	}
	setAlpha(alpha) {
		this.alpha = alpha;
		return this;
	}
	get x() {
		return this._x;
	}
	set x(value) {
		this.setDirty(this._x != value);
		this._x = value;
	}
	setX(x) {
		this.x = x;
		return this;
	}
	get y() {
		return this._y;
	}
	set y(value) {
		this.setDirty(this._y != value);
		this._y = value;
	}
	setY(y) {
		this.y = y;
		return this;
	}
	setPosition(x, y) {
		this.x = x;
		this.y = y;
		return this;
	}
	setInitialPosition(x, y) {
		this.x0 = x;
		this.y0 = y;
		return this;
	}
	setScrollFactorX(x) {
		this.scrollFactorX = x;
		return this;
	}
	setScrollFactorY(y) {
		this.scrollFactorY = y;
		return this;
	}
	setScrollFactor(x, y) {
		if (y === void 0) y = x;
		this.scrollFactorX = x;
		this.scrollFactorY = y;
		return this;
	}
	get rotation() {
		return this._rotation;
	}
	set rotation(value) {
		this.setDirty(this._rotation != value);
		this._rotation = value;
	}
	setRotation(rotation) {
		this.rotation = rotation;
		return this;
	}
	get angle() {
		return RadToDeg(this._rotation);
	}
	set angle(value) {
		this.rotation = DegToRad$1(value);
	}
	setAngle(angle) {
		this.angle = angle;
		return this;
	}
	get scaleX() {
		return this._scaleX;
	}
	set scaleX(value) {
		this.setDirty(this._scaleX !== value);
		this._scaleX = value;
	}
	setScaleX(scaleX) {
		this.scaleX = scaleX;
		return this;
	}
	get width() {
		return 0;
	}
	set width(value) {}
	setWidth(width, keepAspectRatio) {
		if (keepAspectRatio === void 0) keepAspectRatio = false;
		this.width = width;
		if (keepAspectRatio) this.scaleY = this.scaleX;
		return this;
	}
	get leftSpace() {
		return this._leftSpace;
	}
	set leftSpace(value) {
		this.setDirty(this._leftSpace !== value);
		this._leftSpace = value;
	}
	setLeftSpace(value) {
		this.leftSpace = value;
		return this;
	}
	get rightSpace() {
		return this._rightSpace;
	}
	set rightSpace(value) {
		this.setDirty(this._rightSpace !== value);
		this._rightSpace = value;
	}
	setRightSpace(value) {
		this.rightSpace = value;
		return this;
	}
	get outerWidth() {
		return this.width + this.leftSpace + this.rightSpace;
	}
	get scaleY() {
		return this._scaleY;
	}
	set scaleY(value) {
		this.setDirty(this._scaleY !== value);
		this._scaleY = value;
	}
	setScaleY(scaleY) {
		this.scaleY = scaleY;
		return this;
	}
	get height() {
		return 0;
	}
	set height(value) {}
	setHeight(height, keepAspectRatio) {
		if (keepAspectRatio === void 0) keepAspectRatio = false;
		this.height = height;
		if (keepAspectRatio) this.scaleX = this.scaleY;
		return this;
	}
	setScale(scaleX, scaleY) {
		if (scaleY === void 0) scaleY = scaleX;
		this.scaleX = scaleX;
		this.scaleY = scaleY;
		return this;
	}
	setOrigin(x) {
		this.originX = x;
		return this;
	}
	setAlign(align) {
		this.align = align;
		return this;
	}
	modifyPorperties(o) {
		if (!o) return this;
		if (o.hasOwnProperty("x")) this.setX(o.x);
		if (o.hasOwnProperty("y")) this.setY(o.y);
		if (o.hasOwnProperty("rotation")) this.setRotation(o.rotation);
		else if (o.hasOwnProperty("angle")) this.setAngle(o.angle);
		if (o.hasOwnProperty("alpha")) this.setAlpha(o.alpha);
		var width = GetValue$12(o, "width", void 0);
		var height = GetValue$12(o, "height", void 0);
		var scaleX = GetValue$12(o, "scaleX", void 0);
		var scaleY = GetValue$12(o, "scaleY", void 0);
		if (width !== void 0) {
			if (height === void 0 && scaleY === void 0) this.setWidth(width, true);
			else this.setWidth(width);
		} else if (scaleX !== void 0) this.setScaleX(scaleX);
		if (height !== void 0) {
			if (width === void 0 && scaleX === void 0) this.setHeight(height, true);
			else this.setHeight(height);
		} else if (scaleY !== void 0) this.setScaleY(scaleY);
		if (o.hasOwnProperty("leftSpace")) this.setLeftSpace(o.leftSpace);
		if (o.hasOwnProperty("rightSpace")) this.setRightSpace(o.rightSpace);
		if (o.hasOwnProperty("align")) this.setAlign(o.align);
		return this;
	}
	setDrawBelowCallback(callback) {
		this.drawBelowCallback = callback;
		return this;
	}
	setDrawAboveCallback(callback) {
		this.drawAboveCallback = callback;
		return this;
	}
	reset() {
		this.setVisible().setAlpha(1).setPosition(0, 0).setRotation(0).setScale(1, 1).setLeftSpace(0).setRightSpace(0).setOrigin(0).setAlign().setDrawBelowCallback().setDrawAboveCallback();
		return this;
	}
	get willRender() {
		return this.visible && this.alpha > 0;
	}
	get drawX() {
		var x = this.x + this.leftSpace + this.offsetX - this.originX * this.width;
		return this.parent._textOX * this.scrollFactorX + x;
	}
	get drawY() {
		var y = this.y + this.offsetY;
		return this.parent._textOY * this.scrollFactorY + y;
	}
	get drawTLX() {
		return 0;
	}
	get drawTLY() {
		return 0;
	}
	get drawBLX() {
		return 0;
	}
	get drawBLY() {
		return 0;
	}
	get drawTRX() {
		return 0;
	}
	get drawTRY() {
		return 0;
	}
	get drawBRX() {
		return 0;
	}
	get drawBRY() {
		return 0;
	}
	get drawCenterX() {
		return (this.drawTRX + this.drawTLX) / 2;
	}
	get drawCenterY() {
		return (this.drawBLY + this.drawTLY) / 2;
	}
};
Object.assign(RenderBase.prototype, Methods$2);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/canvas/GetStyle.js
var Pad = __webpack_exports__Utils.String.Pad;
var GetStyle = function(style, canvas, context) {
	if (style == null) return style;
	switch (typeof style) {
		case "string": return style;
		case "number": return `#${Pad(Math.floor(style).toString(16), 6, "0", 1)}`;
		case "function": return style(canvas, context);
		case "object": if (style.hasOwnProperty("r")) {
			if (style.hasOwnProperty("a")) return `rgba(${style.r},${style.g},${style.b},${style.a})`;
			else return `rgb(${style.r},${style.g},${style.b})`;
		} else if (style.hasOwnProperty("h")) {
			if (style.hasOwnProperty("a")) return `hsla(${style.h},${style.s},${style.l},${style.a})`;
			else return `hsl(${style.h},${style.s},${style.l})`;
		} else return style;
		default: return style;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/bob/utils/GetProperty.js
var GetProperty = function(name, config, defaultConfig) {
	if (config.hasOwnProperty(name)) return config[name];
	else return defaultConfig[name];
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/canvas/AddRoundRectanglePath.js
var DegToRad = __webpack_exports__Math.DegToRad;
var AddRoundRectanglePath = function(context, x, y, width, height, radiusConfig, iteration) {
	var geom = new RoundRectangle$1(x, y, width, height, radiusConfig), minWidth = geom.minWidth, minHeight = geom.minHeight, scaleRX = width >= minWidth ? 1 : width / minWidth, scaleRY = height >= minHeight ? 1 : height / minHeight;
	var cornerRadius = geom.cornerRadius;
	var radius, radiusX, radiusY, centerX, centerY;
	var startX, startY;
	context.save();
	context.beginPath();
	context.translate(x, y);
	radius = cornerRadius.tl;
	if (IsArcCorner(radius)) {
		radiusX = radius.x * scaleRX;
		radiusY = radius.y * scaleRY;
		if (IsConvexArc(radius)) {
			centerX = radiusX;
			centerY = radiusY;
			ArcTo(context, centerX, centerY, radiusX, radiusY, 180, 270, false, iteration);
		} else {
			centerX = 0;
			centerY = 0;
			ArcTo(context, centerX, centerY, radiusX, radiusY, 90, 0, true, iteration);
		}
		startX = 0;
		startY = radiusY;
	} else {
		context.lineTo(0, 0);
		startX = 0;
		startY = 0;
	}
	radius = cornerRadius.tr;
	if (IsArcCorner(radius)) {
		radiusX = radius.x * scaleRX;
		radiusY = radius.y * scaleRY;
		if (IsConvexArc(radius)) {
			centerX = width - radiusX;
			centerY = radiusY;
			ArcTo(context, centerX, centerY, radiusX, radiusY, 270, 360, false, iteration);
		} else {
			centerX = width;
			centerY = 0;
			ArcTo(context, centerX, centerY, radiusX, radiusY, 180, 90, true, iteration);
		}
	} else context.lineTo(width, 0);
	radius = cornerRadius.br;
	if (IsArcCorner(radius)) {
		radiusX = radius.x * scaleRX;
		radiusY = radius.y * scaleRY;
		if (IsConvexArc(radius)) {
			centerX = width - radiusX;
			centerY = height - radiusY;
			ArcTo(context, centerX, centerY, radiusX, radiusY, 0, 90, false, iteration);
		} else {
			centerX = width;
			centerY = height;
			ArcTo(context, centerX, centerY, radiusX, radiusY, 270, 180, true, iteration);
		}
	} else context.lineTo(width, height);
	radius = cornerRadius.bl;
	if (IsArcCorner(radius)) {
		radiusX = radius.x * scaleRX;
		radiusY = radius.y * scaleRY;
		if (IsConvexArc(radius)) {
			centerX = radiusX;
			centerY = height - radiusY;
			ArcTo(context, centerX, centerY, radiusX, radiusY, 90, 180, false, iteration);
		} else {
			centerX = 0;
			centerY = height;
			ArcTo(context, centerX, centerY, radiusX, radiusY, 360, 270, true, iteration);
		}
	} else context.lineTo(0, height);
	context.lineTo(startX, startY);
	context.closePath();
	context.restore();
};
var IsConvexArc = function(radius) {
	return !radius.hasOwnProperty("convex") || radius.convex;
};
var IsArcCorner = function(radius) {
	return radius.x > 0 && radius.y > 0;
};
var ArcTo = function(context, centerX, centerY, radiusX, radiusY, startAngle, endAngle, antiClockWise, iteration) {
	if (antiClockWise && endAngle > startAngle) endAngle -= 360;
	else if (!antiClockWise && endAngle < startAngle) endAngle += 360;
	startAngle = DegToRad(startAngle);
	endAngle = DegToRad(endAngle);
	if (iteration == null) context.ellipse(centerX, centerY, radiusX, radiusY, 0, startAngle, endAngle, antiClockWise);
	else {
		iteration += 1;
		var x, y, angle;
		var step = (endAngle - startAngle) / iteration;
		for (var i = 0; i <= iteration; i++) {
			angle = startAngle + step * i;
			x = centerX + radiusX * Math.cos(angle);
			y = centerY + radiusY * Math.sin(angle);
			context.lineTo(x, y);
		}
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/canvas/DrawRoundRectangle.js
var DrawRoundRectangle = function(canvas, context, x, y, width, height, radiusConfig, fillStyle, strokeStyle, lineWidth, fillColor2, isHorizontalGradient, iteration) {
	AddRoundRectanglePath(context, x, y, width, height, radiusConfig, iteration);
	if (fillStyle != null) {
		if (fillColor2 != null) {
			var grd;
			if (isHorizontalGradient) grd = context.createLinearGradient(0, 0, width, 0);
			else grd = context.createLinearGradient(0, 0, 0, height);
			grd.addColorStop(0, fillStyle);
			grd.addColorStop(1, fillColor2);
			fillStyle = grd;
		}
		context.fillStyle = fillStyle;
		context.fill();
	}
	if (strokeStyle != null && lineWidth > 0) {
		context.strokeStyle = strokeStyle;
		context.lineWidth = lineWidth;
		context.stroke();
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/canvas/utils/DrawRoundRectangleBackground.js
var DrawRoundRectangleBackground = function(canvasObject, color, strokeColor, strokeLineWidth, radius, color2, isHorizontalGradient, iteration) {
	if (color == null && strokeColor == null) return;
	var width = canvasObject.canvas.width, height = canvasObject.canvas.height;
	if (strokeColor == null) strokeLineWidth = 0;
	var x = strokeLineWidth / 2;
	width = Math.max(1, width - strokeLineWidth);
	height = Math.max(1, height - strokeLineWidth);
	DrawRoundRectangle(canvasObject.canvas, canvasObject.context, x, x, width, height, radius, color, strokeColor, strokeLineWidth, color2, isHorizontalGradient, iteration);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/bob/background/Background.js
var GetValue$11 = __webpack_exports__Utils.Objects.GetValue;
var Background = class extends RenderBase {
	constructor(parent, config) {
		super(parent, "background");
		this.setScrollFactor(0);
		this.setColor(GetValue$11(config, "color", null), GetValue$11(config, "color2", null), GetValue$11(config, "horizontalGradient", true));
		this.setStroke(GetValue$11(config, "stroke", null), GetValue$11(config, "strokeThickness", 2));
		this.setCornerRadius(GetValue$11(config, "cornerRadius", 0), GetValue$11(config, "cornerIteration", null));
	}
	set color(value) {
		value = GetStyle(value, this.canvas, this.context);
		this.setDirty(this._color != value);
		this._color = value;
	}
	get color() {
		return this._color;
	}
	set color2(value) {
		value = GetStyle(value, this.canvas, this.context);
		this.setDirty(this._color2 != value);
		this._color2 = value;
	}
	get color2() {
		return this._color2;
	}
	set horizontalGradient(value) {
		this.setDirty(this._horizontalGradient != value);
		this._horizontalGradient = value;
	}
	get horizontalGradient() {
		return this._horizontalGradient;
	}
	setColor(color, color2, isHorizontalGradient) {
		if (isHorizontalGradient === void 0) isHorizontalGradient = true;
		this.color = color;
		this.color2 = color2;
		this.horizontalGradient = isHorizontalGradient;
		return this;
	}
	set stroke(value) {
		value = GetStyle(value, this.canvas, this.context);
		this.setDirty(this._stroke != value);
		this._stroke = value;
	}
	get stroke() {
		return this._stroke;
	}
	set strokeThickness(value) {
		this.setDirty(this._strokeThickness != value);
		this._strokeThickness = value;
	}
	get strokeThickness() {
		return this._strokeThickness;
	}
	setStroke(color, lineWidth) {
		if (color != null) {
			if (lineWidth === void 0) lineWidth = 2;
		}
		this.stroke = color;
		this.strokeThickness = lineWidth;
		return this;
	}
	set cornerRadius(value) {
		this.setDirty(this._cornerRadius != value);
		this._cornerRadius = value;
	}
	get cornerRadius() {
		return this._cornerRadius;
	}
	set cornerIteration(value) {
		this.setDirty(this._cornerIteration != value);
		this._cornerIteration = value;
	}
	get cornerIteration() {
		return this._cornerIteration;
	}
	modifyStyle(o) {
		if (o.hasOwnProperty("color")) this.setColor(o.color, GetProperty("color2", o, this), GetProperty("horizontalGradient", o, this));
		if (o.hasOwnProperty("stroke")) this.setStroke(o.stroke, GetProperty("strokeThickness", o, this));
		if (o.hasOwnProperty("cornerRadius")) this.setCornerRadius(o.cornerRadius, GetProperty("cornerIteration", o, this));
		return this;
	}
	modifyPorperties(o) {
		super.modifyPorperties(o);
		this.modifyStyle(o);
		return this;
	}
	setCornerRadius(radius, iteration) {
		this.cornerRadius = radius;
		this.cornerIteration = iteration;
		return this;
	}
	renderContent() {
		DrawRoundRectangleBackground(this.parent, this.color, this.stroke, this.strokeThickness, this.cornerRadius, this.color2, this.horizontalGradient, this.cornerIteration);
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/bob/innerbounds/InnerBounds.js
var GetValue$10 = __webpack_exports__Utils.Objects.GetValue;
var InnerBounds = class extends RenderBase {
	constructor(parent, config) {
		super(parent, "innerbounds");
		this.setScrollFactor(0);
		this.setColor(GetValue$10(config, "color", null), GetValue$10(config, "color2", null), GetValue$10(config, "horizontalGradient", true));
		this.setStroke(GetValue$10(config, "stroke", null), GetValue$10(config, "strokeThickness", 2));
	}
	set color(value) {
		value = GetStyle(value, this.canvas, this.context);
		this.setDirty(this._color != value);
		this._color = value;
	}
	get color() {
		return this._color;
	}
	set color2(value) {
		value = GetStyle(value, this.canvas, this.context);
		this.setDirty(this._color2 != value);
		this._color2 = value;
	}
	get color2() {
		return this._color2;
	}
	set horizontalGradient(value) {
		this.setDirty(this._horizontalGradient != value);
		this._horizontalGradient = value;
	}
	get horizontalGradient() {
		return this._horizontalGradient;
	}
	setColor(color, color2, isHorizontalGradient) {
		if (isHorizontalGradient === void 0) isHorizontalGradient = true;
		this.color = color;
		this.color2 = color2;
		this.horizontalGradient = isHorizontalGradient;
		return this;
	}
	set stroke(value) {
		value = GetStyle(value, this.canvas, this.context);
		this.setDirty(this._stroke != value);
		this._stroke = value;
	}
	get stroke() {
		return this._stroke;
	}
	set strokeThickness(value) {
		this.setDirty(this._strokeThickness != value);
		this._strokeThickness = value;
	}
	get strokeThickness() {
		return this._strokeThickness;
	}
	setStroke(color, lineWidth) {
		if (color != null) {
			if (lineWidth === void 0) lineWidth = 2;
		}
		this.stroke = color;
		this.strokeThickness = lineWidth;
		return this;
	}
	modifyPorperties(o) {
		super.modifyPorperties(o);
		if (o.hasOwnProperty("color")) this.setColor(o.color, GetValue$10(o, "color2", null), GetValue$10(o, "horizontalGradient", true));
		if (o.hasOwnProperty("stroke")) this.setStroke(o.stroke, GetValue$10(o, "strokeThickness", 2));
	}
	renderContent() {
		var padding = this.parent.padding;
		var x = padding.left, y = padding.top, width = this.parent.width - padding.left - padding.right, height = this.parent.height - padding.top - padding.bottom;
		var context = this.context;
		if (this.color != null) {
			var fillStyle;
			if (this.color2 != null) {
				var grd;
				if (this.horizontalGradient) grd = context.createLinearGradient(0, 0, width, 0);
				else grd = context.createLinearGradient(0, 0, 0, height);
				grd.addColorStop(0, this.color);
				grd.addColorStop(1, this.color2);
				fillStyle = grd;
			} else fillStyle = this.color;
			context.fillStyle = fillStyle;
			context.fillRect(x, y, width, height);
		}
		if (this.stroke != null && this.strokeThickness > 0) {
			context.strokeStyle = this.stroke;
			context.lineWidth = this.strokeThickness;
			context.strokeRect(x, y, width, height);
		}
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/bob/char/TextStyle.js
var GetValue$9 = __webpack_exports__Utils.Objects.GetValue;
var TextStyle = class TextStyle {
	constructor(parent, config) {
		this.parent = parent;
		this.set(config);
	}
	toJSON() {
		return {
			bold: this.bold,
			italic: this.italic,
			fontSize: this.fontSize,
			fontFamily: this.fontFamily,
			color: this.color,
			stroke: this.stroke,
			strokeThickness: this.strokeThickness,
			shaodwColor: this.shadowColor,
			shadowBlur: this.shadowBlur,
			shadowOffsetX: this.shadowOffsetX,
			shadowOffsetY: this.shadowOffsetY,
			offsetX: this.offsetX,
			offsetY: this.offsetY,
			leftSpace: this.leftSpace,
			rightSpace: this.rightSpace,
			backgroundHeight: this.backgroundHeight,
			backgroundBottomY: this.backgroundBottomY,
			align: this.align
		};
	}
	set(o) {
		this.setBold(GetValue$9(o, "bold", false));
		this.setItalic(GetValue$9(o, "italic", false));
		this.setFontSize(GetValue$9(o, "fontSize", "16px"));
		this.setFontFamily(GetValue$9(o, "fontFamily", "Courier"));
		this.setColor(GetValue$9(o, "color", "#fff"));
		this.setStrokeStyle(GetValue$9(o, "stroke", null), GetValue$9(o, "strokeThickness", 0));
		this.setShadow(GetValue$9(o, "shadowColor", null), GetValue$9(o, "shadowOffsetX", 0), GetValue$9(o, "shadowOffsetY", 0), GetValue$9(o, "shadowBlur", 0));
		this.setOffset(GetValue$9(o, "offsetX", 0), GetValue$9(o, "offsetY", 0));
		this.setSpace(GetValue$9(o, "leftSpace", 0), GetValue$9(o, "rightSpace", 0));
		this.setAlign(GetValue$9(o, "align", void 0));
		this.setBackgroundColor(GetValue$9(o, "backgroundColor", null));
		this.setBackgroundHeight(GetValue$9(o, "backgroundHeight", void 0));
		this.setBackgroundBottomY(GetValue$9(o, "backgroundBottomY", void 0));
		this.setBackgroundLeftX(GetValue$9(o, "backgroundLeftX", 0));
		this.setBackgroundRightX(GetValue$9(o, "backgroundRightX", 0));
		return this;
	}
	modify(o) {
		if (o.hasOwnProperty("bold")) this.setBold(o.bold);
		if (o.hasOwnProperty("italic")) this.setItalic(o.italic);
		if (o.hasOwnProperty("fontSize")) this.setFontSize(o.fontSize);
		if (o.hasOwnProperty("fontFamily")) this.setFontFamily(o.fontFamily);
		if (o.hasOwnProperty("color")) this.setColor(o.color);
		if (o.hasOwnProperty("stroke") || o.hasOwnProperty("strokeThickness")) this.setStrokeStyle(GetProperty("stroke", o, this), GetProperty("strokeThickness", o, this));
		if (o.hasOwnProperty("shadowColor")) this.setShadowColor(o.shadowColor);
		if (o.hasOwnProperty("shadowOffsetX") || o.hasOwnProperty("shadowOffsetY")) this.setShadowOffset(GetProperty("shadowOffsetX", o, this), GetProperty("shadowOffsetY", o, this));
		if (o.hasOwnProperty("shadowBlur")) this.setShadowBlur(o.shaodwBlur);
		if (o.hasOwnProperty("offsetX")) this.setOffsetX(o.offsetX);
		if (o.hasOwnProperty("offsetY")) this.setOffsetY(o.offsetY);
		if (o.hasOwnProperty("leftSpace")) this.setLeftSpace(o.leftSpace);
		if (o.hasOwnProperty("rightSpace")) this.setRightSpace(o.rightSpace);
		if (o.hasOwnProperty("align")) this.setAlign(o.align);
		if (o.hasOwnProperty("backgroundColor")) this.setBackgroundColor(o.backgroundColor);
		if (o.hasOwnProperty("backgroundHeight")) this.setBackgroundHeight(o.backgroundHeight);
		if (o.hasOwnProperty("backgroundBottomY")) this.setBackgroundBottomY(o.backgroundBottomY);
		if (o.hasOwnProperty("backgroundLeftX")) this.setBackgroundLeftX(o.backgroundLeftX);
		if (o.hasOwnProperty("backgroundRightX")) this.setBackgroundRightX(o.backgroundRightX);
		return this;
	}
	setUpdateTextFlag() {
		if (this.parent) this.parent.updateTextFlag = true;
		return this;
	}
	clone() {
		return new TextStyle(null, this.toJSON());
	}
	copyFrom(sourceTextStyle) {
		this.set(sourceTextStyle.toJSON());
		return this;
	}
	copyTo(targetTextStyle) {
		targetTextStyle.set(this.toJSON());
		return this;
	}
	setBold(value) {
		if (value === void 0) value = true;
		this.bold = value;
		this.setUpdateTextFlag();
		return this;
	}
	setItalic(value) {
		if (value === void 0) value = true;
		this.italic = value;
		this.setUpdateTextFlag();
		return this;
	}
	get fontStyle() {
		if (this.bold && this.italic) return "bold italic";
		else if (this.bold) return "bold";
		else if (this.italic) return "italic";
		else return "";
	}
	setFontSize(fontSize) {
		if (typeof fontSize === "number") fontSize = `${fontSize}px`;
		this.fontSize = fontSize;
		this.setUpdateTextFlag();
		return this;
	}
	setFontFamily(fontFamily) {
		this.fontFamily = fontFamily;
		this.setUpdateTextFlag();
		return this;
	}
	get font() {
		return `${this.fontStyle} ${this.fontSize} ${this.fontFamily}`;
	}
	setColor(color) {
		this.color = GetStyle(color);
		return this;
	}
	get hasFill() {
		return this.color != null;
	}
	setStrokeStyle(stroke, strokeThickness) {
		this.stroke = GetStyle(stroke);
		if (strokeThickness !== void 0) this.strokeThickness = strokeThickness;
		return this;
	}
	setStrokeThickness(strokeThickness) {
		this.strokeThickness = strokeThickness;
		return this;
	}
	get hasStroke() {
		return this.stroke != null && this.strokeThickness > 0;
	}
	setShadowColor(color) {
		this.shadowColor = GetStyle(color);
		return this;
	}
	setShadowOffset(offsetX, offsetY) {
		if (offsetX === void 0) offsetX = 0;
		if (offsetY === void 0) offsetY = 0;
		this.shadowOffsetX = offsetX;
		this.shadowOffsetY = offsetY;
		return this;
	}
	setShadowBlur(blur) {
		if (blur === void 0) blur = 0;
		this.shaodwBlur = blur;
		return this;
	}
	setShadow(color, offsetX, offsetY, blur) {
		this.setShadowColor(color).setShadowOffset(offsetX, offsetY).setShadowBlur(blur);
		return this;
	}
	setBackgroundColor(color) {
		this.backgroundColor = GetStyle(color);
		return this;
	}
	get hasBackgroundColor() {
		return this.backgroundColor != null;
	}
	setBackgroundHeight(height) {
		this.backgroundHeight = height;
		return this;
	}
	setBackgroundBottomY(y) {
		this.backgroundBottomY = y;
		return this;
	}
	setBackgroundLeftX(x) {
		this.backgroundLeftX = x;
		return this;
	}
	setBackgroundRightX(x) {
		this.backgroundRightX = x;
		return this;
	}
	setOffsetX(offsetX) {
		if (offsetX === void 0) offsetX = 0;
		this.offsetX = offsetX;
		return this;
	}
	setOffsetY(offsetY) {
		if (offsetY === void 0) offsetY = 0;
		this.offsetY = offsetY;
		return this;
	}
	setOffset(offsetX, offsetY) {
		this.setOffsetX(offsetX).setOffsetY(offsetY);
		return this;
	}
	setLeftSpace(space) {
		if (space === void 0) space = 0;
		this.leftSpace = space;
		return this;
	}
	setRightSpace(space) {
		if (space === void 0) space = 0;
		this.rightSpace = space;
		return this;
	}
	setSpace(leftSpace, rightSpace) {
		this.setLeftSpace(leftSpace).setRightSpace(rightSpace);
		return this;
	}
	setAlign(align) {
		this.align = align;
		return this;
	}
	syncFont(context) {
		context.font = this.font;
		return this;
	}
	syncStyle(context) {
		context.textBaseline = "alphabetic";
		var hasFill = this.hasFill;
		var hasStroke = this.hasStroke;
		context.fillStyle = hasFill ? this.color : "#000";
		context.strokeStyle = hasStroke ? this.stroke : "#000";
		context.lineWidth = hasStroke ? this.strokeThickness : 0;
		context.lineCap = "round";
		context.lineJoin = "round";
		return this;
	}
	syncShadow(context) {
		if (context.shadowColor != null) {
			context.shadowColor = this.shadowColor;
			context.shadowOffsetX = this.shadowOffsetX;
			context.shadowOffsetY = this.shadowOffsetY;
			context.shadowBlur = this.shadowBlur;
		} else {
			context.shadowColor = 0;
			context.shadowOffsetX = 0;
			context.shadowOffsetY = 0;
			context.shadowBlur = 0;
		}
	}
	getTextMetrics(context, text) {
		this.syncFont(context).syncStyle(context);
		return context.measureText(text);
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/SetFixedSize.js
var SetFixedSize = function(width, height) {
	if (width === void 0) width = 0;
	if (height === void 0) height = 0;
	if (this.fixedWidth === width && this.fixedHeight === height) return this;
	this.fixedWidth = width;
	this.fixedHeight = height;
	this.dirty = true;
	this.setCanvasSize(width > 0 ? width : this.width, height > 0 ? height : this.height);
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/SetPadding.js
var SetPadding = function(key, value) {
	var padding = this.padding;
	var paddingLeft = padding.left, paddingRight = padding.right, paddingTop = padding.top, paddingBottom = padding.bottom;
	SetPadding$1(padding, key, value);
	this.dirty = this.dirty || paddingLeft != padding.left || paddingRight != padding.right || paddingTop != padding.top || paddingBottom != padding.bottom;
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/GetPadding.js
var GetPadding = function(key) {
	return GetPadding$1(this.padding, key);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/ModifyTextStyle.js
var ModifyTextStyle = function(style) {
	this.textStyle.modify(style);
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/ModifyDefaultTextStyle.js
var ModifyDefaultTextStyle = function(style) {
	this.defaultTextStyle.modify(style);
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/ResetTextStyle.js
var ResetTextStyle = function() {
	this.textStyle.copyFrom(this.defaultTextStyle);
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/SetTestString.js
var SetTestString = function(testString) {
	this.testString = testString;
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/RemoveChild.js
var RemoveItem$2 = __webpack_exports__Utils.Array.Remove;
var RemoveChild = function(child) {
	this.poolManager.free(child);
	RemoveItem$2(this.children, child);
	this.lastAppendedChildren.length = 0;
	this.lastOverChild = null;
	this.dirty = true;
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/RemoveChildren.js
var RemoveChildren = function() {
	this.poolManager.freeMultiple(this.children);
	this.children.length = 0;
	this.lastAppendedChildren.length = 0;
	this.lastOverChild = null;
	this.dirty = true;
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/PopChild.js
var RemoveItem$1 = __webpack_exports__Utils.Array.Remove;
var PopChild = function(child) {
	RemoveItem$1(this.children, child);
	this.lastAppendedChildren.length = 0;
	this.lastOverChild = null;
	this.dirty = true;
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/ClearContent.js
var ClearContent = function() {
	this.setText();
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/AddChild.js
var AddChild = function(child, index) {
	var areChildren = Array.isArray(child);
	if (index === void 0 || index === this.children.length) {
		if (areChildren) this.children.push(...child);
		else this.children.push(child);
	} else if (areChildren) this.children.splice(index, 0, ...child);
	else this.children.splice(index, 0, child);
	this.lastAppendedChildren.length = 0;
	if (areChildren) this.lastAppendedChildren.push(...child);
	else this.lastAppendedChildren.push(child);
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/bob/Types.js
var CharTypeName = "text";
var ImageTypeName = "image";
var DrawerTypeName = "drawer";
var SpaceTypeName = "space";
var CmdTypeName = "command";
var IsNewLineChar = function(bob) {
	return bob.type === "text" && bob.text === "\n";
};
var IsPageBreakChar = function(bob) {
	return bob.type === "text" && bob.text === "\f";
};
var IsChar = function(bob) {
	return bob.type === CharTypeName;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/bob/char/CharData.js
var CharData = class extends RenderBase {
	constructor(parent, text, style) {
		super(parent, CharTypeName);
		this.updateTextFlag = false;
		this.style = new TextStyle(this, style);
		this.setText(text);
	}
	get autoRound() {
		return this.parent.autoRound;
	}
	get offsetX() {
		return this.style.offsetX;
	}
	set offsetX(value) {
		if (this.style) this.style.offsetX = value;
	}
	get offsetY() {
		return this.style.offsetY;
	}
	set offsetY(value) {
		if (this.style) this.style.offsetY = value;
	}
	get leftSpace() {
		return this.style.leftSpace * this.scaleX;
	}
	set leftSpace(value) {
		if (this.style) this.style.leftSpace = value;
		super.leftSpace = value;
	}
	get rightSpace() {
		return this.style.rightSpace * this.scaleX;
	}
	set rightSpace(value) {
		if (this.style) this.style.rightSpace = value;
		super.rightSpace = value;
	}
	get align() {
		return this.style.align;
	}
	set align(value) {
		if (this.style) this.style.align = value;
	}
	modifyStyle(style) {
		this.setDirty(true);
		this.style.modify(style);
		if (this.updateTextFlag) this.updateTextSize();
		return this;
	}
	modifyPorperties(o) {
		if (!o) return this;
		this.modifyStyle(o);
		super.modifyPorperties(o);
		return this;
	}
	setText(text) {
		this.setDirty(this.text != text);
		this.text = text;
		this.updateTextSize();
		return this;
	}
	updateTextSize() {
		var text = this.text;
		if (text === "\n" || text === "\f" || text === "") this.clearTextSize();
		else {
			var metrics = this.style.getTextMetrics(this.context, this.text);
			this.textWidth = metrics.width;
			var ascent, descent;
			if ("actualBoundingBoxAscent" in metrics) {
				ascent = metrics.actualBoundingBoxAscent;
				descent = metrics.actualBoundingBoxDescent;
			} else {
				ascent = 0;
				descent = 0;
			}
			this.textHeight = ascent + descent;
			this.ascent = ascent;
			this.descent = descent;
		}
		this.updateTextFlag = false;
		return this;
	}
	clearTextSize() {
		this.textWidth = 0;
		this.textHeight = 0;
		this.ascent = 0;
		this.descent = 0;
		return this;
	}
	copyTextSize(child) {
		this.textWidth = child.textWidth;
		this.textHeight = child.textHeight;
		this.ascent = child.ascent;
		this.descent = child.descent;
		return this;
	}
	get width() {
		return this.textWidth * this.scaleX;
	}
	set width(value) {
		if (this.textWidth > 0) this.scaleX = value / this.textWidth;
		else this.scaleX = 1;
	}
	get height() {
		return this.textHeight * this.scaleY;
	}
	set height(value) {
		if (this.textHeight > 0) this.scaleY = value / this.textHeight;
		else this.scaleY = 1;
	}
	get willRender() {
		if (this.textWidth === 0) return false;
		return super.willRender;
	}
	renderContent() {
		var context = this.context;
		var textStyle = this.style;
		if (textStyle.hasBackgroundColor) {
			context.fillStyle = textStyle.backgroundColor;
			var leftX = this.drawTLX + textStyle.backgroundLeftX;
			var rightX = this.drawTRX + textStyle.backgroundRightX;
			var x = leftX;
			var width = rightX - leftX + 1;
			if (width > 0) {
				var bottomY = textStyle.backgroundBottomY;
				if (bottomY == null) bottomY = this.drawBLY;
				var height = textStyle.backgroundHeight;
				if (height == null) height = bottomY - this.drawTLY;
				var y = bottomY - height;
				context.fillRect(x, y, width, height);
			}
		}
		var hasFill = textStyle.hasFill, hasStroke = textStyle.hasStroke;
		if (!hasFill && !hasStroke) return;
		textStyle.syncFont(context).syncStyle(context);
		if (hasStroke) {
			textStyle.syncShadow(context);
			context.strokeText(this.text, 0, 0);
		}
		if (hasFill) {
			textStyle.syncShadow(context);
			context.fillText(this.text, 0, 0);
		}
	}
	get drawTLX() {
		return -this.leftSpace;
	}
	get drawTLY() {
		return -this.ascent;
	}
	get drawBLX() {
		return -this.leftSpace;
	}
	get drawBLY() {
		return this.descent;
	}
	get drawTRX() {
		return this.textWidth + this.rightSpace;
	}
	get drawTRY() {
		return -this.ascent;
	}
	get drawBRX() {
		return this.textWidth + this.rightSpace;
	}
	get drawBRY() {
		return this.descent;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/CreateCharChild.js
var CreateCharChild = function(text, style) {
	if (style) this.textStyle.modify(style);
	var child = this.poolManager.allocate(CharTypeName);
	if (child === null) child = new CharData(this, text, this.textStyle);
	else child.setParent(this).setActive().modifyStyle(this.textStyle).setText(text);
	return child;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/CreateCharChildren.js
var CreateCharChildren = function(text, style) {
	if (style) this.textStyle.modify(style);
	var children = [];
	for (var i = 0, cnt = text.length; i < cnt; i++) {
		var char = text.charAt(i);
		var child = this.poolManager.allocate(CharTypeName);
		if (child === null) child = new CharData(this, char, this.textStyle);
		else child.setParent(this).setActive().modifyStyle(this.textStyle).setText(char);
		children.push(child);
	}
	return children;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/AppendText.js
var AppendText = function(text, style) {
	var children = this.createCharChildren(text, style);
	this.addChild(children);
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/SetText.js
var SetText$1 = function(text, style) {
	if (text === void 0) text = "";
	this.removeChildren();
	AppendText.call(this, text, style);
	this.dirty = true;
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/InsertText.js
var InsertText = function(index, text, style) {
	var children = this.createCharChildren(text, style);
	index = this.getCharChildIndex(index, true);
	this.addChild(children, index);
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/RemoveText.js
var RemoveText = function(index, length) {
	if (length === void 0) length = 1;
	for (var i = 0; i < length; i++) {
		var childIndex = this.getCharChildIndex(index, true);
		if (childIndex === void 0) break;
		this.removeChild(this.children[childIndex]);
	}
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/GetText.js
var GetText = function(activeOnly) {
	var text = "";
	this.forEachCharChild(function(child) {
		text += child.text;
	}, void 0, activeOnly);
	return text;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/texture/DrawFrameToCanvas.js
var CanvasPool = __webpack_exports__Display.Canvas.CanvasPool;
var TintModes$1 = __webpack_exports__TintModes;
var GetContext2D = function(canvasOrContext) {
	if (canvasOrContext && typeof canvasOrContext.drawImage === "function" && canvasOrContext.canvas) return canvasOrContext;
	if (canvasOrContext && typeof canvasOrContext.getContext === "function") return canvasOrContext.getContext("2d", { willReadFrequently: true });
	return null;
};
var DrawFrameToCanvas = function(frame, canvasOrContext, x, y, width, height, color, autoRound, tintMode) {
	if (x === void 0) x = 0;
	if (y === void 0) y = 0;
	if (width === void 0) width = frame.cutWidth;
	if (height === void 0) height = frame.cutHeight;
	if (autoRound === void 0) autoRound = false;
	if (autoRound) {
		x = Math.round(x);
		y = Math.round(y);
	}
	var context = GetContext2D(canvasOrContext);
	if (color === void 0 || color === null || typeof tintMode !== "number") context.drawImage(frame.source.image, frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight, x, y, width, height);
	else {
		var tempCanvas = CanvasPool.create(null, width, height, __webpack_exports__CANVAS, true);
		var tempContext = tempCanvas.getContext("2d", { willReadFrequently: true });
		var sourceImage = frame.source.image;
		var sourceX = frame.cutX;
		var sourceY = frame.cutY;
		var sourceWidth = frame.cutWidth;
		var sourceHeight = frame.cutHeight;
		tempContext.drawImage(sourceImage, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, width, height);
		if (tintMode === TintModes$1.FILL) {
			tempContext.globalCompositeOperation = "source-in";
			tempContext.fillStyle = color;
			tempContext.fillRect(0, 0, width, height);
		} else {
			var compositeOperation = "source-in";
			switch (tintMode) {
				case TintModes$1.MULTIPLY:
					compositeOperation = "multiply";
					break;
				case TintModes$1.ADD:
					compositeOperation = "lighter";
					break;
				case TintModes$1.SCREEN:
					compositeOperation = "screen";
					break;
				case TintModes$1.OVERLAY:
					compositeOperation = "overlay";
					break;
				case TintModes$1.HARD_LIGHT: compositeOperation = "hard-light";
			}
			if (compositeOperation === "source-in") {
				tempContext.globalCompositeOperation = "source-in";
				tempContext.fillStyle = color;
				tempContext.fillRect(0, 0, width, height);
			} else {
				tempContext.globalCompositeOperation = compositeOperation;
				tempContext.fillStyle = color;
				tempContext.fillRect(0, 0, width, height);
				tempContext.globalCompositeOperation = "destination-in";
				tempContext.drawImage(sourceImage, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, width, height);
			}
		}
		context.drawImage(tempCanvas, 0, 0, width, height, x, y, width, height);
		CanvasPool.remove(tempCanvas);
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/bob/image/ImageData.js
var TintModes = __webpack_exports__TintModes;
var ImageData = class extends RenderBase {
	constructor(parent, key, frame) {
		super(parent, ImageTypeName);
		this.setTexture(key, frame);
		this.color = void 0;
		this.tintMode = void 0;
	}
	get frameWidth() {
		return this.frameObj ? this.frameObj.cutWidth : 0;
	}
	get frameHeight() {
		return this.frameObj ? this.frameObj.cutHeight : 0;
	}
	get offsetY() {
		return -this.height;
	}
	set offsetY(value) {}
	get key() {
		return this._key;
	}
	set key(value) {
		this.setDirty(this._key != value);
		this._key = value;
	}
	get frame() {
		return this._frame;
	}
	set frame(value) {
		this.setDirty(this._frame != value);
		this._frame = value;
	}
	setTexture(key, frame) {
		this.key = key;
		this.frame = frame;
		this.frameObj = this.scene.sys.textures.getFrame(key, frame);
		return this;
	}
	get width() {
		return this.frameWidth * this.scaleX;
	}
	set width(value) {
		this.setDirty(this.width !== value);
		this.scaleX = value / this.frameWidth;
	}
	get height() {
		return this.frameHeight * this.scaleY;
	}
	set height(value) {
		this.setDirty(this.height !== value);
		this.scaleY = value / this.frameHeight;
	}
	setHeight(height, keepAspectRatio) {
		if (keepAspectRatio === void 0) keepAspectRatio = false;
		this.height = height;
		if (keepAspectRatio) this.scaleX = this.scaleY;
		return this;
	}
	setColor(color) {
		this.color = color;
		return this;
	}
	setTintMode(tintMode) {
		this.tintMode = tintMode;
		return this;
	}
	modifyPorperties(o) {
		if (o.hasOwnProperty("color")) this.setColor(o.color);
		if (o.hasOwnProperty("tintMode")) this.setTintMode(o.tintMode);
		super.modifyPorperties(o);
		return this;
	}
	renderContent() {
		var tintMode = void 0;
		if (this.color !== void 0 && this.color !== null) tintMode = this.tintMode === void 0 ? TintModes.FILL : this.tintMode;
		DrawFrameToCanvas(this.frameObj, this.context, 0, 0, this.frameWidth, this.frameHeight, this.color, false, tintMode);
	}
	get drawTLX() {
		return -this.leftSpace;
	}
	get drawTLY() {
		return 0;
	}
	get drawBLX() {
		return -this.leftSpace;
	}
	get drawBLY() {
		return this.frameHeight;
	}
	get drawTRX() {
		return this.frameWidth + this.rightSpace;
	}
	get drawTRY() {
		return 0;
	}
	get drawBRX() {
		return this.frameWidth + this.rightSpace;
	}
	get drawBRY() {
		return this.frameHeight;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/CreateImageChild.js
var CreateImageChild = function(key, frame, properties) {
	var child = this.poolManager.allocate(ImageTypeName);
	if (child === null) child = new ImageData(this, key, frame);
	else child.setParent(this).setActive().setTexture(key, frame);
	child.modifyPorperties(properties);
	return child;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/AppendImage.js
var AppendImage = function(key, frame, properties) {
	var child = this.createImageChild(key, frame, properties);
	this.addChild(child);
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/bob/drawer/Drawer.js
var Drawer = class extends RenderBase {
	constructor(parent, renderCallback, width, height) {
		super(parent, DrawerTypeName);
		this.setRenderCallback(renderCallback);
		this.setDrawerSize(width, height);
	}
	setRenderCallback(callback) {
		if (callback) this.renderContent = callback.bind(this);
		else delete this.renderContent;
		return this;
	}
	setDrawerSize(width, height) {
		if (width === true) {
			this.toLocalPosition = false;
			width = void 0;
			height = void 0;
		} else this.toLocalPosition = true;
		if (width === void 0) width = 0;
		if (height === void 0) height = width;
		this.drawerWidth = width;
		this.drawerHeight = height;
		return this;
	}
	onFree() {
		super.onFree();
		this.setRenderCallback();
	}
	get width() {
		return this.drawerWidth * this.scaleX;
	}
	set width(value) {
		this.setDirty(this.width !== value);
		this.scaleX = this.drawerWidth > 0 ? value / this.drawerWidth : 1;
	}
	get height() {
		return this.drawerHeight * this.scaleY;
	}
	set height(value) {
		this.setDirty(this.height !== value);
		this.scaleY = this.drawerHeight > 0 ? value / this.drawerHeight : 1;
	}
	get offsetY() {
		return -this.height;
	}
	set offsetY(value) {}
	get drawTLX() {
		return -this.leftSpace;
	}
	get drawTLY() {
		return 0;
	}
	get drawBLX() {
		return -this.leftSpace;
	}
	get drawBLY() {
		return this.drawerHeight;
	}
	get drawTRX() {
		return this.drawerWidth + this.rightSpace;
	}
	get drawTRY() {
		return 0;
	}
	get drawBRX() {
		return this.drawerWidth + this.rightSpace;
	}
	get drawBRY() {
		return this.drawerHeight;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/CreateDrawerChild.js
var CreateDrawerChild = function(renderCallback, width, height) {
	var child = this.poolManager.allocate(DrawerTypeName);
	if (child === null) child = new Drawer(this, renderCallback, width, height);
	else child.setParent(this).setActive().setRenderCallback(renderCallback).setDrawerSize(width, height);
	return child;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/AppendDrawer.js
var AppendDrawer = function(renderCallback, width, height) {
	var child = this.createDrawerChild(renderCallback, width, height);
	this.addChild(child);
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/bob/space/Space.js
var Space = class extends RenderBase {
	constructor(parent, width) {
		super(parent, SpaceTypeName);
		this.setSpaceWidth(width);
	}
	get width() {
		return this.spaceWidth * this.scaleX;
	}
	set width(value) {
		if (this.spaceWidth > 0) this.scaleX = value / this.spaceWidth;
		else this.scaleX = 1;
	}
	setSpaceWidth(width) {
		this.spaceWidth = width;
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/CreateSpaceChild.js
var CreateSpaceChild = function(width) {
	var child = this.poolManager.allocate(SpaceTypeName);
	if (child === null) child = new Space(this, width);
	else child.setParent(this).setActive().setSpaceWidth(width);
	return child;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/AppendSpace.js
var AppendSpace = function(width) {
	var child = this.createSpaceChild(width);
	this.addChild(child);
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/bob/command/Command.js
var Command = class extends Base {
	constructor(parent, name, callback, param, scope) {
		super(parent, CmdTypeName);
		this.setName(name).setParameter(param).setCallback(callback, scope);
	}
	setName(name) {
		this.name = name;
		return this;
	}
	setParameter(param) {
		this.param = param;
		return this;
	}
	setCallback(callback, scope) {
		this.callback = callback;
		this.scope = scope;
		return this;
	}
	exec() {
		var result;
		if (this.scope) result = this.callback.call(this.scope, this.param, this.name);
		else result = this.callback(this.param, this.name);
		return result;
	}
	onFree() {
		super.onFree();
		this.setName().setCallback().setParameter();
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/CreateCommandChild.js
var CreateCommandChild = function(name, callback, param, scope) {
	var child = this.poolManager.allocate(CmdTypeName);
	if (child === null) child = new Command(this, name, callback, param, scope);
	else child.setParent(this).setActive().setName(name).setCallback(callback, scope).setParameter(param);
	return child;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/AppendCommand.js
var AppendCommand = function(name, callback, param, scope) {
	var child = this.createCommandChild(name, callback, param, scope);
	this.addChild(child);
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/SetWrapConfig.js
var SetWrapConfig = function(config) {
	if (config === void 0) config = {};
	else if (typeof config === "object") config = DeepClone(config);
	this.wrapConfig = config;
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/wrap/CreateWrapResultData.js
var CreateWrapResultData = function(config) {
	return Object.assign({
		callback: void 0,
		start: 0,
		isLastPage: false,
		maxLines: void 0,
		padding: void 0,
		letterSpacing: void 0,
		hAlign: void 0,
		vAlign: void 0,
		children: [],
		lines: [],
		maxLineWidth: 0,
		linesHeight: 0,
		lineHeight: void 0,
		maxLineHeight: 0,
		linesWidth: 0,
		lineWidth: void 0
	}, config);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/wrap/Const.js
var WRAPMODE = {
	none: 0,
	word: 1,
	char: 2,
	character: 2,
	mix: 3
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/string/IsASCIIString.js
var RE_ASCII = /^[\x00-\x7F]+$/;
var IsASCIIString = function(s) {
	return RE_ASCII.test(s);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/wrap/runwordwrap/GetWord.js
var GetWord = function(children, startIndex, wrapMode, result) {
	if (result === void 0) result = {
		word: [],
		width: 0
	};
	result.word.length = 0;
	var isCharWrap = wrapMode === 2;
	var isMixWrap = wrapMode === 3;
	var isWordWrap = !isCharWrap && !isMixWrap;
	var endIndex = children.length;
	var currentIndex = startIndex;
	var word = result.word;
	var wordWidth = 0;
	var hasAnyASCIICharacter = false;
	while (currentIndex < endIndex) {
		var child = children[currentIndex];
		if (!child.renderable) {
			word.push(child);
			currentIndex++;
			continue;
		}
		var text = child.type === "text" ? child.text : null;
		if (text === null || text === "\n" || text === "\f") {
			if (currentIndex === startIndex) {
				word.push(child);
				wordWidth += child.outerWidth;
			}
			break;
		}
		if (isWordWrap) {
			word.push(child);
			wordWidth += child.outerWidth;
			if (text === " ") break;
			currentIndex++;
		} else if (isCharWrap) {
			word.push(child);
			wordWidth += child.outerWidth;
			break;
		} else if (isMixWrap) {
			if (!IsASCIIString(text)) {
				if (!hasAnyASCIICharacter) {
					word.push(child);
					wordWidth += child.outerWidth;
					var nextChild = children[currentIndex + 1];
					if (nextChild && nextChild.type === "text" && nextChild.text === " ") {
						word.push(nextChild);
						wordWidth += nextChild.outerWidth;
					}
					break;
				} else break;
			} else {
				word.push(child);
				wordWidth += child.outerWidth;
				if (text === " ") break;
				currentIndex++;
				hasAnyASCIICharacter = true;
			}
		}
	}
	result.width = wordWidth;
	return result;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/wrap/GetChildrenAlign.js
var GetChildrenAlign = function(children) {
	for (var i = 0, cnt = children.length; i < cnt; i++) {
		var child = children[i];
		if (child.align !== void 0) return child.align;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/wrap/OffsetChildren.js
var OffsetChildren = function(children, offsetX, offsetY) {
	if (offsetX === 0 && offsetY === 0) return;
	for (var i = 0, cnt = children.length; i < cnt; i++) {
		var child = children[i];
		if (!child.renderable) continue;
		child.x += offsetX;
		child.y += offsetY;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/wrap/runwordwrap/AlignLines.js
var AlignLines$1 = function(result, width, height) {
	var hAlign = result.hAlign, vAlign = result.vAlign, justifyPercentage = result.justifyPercentage;
	var lines = result.lines;
	var offsetX, offsetY;
	for (var li = 0, lcnt = lines.length; li < lcnt; li++) {
		var line = lines[li];
		var lineWidth = line.width, children = line.children;
		var lineHAlign = GetChildrenAlign(children);
		if (lineHAlign === void 0) lineHAlign = hAlign;
		switch (lineHAlign) {
			case 0:
			case "left":
				offsetX = 0;
				break;
			case 1:
			case "center":
				var remainderWidth = width - lineWidth;
				offsetX = remainderWidth / 2;
				break;
			case 2:
			case "right":
				var remainderWidth = width - lineWidth;
				offsetX = remainderWidth;
				break;
			case 3:
			case "justify":
			case "justify-left":
				var remainderWidth = width - lineWidth;
				var remainderPercentage = remainderWidth / width;
				if (remainderPercentage < justifyPercentage) {
					JustifyChildren(children, remainderWidth);
					offsetX = 0;
				} else offsetX = 0;
				break;
			case 4:
			case "justify-center":
				var remainderWidth = width - lineWidth;
				var remainderPercentage = remainderWidth / width;
				if (remainderPercentage < justifyPercentage) {
					JustifyChildren(children, remainderWidth);
					offsetX = 0;
				} else offsetX = remainderWidth / 2;
				break;
			case 5:
			case "justify-right":
				var remainderWidth = width - lineWidth;
				var remainderPercentage = remainderWidth / width;
				if (remainderPercentage < justifyPercentage) {
					JustifyChildren(children, remainderWidth);
					offsetX = 0;
				} else offsetX = remainderWidth;
				break;
			default: offsetX = 0;
		}
		var linesHeight = result.linesHeight;
		switch (vAlign) {
			case 1:
			case "center":
				offsetY = (height - linesHeight) / 2;
				break;
			case 2:
			case "bottom":
				offsetY = height - linesHeight;
				break;
			default: offsetY = 0;
		}
		OffsetChildren(children, offsetX, offsetY);
	}
};
var JustifyChildren = function(children, remainderWidth) {
	var offset = remainderWidth / children.length;
	for (var i = 0, cnt = children.length; i < cnt; i++) {
		var child = children[i];
		if (!child.renderable) continue;
		child.x += offset * i;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/wrap/runwordwrap/GetDefaultTextHeight.js
var GetDefaultTextHeight = function() {
	var metrics = this.defaultTextStyle.getTextMetrics(this.context, this.testString);
	var ascent, descent;
	if ("actualBoundingBoxAscent" in metrics) {
		ascent = metrics.actualBoundingBoxAscent;
		descent = metrics.actualBoundingBoxDescent;
	} else {
		ascent = 0;
		descent = 0;
	}
	Result.ascent = ascent;
	Result.descent = descent;
	Result.height = ascent + descent;
	return Result;
};
var Result = {};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/wrap/runwordwrap/RunWordWrap.js
var GetValue$8 = __webpack_exports__Utils.Objects.GetValue;
var RunWordWrap$1 = function(config) {
	var startIndex = GetValue$8(config, "start", 0);
	SetPadding$1(this.wrapPadding, GetValue$8(config, "padding", 0));
	var paddingVertical = this.padding.top + this.padding.bottom + this.wrapPadding.top + this.wrapPadding.bottom;
	var paddingHorizontal = this.padding.left + this.padding.right + this.wrapPadding.left + this.wrapPadding.right;
	var lineHeight = GetValue$8(config, "lineHeight");
	var ascent = GetValue$8(config, "ascent", lineHeight);
	var maxLines;
	if (lineHeight === void 0) {
		var useDefaultTextHeight = GetValue$8(config, "useDefaultTextHeight", false);
		maxLines = GetValue$8(config, "maxLines", 0);
		if (this.fixedHeight > 0 && !useDefaultTextHeight) {
			var innerHeight = this.fixedHeight - paddingVertical;
			if (maxLines > 0) lineHeight = innerHeight / maxLines;
			else {
				var textHeightResult = GetDefaultTextHeight.call(this);
				lineHeight = textHeightResult.height;
				ascent = textHeightResult.ascent;
				maxLines = Math.floor((innerHeight - ascent) / lineHeight);
			}
		} else {
			var textHeightResult = GetDefaultTextHeight.call(this);
			lineHeight = textHeightResult.height;
			ascent = textHeightResult.ascent;
		}
	} else if (this.fixedHeight > 0) {
		maxLines = GetValue$8(config, "maxLines");
		if (maxLines === void 0) {
			var innerHeight = this.fixedHeight - paddingVertical;
			maxLines = Math.floor(innerHeight / lineHeight);
		}
	} else maxLines = GetValue$8(config, "maxLines", 0);
	if (ascent === void 0) ascent = lineHeight;
	var showAllLines = maxLines === 0;
	var wrapMode = GetValue$8(config, "wrapMode");
	if (wrapMode === void 0) wrapMode = GetValue$8(config, "charWrap", false) ? "char" : "word";
	if (typeof wrapMode === "string") wrapMode = WRAPMODE[wrapMode];
	var wrapWidth = GetValue$8(config, "wrapWidth", void 0);
	if (wrapWidth === void 0) {
		if (this.fixedWidth > 0) wrapWidth = this.fixedWidth - paddingHorizontal;
		else {
			wrapWidth = Infinity;
			wrapMode = 0;
		}
	}
	var letterSpacing = GetValue$8(config, "letterSpacing", 0);
	var hAlign = GetValue$8(config, "hAlign", 0);
	var vAlign = GetValue$8(config, "vAlign", 0);
	var justifyPercentage = GetValue$8(config, "justifyPercentage", .25);
	var result = CreateWrapResultData({
		callback: "runWordWrap",
		start: startIndex,
		padding: this.wrapPadding,
		letterSpacing,
		maxLines,
		hAlign,
		vAlign,
		justifyPercentage,
		ascent,
		lineHeight,
		wrapWidth,
		wrapMode
	});
	var children = this.children;
	for (var i = 0, cnt = children.length; i < cnt; i++) children[i].setActive(false);
	wrapWidth += letterSpacing;
	var startX = this.padding.left + this.wrapPadding.left, startY = this.padding.top + this.wrapPadding.top + ascent, x = startX, y = startY;
	var remainderWidth = wrapWidth, childIndex = startIndex, lastChildIndex = children.length;
	var resultChildren = result.children;
	var resultLines = result.lines, lastLine = [], lastLineWidth = 0, maxLineWidth = 0;
	var wordResult;
	var isPageBreakChar = false;
	while (childIndex < lastChildIndex) {
		wordResult = GetWord(children, childIndex, wrapMode, wordResult);
		var word = wordResult.word;
		var charCnt = word.length;
		var wordWidth = wordResult.width + charCnt * letterSpacing;
		childIndex += charCnt;
		var isNewLineChar = IsNewLineChar(word[0]);
		isPageBreakChar = IsPageBreakChar(word[0]);
		var isControlChar = isNewLineChar || isPageBreakChar;
		if (remainderWidth < wordWidth || isControlChar) {
			if (isControlChar) {
				var char = word[0];
				char.setActive().setPosition(x, y);
				resultChildren.push(char);
				lastLine.push(char);
			}
			x = startX;
			y += lineHeight;
			remainderWidth = wrapWidth;
			resultLines.push({
				children: lastLine,
				width: lastLineWidth
			});
			maxLineWidth = Math.max(maxLineWidth, lastLineWidth);
			lastLineWidth = 0;
			lastLine = [];
			if (isPageBreakChar || !showAllLines && resultLines.length === maxLines) break;
			else if (isControlChar) continue;
		}
		remainderWidth -= wordWidth;
		lastLineWidth += wordWidth;
		for (var i = 0, cnt = word.length; i < cnt; i++) {
			var child = word[i];
			child.setActive();
			resultChildren.push(child);
			lastLine.push(child);
			if (child.renderable) {
				child.setPosition(x, y);
				x += child.outerWidth + letterSpacing;
			}
		}
	}
	if (lastLine.length > 0) {
		resultLines.push({
			children: lastLine,
			width: lastLineWidth
		});
		maxLineWidth = Math.max(maxLineWidth, lastLineWidth);
	}
	result.start += resultChildren.length;
	result.isLastPage = !isPageBreakChar && result.start === lastChildIndex;
	result.maxLineWidth = maxLineWidth;
	result.linesHeight = resultLines.length * lineHeight;
	var width = this.fixedWidth > 0 ? this.fixedWidth : result.maxLineWidth + paddingHorizontal;
	var height = this.fixedHeight > 0 ? this.fixedHeight : result.linesHeight + paddingVertical;
	var innerWidth = width - paddingHorizontal;
	var innerHeight = height - paddingVertical;
	AlignLines$1(result, innerWidth, innerHeight);
	this.setCanvasSize(width, height);
	for (var i = 0, cnt = resultChildren.length; i < cnt; i++) {
		var child = resultChildren[i];
		if (!child.renderable) continue;
		child.x0 = child.x;
		child.y0 = child.y;
	}
	return result;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/RunWordWrap.js
var Merge$1 = __webpack_exports__Utils.Objects.Merge;
var RunWordWrap = function(config) {
	if (config === void 0) config = {};
	return RunWordWrap$1.call(this, Merge$1(config, this.wrapConfig));
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/wrap/runverticalwrap/AlignLines.js
var AlignLines = function(result, width, height) {
	var hAlign = result.hAlign, vAlign = result.vAlign;
	var offsetX, offsetY;
	var rtl = result.rtl;
	var lines = result.lines, lineWidth = result.lineWidth, linesWidth = result.linesWidth;
	switch (hAlign) {
		case 1:
		case "center":
			offsetX = (width - linesWidth) / 2;
			break;
		case 2:
		case "right":
			offsetX = width - linesWidth;
			break;
		default: offsetX = 0;
	}
	if (rtl) offsetX += lineWidth;
	for (var li = 0, lcnt = lines.length; li < lcnt; li++) {
		var line = lines[rtl ? lcnt - li - 1 : li];
		var children = line.children;
		var lineHeight = line.height;
		var lineVAlign = GetChildrenAlign(children);
		if (lineVAlign === void 0) lineVAlign = vAlign;
		switch (lineVAlign) {
			case 1:
			case "center":
				offsetY = (height - lineHeight) / 2;
				break;
			case 2:
			case "bottom":
				offsetY = height - lineHeight;
				break;
			default: offsetY = 0;
		}
		OffsetChildren(children, offsetX, offsetY);
		offsetX += lineWidth;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/wrap/runverticalwrap/RunVerticalWrap.js
var GetValue$7 = __webpack_exports__Utils.Objects.GetValue;
var RunVerticalWrap$1 = function(config) {
	var startIndex = GetValue$7(config, "start", 0);
	SetPadding$1(this.wrapPadding, GetValue$7(config, "padding", 0));
	var paddingVertical = this.padding.top + this.padding.bottom + this.wrapPadding.top + this.wrapPadding.bottom;
	var paddingHorizontal = this.padding.left + this.padding.right + this.wrapPadding.left + this.wrapPadding.right;
	var lineWidth = GetValue$7(config, "lineWidth", void 0);
	var maxLines;
	if (lineWidth === void 0) {
		maxLines = GetValue$7(config, "maxLines", 0);
		if (this.fixedWidth > 0) {
			var innerWidth = this.fixedWidth - paddingHorizontal;
			lineWidth = innerWidth / maxLines;
		} else lineWidth = 0;
	} else if (this.fixedWidth > 0) {
		maxLines = GetValue$7(config, "maxLines", void 0);
		if (maxLines === void 0) {
			var innerWidth = this.fixedWidth - paddingHorizontal;
			maxLines = Math.floor(innerWidth / lineWidth) + 1;
		}
	} else maxLines = GetValue$7(config, "maxLines", 0);
	var showAllLines = maxLines === 0;
	var fixedCharacterHeight = GetValue$7(config, "fixedCharacterHeight", void 0);
	if (fixedCharacterHeight === void 0) {
		var charPerLine = GetValue$7(config, "charPerLine", void 0);
		if (charPerLine !== void 0) {
			var innerHeight = this.fixedHeight - paddingVertical;
			fixedCharacterHeight = Math.floor(innerHeight / charPerLine);
		}
	}
	var wrapHeight = GetValue$7(config, "wrapHeight", void 0);
	if (wrapHeight === void 0) {
		if (this.fixedHeight > 0) wrapHeight = this.fixedHeight - paddingVertical;
		else wrapHeight = Infinity;
	}
	var letterSpacing = GetValue$7(config, "letterSpacing", 0);
	var rtl = GetValue$7(config, "rtl", true);
	var hAlign = GetValue$7(config, "hAlign", rtl ? 2 : 0);
	var vAlign = GetValue$7(config, "vAlign", 0);
	var result = CreateWrapResultData({
		callback: "runVerticalWrap",
		start: startIndex,
		padding: this.wrapPadding,
		letterSpacing,
		maxLines,
		hAlign,
		vAlign,
		lineWidth,
		fixedCharacterHeight,
		wrapHeight,
		rtl
	});
	var children = this.children;
	for (var i = 0, cnt = children.length; i < cnt; i++) children[i].setActive(false);
	wrapHeight += letterSpacing;
	var startX = this.padding.left + this.wrapPadding.left, startY = this.padding.top + this.wrapPadding.top, x = startX, y = startY;
	var remainderHeight = wrapHeight, childIndex = startIndex, lastChildIndex = children.length;
	var resultChildren = result.children;
	var resultLines = result.lines, lastLine = [], lastLineHeight = 0, maxLineHeight = 0;
	while (childIndex < lastChildIndex) {
		var child = children[childIndex];
		childIndex++;
		if (!child.renderable) {
			child.setActive();
			resultChildren.push(child);
			lastLine.push(child);
			continue;
		}
		var childHeight = (fixedCharacterHeight !== void 0 ? fixedCharacterHeight : child.height) + letterSpacing;
		var isNewLineChar = IsNewLineChar(child);
		var isPageBreakChar = IsPageBreakChar(child);
		var isControlChar = isNewLineChar || isPageBreakChar;
		if (remainderHeight < childHeight || isControlChar) {
			if (isNewLineChar) {
				child.setActive().setPosition(x, y).setOrigin(.5);
				resultChildren.push(child);
				lastLine.push(child);
			}
			x = startX;
			y = startY;
			remainderHeight = wrapHeight;
			resultLines.push({
				children: lastLine,
				height: lastLineHeight
			});
			maxLineHeight = Math.max(maxLineHeight, lastLineHeight);
			lastLineHeight = 0;
			lastLine = [];
			if (isPageBreakChar || !showAllLines && resultLines.length === maxLines) break;
			else if (isControlChar) continue;
		}
		remainderHeight -= childHeight;
		lastLineHeight += childHeight;
		child.setActive().setPosition(x, y).setOrigin(.5);
		resultChildren.push(child);
		lastLine.push(child);
		y += childHeight;
	}
	if (lastLine.length > 0) {
		resultLines.push({
			children: lastLine,
			height: lastLineHeight
		});
		maxLineHeight = Math.max(maxLineHeight, lastLineHeight);
	}
	result.start += resultChildren.length;
	result.isLastPage = result.start === lastChildIndex;
	result.maxLineHeight = maxLineHeight;
	result.linesWidth = resultLines.length * lineWidth;
	var width = this.fixedWidth > 0 ? this.fixedWidth : result.linesWidth + paddingHorizontal;
	var height = this.fixedHeight > 0 ? this.fixedHeight : result.maxLineHeight + paddingVertical;
	var innerWidth = width - paddingHorizontal;
	var innerHeight = height - paddingVertical;
	AlignLines(result, innerWidth, innerHeight);
	this.setCanvasSize(width, height);
	for (var i = 0, cnt = resultChildren.length; i < cnt; i++) {
		var child = resultChildren[i];
		if (!child.renderable) continue;
		child.x0 = child.x;
		child.y0 = child.y;
	}
	return result;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/RunVerticalWrap.js
var Merge = __webpack_exports__Utils.Objects.Merge;
var RunVerticalWrap = function(config) {
	if (config === void 0) config = {};
	return RunVerticalWrap$1.call(this, Merge(config, this.wrapConfig));
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/RunWrap.js
var GetValue$6 = __webpack_exports__Utils.Objects.GetValue;
var RunWrap = function(config) {
	var wrapCallback = GetValue$6(this.wrapConfig, "callback");
	if (!wrapCallback) wrapCallback = GetValue$6(config, "callback", this.runWordWrap);
	if (typeof wrapCallback === "string") wrapCallback = this[wrapCallback];
	return wrapCallback.call(this, config);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/SetAlignMethods.js
var SetAlignMethods_default = {
	setVAlign(align) {
		this.wrapConfig.vAlign = align;
		return this;
	},
	setHAlign(align) {
		this.wrapConfig.hAlign = align;
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/SetTextOXYMethods.js
var SetTextOXYMethods_default$1 = {
	setTextOX(ox) {
		if (ox === this._textOX) return this;
		this._textOX = ox;
		return this;
	},
	setTextOY(oy) {
		if (oy === this._textOY) return this;
		this._textOY = oy;
		return this;
	},
	setTextOXY(ox, oy) {
		if (ox === this._textOX && oy === this._textOY) return;
		this._textOX = ox;
		this._textOY = oy;
		return this;
	},
	addTextOX(incX) {
		this.setTextOX(this._textOX + incX);
		return this;
	},
	addTextOY(incY) {
		this.setTextOY(this._textOY + incY);
		return this;
	},
	addTextOXY(incX, incY) {
		this.setTextOXY(this._textOX + incX, this._textOY + incY);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/RenderContent.js
var RenderContent = function() {
	this.clear();
	this.setCanvasSize(this.width, this.height);
	if (this.background.active) this.background.render();
	var child;
	for (var i = 0, cnt = this.children.length; i < cnt; i++) {
		child = this.children[i];
		if (child.active) child.render();
	}
	if (this.innerBounds.active) this.innerBounds.render();
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/ForEachChild.js
var ForEachChild = function(callback, scope, activeOnly) {
	if (activeOnly === void 0) activeOnly = true;
	var children = this.children.filter(function(child) {
		if (activeOnly && !child.active) return false;
		return true;
	});
	for (var i = 0, cnt = children.length; i < cnt; i++) {
		var child = children[i];
		var isBreak;
		if (scope) isBreak = callback.call(this, child, i, children);
		else isBreak = callback(child, i, children);
		if (isBreak) break;
	}
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/ForEachRenderableChild.js
var ForEachRenderableChild = function(callback, scope, activeOnly) {
	if (activeOnly === void 0) activeOnly = true;
	var children = this.children.filter(function(child) {
		if (activeOnly && !child.active) return false;
		if (!child.renderable || child.removed) return false;
		return true;
	});
	for (var i = 0, cnt = children.length; i < cnt; i++) {
		var child = children[i];
		var isBreak;
		if (scope) isBreak = callback.call(this, child, i, children);
		else isBreak = callback(child, i, children);
		if (isBreak) break;
	}
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/ForEachCharChild.js
var ForEachCharChild = function(callback, scope, activeOnly) {
	if (activeOnly === void 0) activeOnly = true;
	var children = this.children.filter(function(child) {
		if (activeOnly && !child.active) return false;
		if (!IsChar(child) || child.removed) return false;
		return true;
	});
	for (var i = 0, cnt = children.length; i < cnt; i++) {
		var child = children[i];
		var isBreak;
		if (scope) isBreak = callback.call(this, child, i, children);
		else isBreak = callback(child, i, children);
		if (isBreak) break;
	}
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/GetChildren.js
var GetChildren = function() {
	return this.children;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/GetActiveChildren.js
var GetAll = __webpack_exports__Utils.Array.GetAll;
var GetActiveChildren = function() {
	return GetAll(this.children, "active", true);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/GetCharChildren.js
var GetCharChildren = function(activeOnly, out) {
	if (out === void 0) out = [];
	this.forEachCharChild(function(child) {
		out.push(child);
	}, void 0, activeOnly);
	return out;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/GetLastAppendedChildren.js
var GetLastAppendedChildren = function() {
	return this.lastAppendedChildren;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/utils/transform/GetBobCenterPosition.js
var GetBobCenterPosition = function(bob, offsetX, offsetY, out) {
	if (typeof offsetX !== "number") {
		out = offsetX;
		offsetX = 0;
		offsetY = 0;
	}
	return BobPositionToCanvasPosition(bob, bob.drawCenterX + offsetX, bob.drawCenterY + offsetY, out);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/GetNearestChild.js
var GetDistance = __webpack_exports__Math.Distance.BetweenPointsSquared;
var GetNearestChild = function(canvasX, canvasY) {
	var pointA = {
		x: canvasX,
		y: canvasY
	};
	var minDistance = Infinity;
	var nearestChild = null;
	this.forEachRenderableChild(function(child) {
		var distance = GetDistance(pointA, GetBobCenterPosition(child, true));
		if (minDistance > distance) {
			minDistance = distance;
			nearestChild = child;
		}
	});
	return nearestChild;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/GetCharWorldPosition.js
var GetCharWorldPosition = function(child, offsetX, offsetY, out) {
	if (typeof child === "number") child = this.getCharChild(child, true);
	return GetBobWorldPosition(this, child, offsetX, offsetY, out);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/SetToMinSize.js
var SetToMinSize = function() {
	var children = this.children;
	var maxX = 0, maxY = 0;
	for (var i = 0, cnt = children.length; i < cnt; i++) {
		var child = children[i];
		if (!child.renderable || !child.active || !child.visible) continue;
		var x0 = child.x0 !== void 0 ? child.x0 : child.x;
		var y0 = child.y0 !== void 0 ? child.y0 : child.y;
		maxX = Math.max(maxX, x0);
		maxY = Math.max(maxY, y0);
	}
	var width = maxX + this.padding.left + this.padding.right + this.wrapPadding.left + this.wrapPadding.right;
	var height = maxY + this.padding.top + this.padding.bottom + this.wrapPadding.top + this.wrapPadding.bottom;
	if (this.width !== width || this.height !== height) {
		this.dirty = true;
		this.setCanvasSize(width, height);
	}
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/GetCharChildIndex.js
var GetCharChildIndex = function(charIndex, activeOnly) {
	if (activeOnly === void 0) activeOnly = true;
	var children = this.children;
	for (var i = 0, cnt = children.length; i < cnt; i++) {
		var child = children[i];
		if (activeOnly && !child.active) continue;
		if (IsChar(child) && !child.removed) {
			if (charIndex === 0) return i;
			else charIndex--;
		}
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/GetCharChild.js
var GetCharChild = function(charIndex, activeOnly) {
	if (activeOnly === void 0) activeOnly = true;
	var children = this.children;
	for (var i = 0, cnt = children.length; i < cnt; i++) {
		var child = children[i];
		if (activeOnly && !child.active) continue;
		if (IsChar(child) && !child.removed) {
			if (charIndex === 0) return child;
			else charIndex--;
		}
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/GetCharIndex.js
var GetCharIndex = function(childIndex, activeOnly) {
	if (typeof childIndex !== "number") {
		childIndex = this.children.indexOf(childIndex);
		if (childIndex < 0) return null;
	}
	if (activeOnly === void 0) activeOnly = true;
	var children = this.children;
	if (childIndex >= children.length) childIndex = children.length;
	var charIndex = 0;
	for (var i = 0; i < childIndex; i++) {
		var child = children[i];
		if (activeOnly && !child.active) continue;
		if (IsChar(child) && !child.removed) charIndex++;
	}
	return charIndex;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/input/SetChildrenInteractiveEnable.js
var SetChildrenInteractiveEnable = function(enable) {
	if (enable === void 0) enable = true;
	if (this.childrenInteractiveEnable !== enable) this.lastOverChild = null;
	this.childrenInteractiveEnable = enable;
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/input/GetFirstChildContains.js
var GetFirstChildContains = function(children, x, y) {
	var children = children;
	for (var i = 0, cnt = children.length; i < cnt; i++) {
		var child = children[i];
		if (!child.active || !child.renderable) continue;
		if (child.contains(x, y)) return child;
	}
	return null;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/input/SetChildrenInteractive.js
var SetChildrenInteractive = function() {
	this.on("pointerdown", OnPointerDown, this).on("pointerdown", OnPointerUp, this).on("pointermove", OnPointOverOut, this).on("pointerover", OnPointOverOut, this).on("pointerout", function(pointer, event) {
		OnPointOverOut.call(this, pointer, null, null, event);
	}, this);
	return this;
};
var OnPointerDown = function(pointer, localX, localY, event) {
	if (!this.childrenInteractiveEnable) return;
	var child = GetFirstChildContains(this.children, localX, localY);
	if (!child) return;
	this.emit("child.pointerdown", child, pointer, localX, localY, event);
};
var OnPointerUp = function(pointer, localX, localY, event) {
	if (!this.childrenInteractiveEnable) return;
	var child = GetFirstChildContains(this.children, localX, localY);
	if (!child) return;
	this.emit("child.pointerup", child, pointer, localX, localY, event);
};
var OnPointOverOut = function(pointer, localX, localY, event) {
	if (!this.childrenInteractiveEnable) return;
	if (localX === null) {
		if (this.lastOverChild !== null) {
			this.emit("child.pointerout", this.lastOverChild, pointer, localX, localY, event);
			this.lastOverChild = null;
		}
		return;
	}
	var child = GetFirstChildContains(this.children, localX, localY);
	if (child === this.lastOverChild) return;
	if (this.lastOverChild !== null) this.emit("child.pointerout", this.lastOverChild, pointer, localX, localY, event);
	if (child !== null) this.emit("child.pointerover", child, pointer, localX, localY, event);
	this.lastOverChild = child;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/input/SetInteractive.js
var GameObject = __webpack_exports__GameObjects.GameObject;
var SetInteractive = function(hitArea, hitAreaCallback, dropZone) {
	var isInteractived = !!this.input;
	GameObject.prototype.setInteractive.call(this, hitArea, hitAreaCallback, dropZone);
	if (!isInteractived) SetChildrenInteractive.call(this);
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/MoveChildMethods.js
var BringToTop = __webpack_exports__Utils.Array.BringToTop;
var SendToBack = __webpack_exports__Utils.Array.SendToBack;
var MoveUp = __webpack_exports__Utils.Array.MoveUp;
var MoveDown = __webpack_exports__Utils.Array.MoveDown;
var MoveAbove = __webpack_exports__Utils.Array.MoveAbove;
var MoveBelow = __webpack_exports__Utils.Array.MoveBelow;
var MoveChildMethods_default = {
	moveChildToFist(child) {
		SendToBack(this.children, child);
		return this;
	},
	moveChildToLast(child) {
		BringToTop(this.children, child);
		return this;
	},
	movechildUp(child) {
		MoveUp(this.children, child);
		return this;
	},
	movechildDown(child) {
		MoveDown(this.children, child);
		return this;
	},
	movechildAbove(child, baseChild) {
		MoveAbove(this.children, child, baseChild);
		return this;
	},
	movechildBelow(child, baseChild) {
		MoveBelow(this.children, child, baseChild);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/BackgroundMethods.js
var BackgroundMethods_default = {
	setBackgroundColor(color, color2, isHorizontalGradient) {
		this.background.setColor(color, color2, isHorizontalGradient);
		return this;
	},
	setBackgroundStroke(color, lineWidth) {
		this.background.setStroke(color, lineWidth);
		return this;
	},
	setBackgroundCornerRadius(radius, iteration) {
		this.background.setCornerRadius(radius, iteration);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/InnerBoundsMethods.js
var InnerBoundsMethods_default = {
	setInnerBoundsColor(color, color2, isHorizontalGradient) {
		this.innerBounds.setColor(color, color2, isHorizontalGradient);
		return this;
	},
	setInnerBoundsStroke(color, lineWidth) {
		this.innerBounds.setStroke(color, lineWidth);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/methods/Methods.js
var Methods$1 = {
	setFixedSize: SetFixedSize,
	setPadding: SetPadding,
	getPadding: GetPadding,
	modifyTextStyle: ModifyTextStyle,
	modifyDefaultTextStyle: ModifyDefaultTextStyle,
	resetTextStyle: ResetTextStyle,
	setTestString: SetTestString,
	removeChild: RemoveChild,
	removeChildren: RemoveChildren,
	popChild: PopChild,
	clearContent: ClearContent,
	addChild: AddChild,
	createCharChild: CreateCharChild,
	createCharChildren: CreateCharChildren,
	setText: SetText$1,
	appendText: AppendText,
	insertText: InsertText,
	removeText: RemoveText,
	getText: GetText,
	createImageChild: CreateImageChild,
	appendImage: AppendImage,
	createDrawerChild: CreateDrawerChild,
	appendDrawer: AppendDrawer,
	createSpaceChild: CreateSpaceChild,
	appendSpace: AppendSpace,
	createCommandChild: CreateCommandChild,
	appendCommand: AppendCommand,
	setWrapConfig: SetWrapConfig,
	runWordWrap: RunWordWrap,
	runVerticalWrap: RunVerticalWrap,
	runWrap: RunWrap,
	renderContent: RenderContent,
	forEachChild: ForEachChild,
	forEachRenderableChild: ForEachRenderableChild,
	forEachCharChild: ForEachCharChild,
	getChildren: GetChildren,
	getActiveChildren: GetActiveChildren,
	getCharChildren: GetCharChildren,
	getLastAppendedChildren: GetLastAppendedChildren,
	getNearestChild: GetNearestChild,
	getCharWorldPosition: GetCharWorldPosition,
	setToMinSize: SetToMinSize,
	getCharChildIndex: GetCharChildIndex,
	getCharChild: GetCharChild,
	getCharIndex: GetCharIndex,
	setChildrenInteractiveEnable: SetChildrenInteractiveEnable,
	setInteractive: SetInteractive
};
Object.assign(Methods$1, MoveChildMethods_default, BackgroundMethods_default, InnerBoundsMethods_default, SetAlignMethods_default, SetTextOXYMethods_default$1);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/struct/Stack.js
var Stack = class {
	constructor() {
		this.items = [];
	}
	destroy() {
		this.clear();
		this.items = void 0;
	}
	pop() {
		return this.items.length > 0 ? this.items.pop() : null;
	}
	push(l) {
		this.items.push(l);
		return this;
	}
	pushMultiple(arr) {
		this.items.push.apply(this.items, arr);
		arr.length = 0;
		return this;
	}
	clear() {
		this.items.length = 0;
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/pool.js
var pool_default = Stack;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/poolmanager/PoolManager.js
var GetFastValue = __webpack_exports__Utils.Objects.GetFastValue;
var Pools = {};
var PoolManager = class {
	constructor(config) {
		this.pools = GetFastValue(config, "pools", Pools);
	}
	free(bob) {
		if (!this.pools) return this;
		var bobType = bob.type;
		if (!this.pools.hasOwnProperty(bobType)) this.pools[bobType] = new pool_default();
		this.pools[bobType].push(bob);
		bob.onFree();
		return this;
	}
	freeMultiple(arr) {
		if (!this.pools) return this;
		for (var i = 0, cnt = arr.length; i < cnt; i++) this.free(arr[i]);
		return this;
	}
	allocate(bobType) {
		if (!this.pools || !this.pools.hasOwnProperty(bobType)) return null;
		return this.pools[bobType].pop();
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/DynamicText.js
var IsPlainObject$1 = __webpack_exports__Utils.Objects.IsPlainObject;
var GetValue$5 = __webpack_exports__Utils.Objects.GetValue;
var DynamicText = class extends Canvas {
	constructor(scene, x, y, fixedWidth, fixedHeight, resolution, config) {
		if (IsPlainObject$1(x)) {
			config = x;
			x = GetValue$5(config, "x", 0);
			y = GetValue$5(config, "y", 0);
			fixedWidth = GetValue$5(config, "width", 0);
			fixedHeight = GetValue$5(config, "height", 0);
			resolution = GetValue$5(config, "resolution", 1);
		} else if (IsPlainObject$1(fixedWidth)) {
			config = fixedWidth;
			fixedWidth = GetValue$5(config, "width", 0);
			fixedHeight = GetValue$5(config, "height", 0);
			resolution = GetValue$5(config, "resolution", 1);
		} else if (IsPlainObject$1(resolution)) {
			config = resolution;
			resolution = GetValue$5(config, "resolution", 1);
		}
		super(scene, x, y, fixedWidth === 0 ? 1 : fixedWidth, fixedHeight === 0 ? 1 : fixedHeight, resolution);
		this.type = "rexDynamicText";
		this.autoRound = true;
		this.padding = SetPadding$1();
		this.wrapPadding = SetPadding$1();
		var textStyleConfig = GetValue$5(config, "style", void 0);
		this.defaultTextStyle = new TextStyle(null, textStyleConfig);
		this.textStyle = this.defaultTextStyle.clone();
		this.setTestString(GetValue$5(config, "testString", "|MÉqgy"));
		this._textOX = 0;
		this._textOY = 0;
		this.background = new Background(this, GetValue$5(config, "background", void 0));
		this.innerBounds = new InnerBounds(this, GetValue$5(config, "innerBounds", void 0));
		this.children = [];
		this.lastAppendedChildren = [];
		this.lastOverChild = null;
		this.poolManager = new PoolManager(config);
		this.setFixedSize(fixedWidth, fixedHeight);
		this.setPadding(GetValue$5(config, "padding", 0));
		this.setWrapConfig(GetValue$5(config, "wrap", void 0));
		this.setChildrenInteractiveEnable(GetValue$5(config, "childrenInteractive", false));
		var text = GetValue$5(config, "text", void 0);
		if (text) this.setText(text);
	}
	updateTexture() {
		super.updateTexture(function() {
			this.renderContent();
		}, this);
		return this;
	}
	get text() {
		return this.getText(true);
	}
	set text(value) {
		this.setText(value);
	}
	setSize(width, height) {
		this.setFixedSize(width, height);
		return this;
	}
	get textOX() {
		return this._textOX;
	}
	set textOX(value) {
		this.setTextOX(value);
	}
	get textOY() {
		return this._textOY;
	}
	set textOY(value) {
		this.setTextOY(value);
	}
};
Object.assign(DynamicText.prototype, Methods$1);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/hiddentextedit/methods/InputTextProperties.js
var ElementProperties = {
	maxLength: ["maxLength", void 0],
	minLength: ["minLength", void 0],
	readOnly: ["readOnly", false]
};
var StyleProperties = { direction: ["direction", void 0] };
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/object/CopyProperty.js
var CopyProperty = function(from, to, key) {
	if (typeof key === "string") {
		if (from.hasOwnProperty(key)) to[key] = from[key];
	} else {
		var keys = key;
		if (Array.isArray(keys)) for (var i = 0, cnt = keys.length; i < cnt; i++) CopyProperty(from, to, keys[i]);
		else for (var key in keys) CopyProperty(from, to, key);
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/hiddentextedit/methods/CopyElementConfig.js
var CopyElementConfig = function(from) {
	if (from === void 0) from = {};
	var to = {};
	CopyProperty(from, to, "inputType");
	CopyProperty(from, to, "type");
	CopyProperty(from, to, "style");
	CopyProperty(from, to, StyleProperties);
	CopyProperty(from, to, ElementProperties);
	return to;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/hiddentextedit/methods/LastOpenedEditor.js
var LastOpenedEditor = void 0;
var SetLastOpenedEditor = function(editor) {
	if (editor === LastOpenedEditor) return;
	if (LastOpenedEditor !== void 0) LastOpenedEditor.close();
	LastOpenedEditor = editor;
};
var CloseLastOpenEditor = function(editor) {
	if (editor !== LastOpenedEditor) return;
	LastOpenedEditor = void 0;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/hiddentextedit/methods/EnterClose.js
var EnterClose = function() {
	this.close();
	this.emit("keydown-ENTER", this.parent, this);
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/gameobject/displaylist/DisplayListMethods.js
var ArrayUtils = __webpack_exports__Utils.Array;
var MoveMyDepthBelow = function(gameObject) {
	var list;
	if (gameObject.parentContainer) {
		list = gameObject.parentContainer.list;
		if (list.indexOf(this) === -1) gameObject.parentContainer.add(this);
	} else if (gameObject.displayList) {
		list = gameObject.displayList.list;
		if (list.indexOf(this) === -1) gameObject.displayList.add(this);
	}
	if (!list) return this;
	ArrayUtils.MoveBelow(list, this, gameObject);
	return this;
};
var MoveMyDepthAbove = function(gameObject) {
	var list;
	if (gameObject.parentContainer) {
		list = gameObject.parentContainer.list;
		if (list.indexOf(this) === -1) {
			if (gameObject.isRexContainerLite) gameObject.addToContainer(gameObject.parentContainer);
			else gameObject.parentContainer.add(gameObject);
		}
	} else if (gameObject.displayList) {
		list = gameObject.displayList.list;
		if (list.indexOf(this) === -1) {
			if (gameObject.isRexContainerLite) gameObject.addToLayer(gameObject.displayList);
			else gameObject.displayList.add(gameObject);
		}
	}
	if (!list) return this;
	ArrayUtils.MoveAbove(list, this, gameObject);
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/hiddentextedit/methods/OnOpen.js
var OnOpen = function() {
	this.isOpened = true;
	this.initText();
	if (this.enterCloseEnable) this.scene.input.keyboard.once("keydown-ENTER", EnterClose, this);
	this.scene.sys.events.on("postupdate", this.updateText, this);
	if (this.clickOutSideTarget) {
		MoveMyDepthAbove.call(this.clickOutSideTarget, this.parent);
		MoveMyDepthBelow.call(this.clickOutSideTarget, this.parent);
		this.clickOutSideTarget.setInteractive().on("pointerdown", this.onClickOutside, this);
	} else this.scene.input.on("pointerdown", this.onClickOutside, this);
	if (this.onOpenCallback) this.onOpenCallback(this.parent, this);
	this.emit("open", this);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/hiddentextedit/methods/RemoveElement.js
var RemoveElement = function(element) {
	if (!element) return;
	var parentElement = element.parentElement;
	if (parentElement) parentElement.removeChild(element);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/hiddentextedit/methods/OnClose.js
var OnClose = function() {
	this.isOpened = false;
	this.updateText();
	if (this.enterCloseEnable) this.scene.input.keyboard.off("keydown-ENTER", EnterClose, this);
	this.scene.sys.events.off("postupdate", this.updateText, this);
	if (this.clickOutSideTarget) this.clickOutSideTarget.disableInteractive().off("pointerdown", this.onClickOutside, this);
	else this.scene.input.off("pointerdown", this.onClickOutside, this);
	if (this.onCloseCallback) this.onCloseCallback(this.parent, this);
	RemoveElement(this.node);
	this.node = void 0;
	this.emit("close", this);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/hiddentextedit/methods/CreateElement.js
var GetValue$4 = __webpack_exports__Utils.Objects.GetValue;
var CreateElement = function(parent, config) {
	var element;
	var textType = GetValue$4(config, "inputType", void 0);
	if (textType === void 0) textType = GetValue$4(config, "type", "text");
	if (textType === "textarea") {
		element = document.createElement("textarea");
		element.style.resize = "none";
	} else {
		element = document.createElement("input");
		element.type = textType;
	}
	var style = GetValue$4(config, "style", void 0);
	var elementStyle = element.style;
	SetProperties(StyleProperties, style, elementStyle);
	elementStyle.position = "absolute";
	elementStyle.opacity = 0;
	elementStyle.pointerEvents = "none";
	elementStyle.zIndex = 0;
	elementStyle.transform = "scale(0)";
	SetProperties(ElementProperties, config, element);
	StopPropagationTouchEvents(element);
	var scaleManager = parent.scene.sys.scale;
	(scaleManager.isFullscreen ? scaleManager.fullscreenTarget : document.body).appendChild(element);
	element.addEventListener("focus", function(e) {
		OnOpen.call(parent);
	});
	element.addEventListener("blur", function(e) {
		OnClose.call(parent);
	});
	return element;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/hiddentextedit/methods/Open.js
var Open = function() {
	if (this.isOpened) return this;
	if (this.readOnly) return this;
	SetLastOpenedEditor(this);
	if (!this.node) this.node = CreateElement(this, this.nodeConfig);
	this.setFocus();
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/hiddentextedit/methods/Close.js
var Close = function() {
	if (!this.isOpened) return this;
	CloseLastOpenEditor(this);
	this.setBlur();
	return this;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/hiddentextedit/methods/Methods.js
var Methods = {
	open: Open,
	close: Close
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/hiddentextedit/HiddenTextEditBase.js
var GetValue$3 = __webpack_exports__Utils.Objects.GetValue;
var HiddenTextEditBase = class extends ComponentBase {
	constructor(gameObject, config) {
		super(gameObject);
		var textType = GetValue$3(config, "inputType", void 0);
		if (textType === void 0) textType = GetValue$3(config, "type", "text");
		this.setEnterCloseEnable(GetValue$3(config, "enterClose", textType !== "textarea"));
		var onOpen = GetValue$3(config, "onOpen", void 0);
		if (!onOpen) onOpen = GetValue$3(config, "onFocus", void 0);
		this.onOpenCallback = onOpen;
		this.clickOutSideTarget = GetValue$3(config, "clickOutSideTarget", void 0);
		var onClose = GetValue$3(config, "onClose", void 0);
		if (!onClose) onClose = GetValue$3(config, "onBlur", void 0);
		this.onCloseCallback = onClose;
		this.onUpdateCallback = GetValue$3(config, "onUpdate", void 0);
		this.isOpened = false;
		gameObject.on("pointerdown", function() {
			this.open();
		}, this).setInteractive();
		this.nodeConfig = CopyElementConfig(config);
		this.node = void 0;
	}
	destroy() {
		this.close();
		if (this.clickOutSideTarget) this.clickOutSideTarget.destroy();
		super.destroy();
	}
	onClickOutside(pointer) {
		if (!IsPointerInHitArea(this.parent, pointer)) this.close();
	}
	setEnterCloseEnable(enable) {
		if (enable === void 0) enable = true;
		this.enterCloseEnable = enable;
		return this;
	}
	initText() {}
	updateText() {}
	get text() {
		if (!this.node) return "";
		return this.node.value;
	}
	set text(value) {
		if (!this.node) return;
		this.node.value = value;
	}
	setText(value) {
		this.text = value;
		return this;
	}
	get maxLength() {
		return this.nodeConfig.maxLength;
	}
	set maxLength(value) {
		this.nodeConfig.maxLength = value;
		if (this.node) this.node.maxLength = value;
	}
	setMaxLength(value) {
		this.maxLength = value;
		return this;
	}
	get minLength() {
		return this.nodeConfig.minLength;
	}
	set minLength(value) {
		this.nodeConfig.minLength = value;
		if (this.node) this.node.minLength = value;
	}
	setMinLength(value) {
		this.minLength = value;
		return this;
	}
	get placeholder() {
		return this.node.placeholder;
	}
	set placeholder(value) {
		if (!this.node) return;
		this.node.placeholder = value;
	}
	setPlaceholder(value) {
		this.placeholder = value;
		return this;
	}
	selectText(selectionStart, selectionEnd) {
		if (!this.node) return this;
		if (selectionStart === void 0) this.node.select();
		else this.node.setSelectionRange(selectionStart, selectionEnd);
		return this;
	}
	selectAll() {
		this.selectText();
		return this;
	}
	get selectionStart() {
		if (!this.node) return 0;
		return this.node.selectionStart;
	}
	get selectionEnd() {
		if (!this.node) return 0;
		return this.node.selectionEnd;
	}
	get selectedText() {
		if (!this.node) return "";
		var node = this.node;
		return node.value.substring(node.selectionStart, node.selectionEnd);
	}
	get cursorPosition() {
		if (!this.node) return 0;
		return this.node.selectionStart;
	}
	set cursorPosition(value) {
		if (!this.node) return;
		this.node.setSelectionRange(value, value);
	}
	setCursorPosition(value) {
		if (value === void 0) value = this.text.length;
		else if (value < 0) value = this.text.length + value;
		this.cursorPosition = value;
		return this;
	}
	get tooltip() {
		if (!this.node) return "";
		return this.node.title;
	}
	set tooltip(value) {
		if (!this.node) return this;
		this.node.title = value;
	}
	setTooltip(value) {
		this.tooltip = value;
		return this;
	}
	setTextChangedCallback(callback) {
		this.onTextChanged = callback;
		return this;
	}
	get readOnly() {
		return this.nodeConfig.readOnly;
	}
	set readOnly(value) {
		this.nodeConfig.readOnly = value;
		if (this.node) this.node.readOnly = value;
	}
	setReadOnly(value) {
		if (value === void 0) value = true;
		this.readOnly = value;
		return this;
	}
	get spellCheck() {
		if (!this.node) return "";
		return this.node.spellcheck;
	}
	set spellCheck(value) {
		if (!this.node) return;
		this.node.spellcheck = value;
	}
	setSpellCheck(value) {
		this.spellCheck = value;
		return this;
	}
	get fontColor() {
		if (!this.node) return;
		return this.node.style.color;
	}
	set fontColor(value) {
		if (!this.node) return;
		this.node.style.color = value;
	}
	setFontColor(value) {
		this.fontColor = value;
		return this;
	}
	setStyle(key, value) {
		if (!this.node) return this;
		this.node.style[key] = value;
		return this;
	}
	getStyle(key) {
		if (!this.node) return;
		return this.node.style[key];
	}
	scrollToBottom() {
		if (!this.node) return this;
		this.node.scrollTop = this.node.scrollHeight;
		return this;
	}
	setEnabled(enabled) {
		if (!this.node) return this;
		if (enabled === void 0) enabled = true;
		this.node.disabled = !enabled;
		return this;
	}
	setBlur() {
		if (!this.node) return this;
		this.node.blur();
		return this;
	}
	setFocus() {
		if (!this.node) return this;
		this.node.focus();
		return this;
	}
	get isFocused() {
		return this.isOpened;
	}
};
Object.assign(HiddenTextEditBase.prototype, Methods);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/behaviors/hiddentextedit/defaultcallbacks/NumberInputUpdateCallback.js
var NumberInputUpdateCallback = function(text, textObject, hiddenInputText) {
	text = text.replace(" ", "");
	var previousText = hiddenInputText.previousText;
	if (text === previousText) return text;
	if (isNaN(text)) {
		hiddenInputText.emit("nan", text, hiddenInputText);
		text = previousText;
		var cursorPosition = hiddenInputText.cursorPosition - 1;
		hiddenInputText.setText(text);
		hiddenInputText.setCursorPosition(cursorPosition);
	} else hiddenInputText.previousText = text;
	return text;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/canvasinput/textedit/SelectRange.js
var SelectRange = function(hiddenTextEdit) {
	var textObject = hiddenTextEdit.parent;
	var selectionStart = hiddenTextEdit.isOpened ? hiddenTextEdit.selectionStart : null;
	var selectionEnd = hiddenTextEdit.isOpened ? hiddenTextEdit.selectionEnd : null;
	var prevSelectionStart = hiddenTextEdit.prevSelectionStart;
	var prevSelectionEnd = hiddenTextEdit.prevSelectionEnd;
	if (prevSelectionStart === selectionStart && prevSelectionEnd === selectionEnd) return;
	var min, max;
	if (prevSelectionStart === null) {
		min = selectionStart;
		max = selectionEnd;
	} else if (selectionStart === null) {
		min = prevSelectionStart;
		max = prevSelectionEnd;
	} else {
		min = Math.min(prevSelectionStart, selectionStart);
		max = Math.max(prevSelectionEnd, selectionEnd);
	}
	for (var i = min; i < max; i++) {
		var inPrevSelectionRange;
		if (prevSelectionStart === null) inPrevSelectionRange = false;
		else inPrevSelectionRange = i >= prevSelectionStart && i < prevSelectionEnd;
		var inSelectionRange;
		if (selectionStart === null) inSelectionRange = false;
		else inSelectionRange = i >= selectionStart && i < selectionEnd;
		if (inPrevSelectionRange === inSelectionRange) continue;
		var child = textObject.getCharChild(i);
		if (child) {
			var eventName = inPrevSelectionRange ? "rangeout" : "rangein";
			textObject.emit(eventName, child, i, textObject);
		}
	}
	hiddenTextEdit.prevSelectionStart = selectionStart;
	hiddenTextEdit.prevSelectionEnd = selectionEnd;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/dynamictext/bob/utils/ScrollToBob.js
var ScrollToBob = function(bob) {
	var textObject = bob.parent;
	var textObjectLeftX = 0, textObjectRightX = textObject.width, textObjectTopY = 0, textObjectBottomY = textObject.height;
	var childX = bob.drawX, childY = bob.drawY;
	var childLeftX = childX + bob.drawTLX, childRightX = childX + bob.drawTRX, childTopY = childY + bob.drawTLY, childBottomY = childY + bob.drawBLY;
	var dx;
	if (childLeftX < textObjectLeftX) dx = textObjectLeftX - childLeftX;
	else if (childRightX > textObjectRightX) dx = textObjectRightX - childRightX;
	else dx = 0;
	var dy;
	if (childTopY < textObjectTopY) dy = textObjectTopY - childTopY;
	else if (childBottomY > textObjectBottomY) dy = textObjectBottomY - childBottomY;
	else dy = 0;
	textObject._textOX += dx;
	textObject._textOY += dy;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/canvasinput/textedit/MoveCursor.js
var MoveCursor = function(hiddenTextEdit) {
	var textObject = hiddenTextEdit.parent;
	var text = textObject.text;
	if (hiddenTextEdit.requestCursorPosition !== null) {
		hiddenTextEdit.setCursorPosition(hiddenTextEdit.requestCursorPosition);
		hiddenTextEdit.requestCursorPosition = null;
	}
	var cursorPosition = hiddenTextEdit.cursorPosition;
	if (hiddenTextEdit.prevCursorPosition === cursorPosition) return;
	if (hiddenTextEdit.prevCursorPosition !== null) {
		if (hiddenTextEdit.prevCursorPosition > text.length) hiddenTextEdit.prevCursorPosition = null;
	}
	if (hiddenTextEdit.prevCursorPosition !== null) {
		var child = textObject.getCharChild(hiddenTextEdit.prevCursorPosition);
		if (child) {
			if (child.text === "\n") child.clearTextSize();
			textObject.emit("cursorout", child, hiddenTextEdit.prevCursorPosition, textObject);
		}
	}
	if (cursorPosition != null) {
		var child = textObject.getCharChild(cursorPosition);
		if (child) {
			if (child.text === "\n") child.copyTextSize(textObject.lastInsertCursor);
			ScrollToBob(child);
			textObject.emit("cursorin", child, cursorPosition, textObject);
		}
	}
	textObject.emit("movecursor", cursorPosition, hiddenTextEdit.prevCursorPosition, textObject);
	hiddenTextEdit.prevCursorPosition = cursorPosition;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/canvasinput/textedit/ClearSelectRange.js
var ClearSelectRange = function(hiddenTextEdit) {
	var prevSelectionStart = hiddenTextEdit.prevSelectionStart;
	if (prevSelectionStart === null) return;
	var prevSelectionEnd = hiddenTextEdit.prevSelectionEnd;
	var textObject = hiddenTextEdit.parent;
	for (var i = prevSelectionStart; i < prevSelectionEnd; i++) {
		var child = textObject.getCharChild(i);
		if (child) textObject.emit("cursorout", child, i, textObject);
	}
	hiddenTextEdit.prevSelectionStart = null;
	hiddenTextEdit.prevSelectionEnd = null;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/canvasinput/textedit/ClearCursor.js
var ClearCursor = function(hiddenTextEdit) {
	var prevCursorPosition = hiddenTextEdit.prevCursorPosition;
	if (prevCursorPosition === null) return;
	var textObject = hiddenTextEdit.parent;
	var child = textObject.getCharChild(prevCursorPosition);
	if (child) textObject.emit("cursorout", child, prevCursorPosition, textObject);
	hiddenTextEdit.prevCursorPosition = null;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/canvasinput/textedit/HiddenTextEdit.js
var GetValue$2 = __webpack_exports__Utils.Objects.GetValue;
var HiddenTextEdit = class extends HiddenTextEditBase {
	constructor(gameObject, config) {
		super(gameObject, config);
		this.setSelectAllWhenFocusEnable(GetValue$2(config, "selectAll", false));
		this.cursorMoveStartIndex = null;
		this.prevCursorPosition = null;
		this.prevSelectionStart = null;
		this.prevSelectionEnd = null;
		this.firstClickAfterOpen = false;
		this.requestCursorPosition = null;
		gameObject.on("pointerdown", function(pointer, localX, localY, event) {
			var child = gameObject.getNearestChild(localX, localY);
			var charIndex = gameObject.getCharIndex(child);
			if (!this.selectAllWhenFocus || !this.firstClickAfterOpen) this.setCursorPosition(charIndex);
			this.cursorMoveStartIndex = charIndex;
			this.firstClickAfterOpen = false;
		}, this).on("pointermove", function(pointer, localX, localY, event) {
			if (!pointer.isDown) return;
			var child = gameObject.getNearestChild(localX, localY);
			var charIndex = gameObject.getCharIndex(child);
			if (this.cursorMoveStartIndex < charIndex) this.selectText(this.cursorMoveStartIndex, charIndex + 1);
			else this.selectText(charIndex, this.cursorMoveStartIndex + 1);
		}, this);
		this.on("open", function() {
			if (this.selectAllWhenFocus) this.selectAll();
			this.firstClickAfterOpen = true;
			gameObject.emit("open");
		}, this).on("close", function() {
			gameObject.emit("close");
		}).on("keydown-ENTER", function() {
			gameObject.emit("keydown-ENTER");
		});
	}
	initText() {
		var textObject = this.parent;
		this.prevCursorPosition = null;
		this.setText(textObject.rawText);
		return this;
	}
	updateText() {
		this.updateRawText();
		this.updateDisplayText();
		this.updateCursor();
		return this;
	}
	updateRawText() {
		this.parent.updateRawText(this.text);
		return this;
	}
	updateDisplayText(text) {
		var textObject = this.parent;
		if (!text) text = this.text;
		if (this.onUpdateCallback) {
			var newText = this.onUpdateCallback(text, textObject, this);
			if (newText != null) text = newText;
		}
		if (textObject.text !== text) textObject.setText(text);
		return this;
	}
	updateCursor() {
		if (this.isOpened) {
			if (this.selectionStart !== this.selectionEnd) {
				ClearCursor(this);
				SelectRange(this);
			} else {
				ClearSelectRange(this);
				MoveCursor(this);
			}
		} else {
			ClearSelectRange(this);
			ClearCursor(this);
		}
		return this;
	}
	setNumberInput() {
		this.onUpdateCallback = NumberInputUpdateCallback;
		return this;
	}
	setSelectAllWhenFocusEnable(enable) {
		if (enable === void 0) enable = true;
		this.selectAllWhenFocus = enable;
		return this;
	}
	setRequestCursorPosition(value) {
		if (!this.isOpened) return this;
		this.requestCursorPosition = value;
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/canvasinput/textedit/CreateHiddenTextEdit.js
var GetValue$1 = __webpack_exports__Utils.Objects.GetValue;
var PropertiesList = [
	"inputType",
	"onOpen",
	"clickOutSideTarget",
	"onFocus",
	"onClose",
	"onBlur",
	"onUpdate",
	"enterClose",
	"readOnly",
	"maxLength",
	"minLength",
	"selectAll"
];
var CreateHiddenTextEdit = function(parent, parentConfig) {
	var config = GetValue$1(parentConfig, "edit");
	if (config === void 0) config = {};
	CopyProperty(parentConfig, config, PropertiesList);
	return new HiddenTextEdit(parent, config);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/object/HasValue.js
var HasValue = function(source, key) {
	if (!source || typeof source === "number") return false;
	else if (source.hasOwnProperty(key)) return true;
	else if (key.indexOf(".") !== -1) {
		var keys = key.split(".");
		var parent = source;
		for (var i = 0; i < keys.length; i++) if (parent.hasOwnProperty(keys[i])) parent = parent[keys[i]];
		else return false;
		return true;
	} else return false;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/fullwindow/fullwindowzone/FullWindowZone.js
var Zone = __webpack_exports__GameObjects.Zone;
var FullWindowRectangle = class extends Zone {
	constructor(scene) {
		super(scene, 0, 0, 2, 2);
		this.fullWindow = new FullWindow(this);
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/canvasinput/methods/InjectDefaultConfig.js
var InjectDefaultConfig = function(scene, config) {
	var isSingleLineMode = !config.textArea;
	if (!HasValue(config, "wrap.vAlign")) {
		var defaultValue = isSingleLineMode ? "center" : "top";
		SetValue(config, "wrap.vAlign", defaultValue);
	}
	if (!HasValue(config, "wrap.wrapMode")) SetValue(config, "wrap.wrapMode", "char");
	if (!HasValue(config, "wrap.maxLines")) {
		var defaultValue = isSingleLineMode ? 1 : void 0;
		SetValue(config, "wrap.maxLines", defaultValue);
	}
	if (isSingleLineMode) SetValue(config, "wrap.wrapWidth", Infinity);
	if (!HasValue(config, "wrap.useDefaultTextHeight")) SetValue(config, "wrap.useDefaultTextHeight", true);
	if (!config.edit) config.edit = {};
	if (!HasValue(config.edit, "inputType")) {
		var defaultValue = isSingleLineMode ? "text" : "textarea";
		SetValue(config.edit, "inputType", defaultValue);
	}
	if (config.clickOutSideTarget === true) {
		var clickOutSideTarget = new FullWindowRectangle(scene);
		scene.add.existing(clickOutSideTarget);
		config.clickOutSideTarget = clickOutSideTarget;
	}
	return config;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/canvasinput/methods/RegisterArrowKeysEvent.js
var RegisterArrowKeysEvent = function() {
	var keyEventManager = this.scene.input.keyboard;
	this.textEdit.on("open", function() {
		keyEventManager.on("keydown-UP", this.cursorMoveUp, this).on("keydown-DOWN", this.cursorMoveDown, this);
	}, this).on("close", function() {
		keyEventManager.off("keydown-UP", this.cursorMoveUp, this).off("keydown-DOWN", this.cursorMoveDown, this);
	}, this);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/object/IsEmpty.js
var IsEmpty = function(source) {
	for (var k in source) return false;
	return true;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/canvasinput/methods/RegisterCursorStyle.js
var RegisterCursorStyle = function(cursorStyle) {
	if (IsEmpty(cursorStyle)) return;
	this.setCursorStyle(cursorStyle).on("cursorin", function(child) {
		var cursorStyle = this.cursorStyle;
		var styleSave = GetPartialData(child.style, cursorStyle);
		if (IsKeyValueEqual(cursorStyle, styleSave)) return;
		child.styleSave = styleSave;
		child.modifyStyle(cursorStyle);
	}, this).on("cursorout", function(child) {
		if (!child.styleSave) return;
		child.modifyStyle(child.styleSave);
		child.styleSave = void 0;
	}, this);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/canvasinput/methods/RegisterRangeStyle.js
var RegisterRangeStyle = function(rangeStyle) {
	if (IsEmpty(rangeStyle)) return;
	this.setRangeStyle(rangeStyle).on("rangein", function(child) {
		var rangeStyle = this.rangeStyle;
		var styleSave = GetPartialData(child.style, rangeStyle);
		if (IsKeyValueEqual(rangeStyle, styleSave)) return;
		child.styleSave = styleSave;
		child.modifyStyle(rangeStyle);
	}, this).on("rangeout", function(child) {
		if (!child.styleSave) return;
		child.modifyStyle(child.styleSave);
		child.styleSave = void 0;
	}, this);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/canvasinput/methods/RegisterFocusStyle.js
var RegisterFocusStyle = function(focusStyle) {
	if (IsEmpty(focusStyle)) return;
	this.setFocusStyle(focusStyle).on("open", function() {
		var child = this.background;
		var focusStyle = this.focusStyle;
		var styleSave = GetPartialData(child, focusStyle);
		if (IsKeyValueEqual(focusStyle, styleSave)) return;
		child.styleSave = styleSave;
		child.modifyStyle(focusStyle);
	}, this).on("close", function() {
		var child = this.background;
		if (!child.styleSave) return;
		child.modifyStyle(child.styleSave);
		child.styleSave = void 0;
	}, this);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/canvasinput/methods/CreateInsertCursorChild.js
var CreateInsertCursorChild = function(textObject) {
	var child = textObject.createCharChild("|");
	child.text = "";
	return child;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/jsdiff/diff/base.js
function Diff() {}
Diff.prototype = {
	diff(oldString, newString, options = {}) {
		let callback = options.callback;
		if (typeof options === "function") {
			callback = options;
			options = {};
		}
		this.options = options;
		let self = this;
		function done(value) {
			if (callback) {
				setTimeout(function() {
					callback(void 0, value);
				}, 0);
				return true;
			} else return value;
		}
		oldString = this.castInput(oldString);
		newString = this.castInput(newString);
		oldString = this.removeEmpty(this.tokenize(oldString));
		newString = this.removeEmpty(this.tokenize(newString));
		let newLen = newString.length, oldLen = oldString.length;
		let editLength = 1;
		let maxEditLength = newLen + oldLen;
		if (options.maxEditLength) maxEditLength = Math.min(maxEditLength, options.maxEditLength);
		let bestPath = [{
			newPos: -1,
			components: []
		}];
		let oldPos = this.extractCommon(bestPath[0], newString, oldString, 0);
		if (bestPath[0].newPos + 1 >= newLen && oldPos + 1 >= oldLen) return done([{
			value: this.join(newString),
			count: newString.length
		}]);
		function execEditLength() {
			for (let diagonalPath = -1 * editLength; diagonalPath <= editLength; diagonalPath += 2) {
				let basePath;
				let addPath = bestPath[diagonalPath - 1], removePath = bestPath[diagonalPath + 1], oldPos = (removePath ? removePath.newPos : 0) - diagonalPath;
				if (addPath) bestPath[diagonalPath - 1] = void 0;
				let canAdd = addPath && addPath.newPos + 1 < newLen, canRemove = removePath && 0 <= oldPos && oldPos < oldLen;
				if (!canAdd && !canRemove) {
					bestPath[diagonalPath] = void 0;
					continue;
				}
				if (!canAdd || canRemove && addPath.newPos < removePath.newPos) {
					basePath = clonePath(removePath);
					self.pushComponent(basePath.components, void 0, true);
				} else {
					basePath = addPath;
					basePath.newPos++;
					self.pushComponent(basePath.components, true, void 0);
				}
				oldPos = self.extractCommon(basePath, newString, oldString, diagonalPath);
				if (basePath.newPos + 1 >= newLen && oldPos + 1 >= oldLen) return done(buildValues(self, basePath.components, newString, oldString, self.useLongestToken));
				else bestPath[diagonalPath] = basePath;
			}
			editLength++;
		}
		if (callback) (function exec() {
			setTimeout(function() {
				if (editLength > maxEditLength) return callback();
				if (!execEditLength()) exec();
			}, 0);
		})();
		else while (editLength <= maxEditLength) {
			let ret = execEditLength();
			if (ret) return ret;
		}
	},
	pushComponent(components, added, removed) {
		let last = components[components.length - 1];
		if (last && last.added === added && last.removed === removed) components[components.length - 1] = {
			count: last.count + 1,
			added,
			removed
		};
		else components.push({
			count: 1,
			added,
			removed
		});
	},
	extractCommon(basePath, newString, oldString, diagonalPath) {
		let newLen = newString.length, oldLen = oldString.length, newPos = basePath.newPos, oldPos = newPos - diagonalPath, commonCount = 0;
		while (newPos + 1 < newLen && oldPos + 1 < oldLen && this.equals(newString[newPos + 1], oldString[oldPos + 1])) {
			newPos++;
			oldPos++;
			commonCount++;
		}
		if (commonCount) basePath.components.push({ count: commonCount });
		basePath.newPos = newPos;
		return oldPos;
	},
	equals(left, right) {
		if (this.options.comparator) return this.options.comparator(left, right);
		else return left === right || this.options.ignoreCase && left.toLowerCase() === right.toLowerCase();
	},
	removeEmpty(array) {
		let ret = [];
		for (let i = 0; i < array.length; i++) if (array[i]) ret.push(array[i]);
		return ret;
	},
	castInput(value) {
		return value;
	},
	tokenize(value) {
		return value.split("");
	},
	join(chars) {
		return chars.join("");
	}
};
function buildValues(diff, components, newString, oldString, useLongestToken) {
	let componentPos = 0, componentLen = components.length, newPos = 0, oldPos = 0;
	for (; componentPos < componentLen; componentPos++) {
		let component = components[componentPos];
		if (!component.removed) {
			if (!component.added && useLongestToken) {
				let value = newString.slice(newPos, newPos + component.count);
				value = value.map(function(value, i) {
					let oldValue = oldString[oldPos + i];
					return oldValue.length > value.length ? oldValue : value;
				});
				component.value = diff.join(value);
			} else component.value = diff.join(newString.slice(newPos, newPos + component.count));
			newPos += component.count;
			if (!component.added) oldPos += component.count;
		} else {
			component.value = diff.join(oldString.slice(oldPos, oldPos + component.count));
			oldPos += component.count;
			if (componentPos && components[componentPos - 1].added) {
				let tmp = components[componentPos - 1];
				components[componentPos - 1] = components[componentPos];
				components[componentPos] = tmp;
			}
		}
	}
	let lastComponent = components[componentLen - 1];
	if (componentLen > 1 && typeof lastComponent.value === "string" && (lastComponent.added || lastComponent.removed) && diff.equals("", lastComponent.value)) {
		components[componentLen - 2].value += lastComponent.value;
		components.pop();
	}
	return components;
}
function clonePath(path) {
	return {
		newPos: path.newPos,
		components: path.components.slice(0)
	};
}
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/jsdiff/diff/character.js
var characterDiff = new Diff();
function diffChars(oldStr, newStr, options) {
	return characterDiff.diff(oldStr, newStr, options);
}
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/jsdiff/diff/word.js
var extendedWordChars = /^[a-zA-Z\u{C0}-\u{FF}\u{D8}-\u{F6}\u{F8}-\u{2C6}\u{2C8}-\u{2D7}\u{2DE}-\u{2FF}\u{1E00}-\u{1EFF}]+$/u;
var reWhitespace = /\S/;
var wordDiff = new Diff();
wordDiff.equals = function(left, right) {
	if (this.options.ignoreCase) {
		left = left.toLowerCase();
		right = right.toLowerCase();
	}
	return left === right || this.options.ignoreWhitespace && !reWhitespace.test(left) && !reWhitespace.test(right);
};
wordDiff.tokenize = function(value) {
	let tokens = value.split(/([^\S\r\n]+|[()[\]{}'"\r\n]|\b)/);
	for (let i = 0; i < tokens.length - 1; i++) if (!tokens[i + 1] && tokens[i + 2] && extendedWordChars.test(tokens[i]) && extendedWordChars.test(tokens[i + 2])) {
		tokens[i] += tokens[i + 2];
		tokens.splice(i + 1, 2);
		i--;
	}
	return tokens;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/jsdiff/diff/line.js
var lineDiff = new Diff();
lineDiff.tokenize = function(value) {
	let retLines = [], linesAndNewlines = value.split(/(\n|\r\n)/);
	if (!linesAndNewlines[linesAndNewlines.length - 1]) linesAndNewlines.pop();
	for (let i = 0; i < linesAndNewlines.length; i++) {
		let line = linesAndNewlines[i];
		if (i % 2 && !this.options.newlineIsToken) retLines[retLines.length - 1] += line;
		else {
			if (this.options.ignoreWhitespace) line = line.trim();
			retLines.push(line);
		}
	}
	return retLines;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/jsdiff/diff/sentence.js
var sentenceDiff = new Diff();
sentenceDiff.tokenize = function(value) {
	return value.split(/(\S.+?[.!?])(?=\s+|$)/);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/jsdiff/diff/css.js
var cssDiff = new Diff();
cssDiff.tokenize = function(value) {
	return value.split(/([{}:;,]|\s+)/);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/jsdiff/diff/json.js
var objectPrototypeToString = Object.prototype.toString;
var jsonDiff = new Diff();
jsonDiff.useLongestToken = true;
jsonDiff.tokenize = lineDiff.tokenize;
jsonDiff.castInput = function(value) {
	const { undefinedReplacement, stringifyReplacer = (k, v) => typeof v === "undefined" ? undefinedReplacement : v } = this.options;
	return typeof value === "string" ? value : JSON.stringify(canonicalize(value, null, null, stringifyReplacer), stringifyReplacer, "  ");
};
jsonDiff.equals = function(left, right) {
	return Diff.prototype.equals.call(jsonDiff, left.replace(/,([\r\n])/g, "$1"), right.replace(/,([\r\n])/g, "$1"));
};
function canonicalize(obj, stack, replacementStack, replacer, key) {
	stack = stack || [];
	replacementStack = replacementStack || [];
	if (replacer) obj = replacer(key, obj);
	let i = 0;
	for (; i < stack.length; i += 1) if (stack[i] === obj) return replacementStack[i];
	let canonicalizedObj;
	if ("[object Array]" === objectPrototypeToString.call(obj)) {
		stack.push(obj);
		canonicalizedObj = new Array(obj.length);
		replacementStack.push(canonicalizedObj);
		for (i = 0; i < obj.length; i += 1) canonicalizedObj[i] = canonicalize(obj[i], stack, replacementStack, replacer, key);
		stack.pop();
		replacementStack.pop();
		return canonicalizedObj;
	}
	if (obj && obj.toJSON) obj = obj.toJSON();
	if (typeof obj === "object" && obj !== null) {
		stack.push(obj);
		canonicalizedObj = {};
		replacementStack.push(canonicalizedObj);
		let sortedKeys = [], key;
		for (key in obj)
 /* istanbul ignore else */
		if (obj.hasOwnProperty(key)) sortedKeys.push(key);
		sortedKeys.sort();
		for (i = 0; i < sortedKeys.length; i += 1) {
			key = sortedKeys[i];
			canonicalizedObj[key] = canonicalize(obj[key], stack, replacementStack, replacer, key);
		}
		stack.pop();
		replacementStack.pop();
	} else canonicalizedObj = obj;
	return canonicalizedObj;
}
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/utils/jsdiff/diff/array.js
var arrayDiff = new Diff();
arrayDiff.tokenize = function(value) {
	return value.slice();
};
arrayDiff.join = arrayDiff.removeEmpty = function(value) {
	return value;
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/canvasinput/methods/SetText.js
var RemoveItem = __webpack_exports__Utils.Array.Remove;
var SetText = function(textObject, newText) {
	var text = textObject.text;
	if (newText === text) return;
	if (text == null) text = "";
	RemoveItem(textObject.children, textObject.lastInsertCursor);
	if (newText === "") textObject.removeChildren();
	else {
		var results = diffChars(text, newText);
		var charIndex = 0;
		for (var i = 0, cnt = results.length; i < cnt; i++) {
			var result = results[i];
			if (result.removed) textObject.removeText(charIndex, result.count);
			else if (result.added) {
				textObject.insertText(charIndex, result.value);
				charIndex += result.count;
			} else charIndex += result.count;
		}
	}
	textObject.children.push(textObject.lastInsertCursor);
	textObject.runWrap();
	if (textObject.isOpened && !textObject.isDisplayTextSeparated) textObject.textEdit.setText(newText);
	textObject.emit("textchange", newText, textObject);
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/canvasinput/methods/RawTextMethods.js
var RawTextMethods_default = {
	setRawText(value) {
		if (value == null) {
			this.clearRawText();
			return this;
		}
		value = value.toString();
		this._rawText = value;
		this.isDisplayTextSeparated = true;
		if (this.isOpened) this.textEdit.setText(value).updateText();
		return this;
	},
	clearRawText() {
		this._rawText = void 0;
		this.isDisplayTextSeparated = false;
		if (this.isOpened) this.textEdit.setText(this.text).updateText();
		return this;
	},
	getRawText() {
		return this.isDisplayTextSeparated ? this._rawText : this.text;
	},
	updateRawText(value) {
		if (!this.isDisplayTextSeparated) return this;
		value = value.toString();
		this._rawText = value;
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/canvasinput/methods/SetTextOXYMethods.js
var SetTextOXYMethods_default = {
	setTextOYByPercentage(percentage) {
		this.setTextOY(-this.textVisibleHeight * percentage);
		return this;
	},
	getTextOYPercentage() {
		var textVisibleHeight = this.textVisibleHeight;
		if (textVisibleHeight === 0) return 0;
		return this._textOY / -textVisibleHeight;
	},
	setTextOXByPercentage(percentage) {
		this.setTextOX(-this.textVisibleWidth * percentage);
		return this;
	},
	getTextOXPercentage() {
		var textVisibleWidth = this.textVisibleWidth;
		if (textVisibleWidth === 0) return 0;
		return this._textOX / -textVisibleWidth;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/canvasinput/methods/MoveCursorMethods.js
var Clamp = __webpack_exports__Math.Clamp;
var GetIndex = function(characterCountOfLines, position) {
	var result = {
		lineIndex: 0,
		position: 0
	};
	if (position < 0) return result;
	for (var li = 0, lcnt = characterCountOfLines.length; li < lcnt; li++) {
		var characterCount = characterCountOfLines[li];
		if (position <= characterCount) {
			result.lineIndex = li;
			break;
		}
		position -= characterCount;
	}
	result.position = position;
	return result;
};
var GetPosition = function(characterCountOfLines, index) {
	var position = 0;
	var lineIndex = index.lineIndex;
	if (lineIndex < 0) return position;
	for (var li = 0, lcnt = characterCountOfLines.length; li < lcnt; li++) {
		var characterCount = characterCountOfLines[li];
		if (lineIndex > li) position += characterCount;
		else if (lineIndex === li) position += Math.min(index.position, characterCount);
		else break;
	}
	return position;
};
var MoveCursorMethods_default = {
	cursorMoveLeft() {
		if (!this.isOpened) return this;
		var position = Clamp(this.cursorPosition - 1, 0, this.inputText.length);
		this.setCursorPosition(position);
		return this;
	},
	cursorMoveRight() {
		if (!this.isOpened) return this;
		var position = Clamp(this.cursorPosition + 1, 0, this.inputText.length);
		this.setCursorPosition(position);
		return this;
	},
	cursorMoveUp() {
		if (!this.isOpened) return this;
		var result = GetIndex(this.characterCountOfLines, this.cursorPosition);
		result.lineIndex -= 1;
		var position = Clamp(GetPosition(this.characterCountOfLines, result), 0, this.inputText.length);
		this.setCursorPosition(position);
		return this;
	},
	cursorMoveDown() {
		if (!this.isOpened) return this;
		var result = GetIndex(this.characterCountOfLines, this.cursorPosition);
		result.lineIndex += 1;
		var position = Clamp(GetPosition(this.characterCountOfLines, result), 0, this.inputText.length);
		this.setCursorPosition(position);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/plugins/gameobjects/dynamictext/canvasinput/CanvasInput.js
var IsPlainObject = __webpack_exports__Utils.Objects.IsPlainObject;
__webpack_exports__Utils.Objects.GetValue;
var CanvasInput = class extends DynamicText {
	constructor(scene, x, y, fixedWidth, fixedHeight, config) {
		if (IsPlainObject(x)) config = x;
		else if (IsPlainObject(fixedWidth)) config = fixedWidth;
		if (config === void 0) config = {};
		InjectDefaultConfig(scene, config);
		var text = config.text;
		if (text) delete config.text;
		var rawText = config.rawText;
		if (rawText) delete config.rawText;
		var focusStyle = ExtractByPrefix(config.background, "focus");
		var cursorStyle = ExtractByPrefix(config.style, "cursor");
		var rangeStyle = ExtractByPrefix(config.style, "range");
		super(scene, x, y, fixedWidth, fixedHeight, config);
		this.type = "rexCanvasInput";
		this.contentWidth = void 0;
		this.contentHeight = void 0;
		this.lineHeight = void 0;
		this.linesCount = void 0;
		this.characterCountOfLines = [];
		this._text;
		this.isDisplayTextSeparated = false;
		this._rawText = void 0;
		this.textEdit = CreateHiddenTextEdit(this, config);
		RegisterArrowKeysEvent.call(this);
		if (config.focusStyle) Object.assign(focusStyle, config.focusStyle);
		RegisterFocusStyle.call(this, focusStyle);
		if (config.cursorStyle) Object.assign(cursorStyle, config.cursorStyle);
		RegisterCursorStyle.call(this, cursorStyle);
		if (config.rangeStyle) Object.assign(rangeStyle, config.rangeStyle);
		if (IsEmpty(rangeStyle)) Object.assign(rangeStyle, cursorStyle);
		RegisterRangeStyle.call(this, rangeStyle);
		var addCharCallback = config.onAddChar;
		if (addCharCallback) this.on("addchar", addCharCallback);
		var cursorInCallback = config.onCursorIn;
		if (cursorInCallback) this.on("cursorin", cursorInCallback);
		var cursorOutCallback = config.onCursorOut;
		if (cursorOutCallback) this.on("cursorout", cursorOutCallback);
		var useCursorCallback = !config.onRangeIn && !config.onRangeOut;
		var rangeInCallback = !useCursorCallback ? config.onRangeIn : config.onCursorIn;
		if (rangeInCallback) this.on("rangein", rangeInCallback);
		var rangeOutCallback = !useCursorCallback ? config.onRangeOut : config.onCursorOut;
		if (rangeOutCallback) this.on("rangeout", rangeOutCallback);
		var moveCursorCallback = config.onMoveCursor;
		if (moveCursorCallback) this.on("movecursor", moveCursorCallback);
		this.setParseTextCallback(config.parseTextCallback);
		this.lastInsertCursor = CreateInsertCursorChild(this);
		this.setRawText(rawText);
		if (!text) text = "";
		this.setText(text);
	}
	addChild(child, index) {
		super.addChild(child, index);
		if (Array.isArray(child)) {
			var children = child;
			for (var i = 0, cnt = children.length; i < cnt; i++) {
				var child = children[i];
				if (IsChar(child)) this.emit("addchar", child, index + i, this);
			}
		} else if (IsChar(child)) this.emit("addchar", child, index, this);
		return this;
	}
	get text() {
		return this._text;
	}
	set text(value) {
		if (value == null) value = "";
		else value = value.toString();
		if (this._text === value) return;
		SetText(this, value);
		this._text = value;
	}
	get rawText() {
		return this.getRawText();
	}
	setText(text) {
		this.text = text;
		return this;
	}
	appendText(text) {
		this.setText(this.text + text);
		return this;
	}
	runWrap(config) {
		var result = super.runWrap(config);
		this.contentWidth = result.maxLineWidth;
		this.contentHeight = result.linesHeight;
		this.lineHeight = result.lineHeight;
		this.linesCount = result.lines.length;
		this.characterCountOfLines.length = 0;
		var wrapLines = result.lines;
		for (var li = 0, lcnt = wrapLines.length; li < lcnt; li++) {
			var line = wrapLines[li].children;
			var characterCount = 0;
			for (var ci = 0, ccnt = line.length; ci < ccnt; ci++) {
				var child = line[ci];
				if (child.active && !child.removed && IsChar(child)) characterCount++;
			}
			this.characterCountOfLines.push(characterCount);
		}
		return result;
	}
	setSize(width, height) {
		if (this.width === width && this.height === height) return this;
		super.setSize(width, height);
		this.runWrap();
		return this;
	}
	get displayText() {
		return this.text;
	}
	set displayText(value) {
		this.text = value;
	}
	setDisplayText(value) {
		this.displayText = value;
		return this;
	}
	get inputText() {
		return this.textEdit.text;
	}
	set inputText(value) {
		this.textEdit.text = value;
	}
	setInputText(value) {
		this.inputText = value;
		return this;
	}
	setParseTextCallback(callback) {
		if (!callback) callback = DefaultParseTextCallback;
		this.parseTextCallback = callback;
		return this;
	}
	get value() {
		return this.parseTextCallback(this.text);
	}
	set value(value) {
		this.setText(value);
	}
	getValue() {
		return this.value;
	}
	setValue(value) {
		this.value = value;
		return this;
	}
	updateEditor() {
		this.textEdit.updateText();
		return this;
	}
	get readOnly() {
		return this.textEdit.readOnly;
	}
	set readOnly(value) {
		this.textEdit.readOnly = value;
	}
	setReadOnly(value) {
		this.textEdit.setReadOnly(value);
		return this;
	}
	open(onCloseCallback) {
		if (onCloseCallback) this.textEdit.once("close", onCloseCallback);
		this.textEdit.open();
		return this;
	}
	close() {
		this.textEdit.close();
		return this;
	}
	get isOpened() {
		return this.textEdit.isOpened;
	}
	setFocusStyle(style) {
		this.focusStyle = style;
		return this;
	}
	setCursorStyle(style) {
		this.cursorStyle = style;
		return this;
	}
	setRangeStyle(style) {
		this.rangeStyle = style;
		return this;
	}
	setNumberInput() {
		this.textEdit.setNumberInput().setSelectAllWhenFocusEnable();
		this.parseTextCallback = Number;
		return this;
	}
	get maxLength() {
		return this.textEdit.maxLength;
	}
	set maxLength(value) {
		this.textEdit.maxLength = value;
	}
	setMaxLength(value) {
		this.maxLength = value;
		return this;
	}
	get minLength() {
		return this.textEdit.minLength;
	}
	set minLength(value) {
		this.textEdit.minLength = value;
	}
	setMinLength(value) {
		this.minLength = value;
		return this;
	}
	get cursorPosition() {
		return this.textEdit.cursorPosition;
	}
	set cursorPosition(value) {
		if (!this.isOpened) return;
		this.textEdit.cursorPosition = value;
		this.textEdit.requestCursorPosition = value;
	}
	setCursorPosition(value) {
		this.cursorPosition = value;
		return this;
	}
	get topTextOY() {
		return 0;
	}
	get bottomTextOY() {
		return -this.textVisibleHeight;
	}
	get leftTextOX() {
		return 0;
	}
	get rightTextOX() {
		return -this.textVisibleWidth;
	}
	get textVisibleHeight() {
		var h = this.contentHeight - this.height;
		if (h < 0) h = 0;
		return h;
	}
	get textVisibleWidth() {
		var w = this.contentWidth - this.width;
		if (w < 0) w = 0;
		return w;
	}
	set t(value) {
		this.setTextOYByPercentage(value).updateTexture();
	}
	get t() {
		return this.getTextOYPercentage();
	}
	set s(value) {
		this.setTextOXByPercentage(value).updateTexture();
	}
	get s() {
		return this.getTextOXPercentage();
	}
	updateFromEditor() {
		this.textEdit.updateDisplayText(this.rawText).updateCursor();
		return this;
	}
};
var DefaultParseTextCallback = function(text) {
	return text;
};
Object.assign(CanvasInput.prototype, SetTextOXYMethods_default, RawTextMethods_default, MoveCursorMethods_default);
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/canvasinput/CanvasInput.js
var CanvasInput_default = CanvasInput;
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/textareainput/InjectProperties.js
var InjectProperties = function(inputText) {
	Object.defineProperty(inputText, "childOY", {
		configurable: true,
		get: function() {
			return inputText.textOY;
		},
		set: function(value) {
			inputText.textOY = value;
		}
	});
	Object.defineProperty(inputText, "topChildOY", { get: function() {
		return inputText.topTextOY;
	} });
	Object.defineProperty(inputText, "bottomChildOY", { get: function() {
		return inputText.bottomTextOY;
	} });
	Object.defineProperty(inputText, "childVisibleHeight", { get: function() {
		return inputText.textVisibleHeight;
	} });
	Object.defineProperty(inputText, "childHeight", { get: function() {
		return inputText.contentHeight;
	} });
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/textareainput/SetTextMethods.js
var SetTextMethods_default = {
	setText(text) {
		this.childrenMap.child.setText(text);
		return this;
	},
	appendText(text) {
		this.setText(this.text + text);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/textareainput/ScrollMethods.js
var ScrollMethods_default = {
	scrollToLine(lineIndex) {
		this.setChildOY(-this.lineHeight * lineIndex);
		return this;
	},
	scrollToNextLine(lineCount) {
		if (lineCount === void 0) lineCount = 1;
		var lineIndex = this.lineIndex + lineCount;
		this.scrollToLine(lineIndex);
		return this;
	}
};
// ../../node_modules/.pnpm/phaser4-rex-plugins@4.2.0_graphology-types@0.24.8/node_modules/phaser4-rex-plugins/templates/ui/textareainput/TextAreaInput.js
var GetValue = __webpack_exports__Utils.Objects.GetValue;
var TextAreaInput = class extends Scrollable {
	constructor(scene, config) {
		if (config === void 0) config = {};
		var inputTextConfig = GetValue(config, "text");
		var inputText;
		if (IsGameObject(inputTextConfig)) inputText = inputTextConfig;
		else {
			if (inputTextConfig === void 0) inputTextConfig = {};
			inputTextConfig.textArea = true;
			inputText = new CanvasInput_default(scene, inputTextConfig);
			scene.add.existing(inputText);
		}
		InjectProperties(inputText);
		var expandInputTextWidth = inputTextConfig.width === void 0;
		var expandInputTextHeight = inputTextConfig.height === void 0;
		if (expandInputTextWidth) inputText.minWidth = 0;
		if (expandInputTextHeight) inputText.minHeight = 0;
		config.scrollMode = 0;
		config.type = "rexTextAreaInput";
		config.child = {
			gameObject: inputText,
			expandWidth: expandInputTextWidth,
			expandHeight: expandInputTextHeight
		};
		var spaceConfig = GetValue(config, "space", void 0);
		if (spaceConfig) spaceConfig.child = GetValue(spaceConfig, "text", 0);
		config.scroller = false;
		super(scene, config);
		this.addChildrenMap("text", inputText);
		var prevTextOY, prevContentHeight;
		inputText.on("cursorin", function() {
			var textOY = inputText.textOY, contentHeight = inputText.contentHeight;
			var isTextOYChanged = prevTextOY !== textOY;
			var isContentHeightChanged = prevContentHeight !== contentHeight;
			prevTextOY = textOY;
			prevContentHeight = contentHeight;
			if (isContentHeightChanged) this.resizeController();
			if (isTextOYChanged || isContentHeightChanged) this.t = inputText.t;
		}, this);
		inputText.on("textchange", function(text) {
			this.emit("textchange", text, this);
		}, this).on("close", function() {
			this.emit("close", this.text, this);
		}, this);
		var content = GetValue(config, "content", void 0);
		if (content) this.setText(content);
	}
	get text() {
		return this.childrenMap.child.text;
	}
	set text(value) {
		if (value == null) value = "";
		else value = value.toString();
		if (this.childrenMap.child.text === value) return;
		this.setText(value);
	}
	get lineHeight() {
		return this.childrenMap.child.lineHeight;
	}
	get lineIndex() {
		return Math.floor(-this.childOY / this.lineHeight);
	}
	get linesCount() {
		return this.childrenMap.child.linesCount;
	}
	get contentHeight() {
		return this.childrenMap.child.contentHeight;
	}
	get readOnly() {
		return this.childrenMap.child.readOnly;
	}
	set readOnly(value) {
		var inputText = this.childrenMap.child;
		inputText.readOnly = value;
	}
	setReadOnly(value) {
		this.childrenMap.child.setReadOnly(value);
		return this;
	}
	get value() {
		return this.text;
	}
	set value(value) {
		this.text = value;
	}
};
Object.assign(TextAreaInput.prototype, SetTextMethods_default, ScrollMethods_default);
// src/ui/render-scale.ts
/** What the settings ask for (`setRenderScale`). */
var requested = 1;
/** What the game draws at now: `requested` in RESIZE mode with WebGL, capped by the GPU's limits; otherwise 1. */
var scale = 1;
var installed = null;
/** The canvas's CSS size, which the renderer is told is its drawing buffer's. */
var css = {
	width: 0,
	height: 0
};
/** The GPU's largest texture, renderbuffer or viewport side. */
var maxSide = Number.POSITIVE_INFINITY;
var game = null;
/** The GPU's name as the game's own context reports it, for the hardware check (`platform/device-tier.ts`). */
var gpuName = null;
/** The GPU's WebGL renderer name, such as "Adreno (TM) 740"; null before the context exists, or under Canvas. */
function gpuRendererName() {
	return gpuName;
}
/** The multiplier the game draws at right now: device pixels per CSS pixel. */
function currentRenderScale() {
	return scale;
}
/** `value` scaled to device pixels, rounded so two boxes that meet in CSS pixels still meet. */
function scaledEdge(value, by) {
	return Math.round(value * by);
}
/** A viewport or scissor box (x, y, width, height) in device pixels, edges rounded rather than sizes. */
function scaledBox(x, y, width, height, by) {
	if (by === 1) return [
		x,
		y,
		width,
		height
	];
	const left = scaledEdge(x, by);
	const bottom = scaledEdge(y, by);
	return [
		left,
		bottom,
		scaledEdge(x + width, by) - left,
		scaledEdge(y + height, by) - bottom
	];
}
/**
* The scale a canvas of this CSS size can draw at: `wanted`, lowered so no side of the buffer (or of a full-screen
* render target) passes the GPU's largest texture, renderbuffer or viewport, and never under 1.
*/
function scaleWithinGpu(wanted, width, height, largest) {
	const longest = Math.max(width, height);
	if (wanted <= 1 || longest <= 0) return Math.max(1, wanted);
	return Math.max(1, Math.min(wanted, Math.floor(largest / longest * 100) / 100));
}
/**
* The drawing buffer a canvas of this game size needs at `scale`, or null to keep the one Phaser just set. RESIZE sets
* the buffer to the CSS size on every update, so 1x needs nothing more there. FIT sets it only when the game size
* changes, so dropping back to 1x has to shrink it here: couch mode turned off over a fixed resolution kept the 2x
* buffer and drew the game into its bottom-left quarter.
*/
function canvasBufferOf(width, height, scale, resize) {
	if (scale === 1 && resize) return null;
	return {
		width: scaledEdge(width, scale),
		height: scaledEdge(height, scale)
	};
}
/**
* Wraps a WebGL context so the renderer above it works in CSS pixels while it draws in device pixels. Idempotent per
* context. While the scale is 1 every call passes straight through.
*/
function wrapContext(gl, canvas) {
	if (installed === gl) return;
	installed = gl;
	try {
		const debug = gl.getExtension("WEBGL_debug_renderer_info");
		gpuName = String(gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
	} catch {
		gpuName = null;
	}
	const dims = gl.getParameter(gl.MAX_VIEWPORT_DIMS);
	maxSide = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), dims ? Math.min(dims[0], dims[1]) : Number.POSITIVE_INFINITY);
	const viewport = gl.viewport.bind(gl);
	const scissor = gl.scissor.bind(gl);
	const texImage2D = gl.texImage2D.bind(gl);
	const renderbufferStorage = gl.renderbufferStorage.bind(gl);
	const target = gl;
	target["viewport"] = (x, y, width, height) => viewport(...scaledBox(x, y, width, height, scale));
	target["scissor"] = (x, y, width, height) => scissor(...scaledBox(x, y, width, height, scale));
	target["texImage2D"] = (...args) => {
		if (scale !== 1 && args.length === 9 && args[8] === null) {
			args[3] = Math.max(1, Math.round(args[3] * scale));
			args[4] = Math.max(1, Math.round(args[4] * scale));
		}
		return texImage2D(...args);
	};
	target["renderbufferStorage"] = (kind, format, width, height) => renderbufferStorage(kind, format, Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
	Object.defineProperty(gl, "drawingBufferWidth", {
		configurable: true,
		get: () => scale === 1 ? canvas.width : css.width
	});
	Object.defineProperty(gl, "drawingBufferHeight", {
		configurable: true,
		get: () => scale === 1 ? canvas.height : css.height
	});
}
/**
* After the scale changes, every render target allocated at the old scale is allocated again at the new one. Pooled
* contexts are dropped; a DynamicTexture (each mask keeps one, `Filters.Mask`) resizes its framebuffer in place, and
* the mask draws into it again on its next update. The GL state cache still holds the last viewport and scissor in CSS
* pixels, which have not changed, so it forgets them and the next frame sets them again at the new scale.
*/
function reallocateRenderTargets(target) {
	const renderer = target.renderer;
	if (renderer === void 0 || installed === null) return;
	renderer.drawingContextPool?.clear();
	const textures = target.textures?.list;
	for (const texture of Object.values(textures ?? {})) {
		const context = texture.drawingContext;
		if (context?.framebuffer && !context.useCanvas) context.framebuffer.resize(context.width, context.height);
	}
	const cache = renderer.glWrapper?.state;
	if (cache?.viewport) cache.viewport = [
		-1,
		-1,
		-1,
		-1
	];
	if (cache?.scissor?.box) cache.scissor.box = [
		-1,
		-1,
		-1,
		-1
	];
}
/**
* Makes the canvas's drawing buffer follow the render scale: after Phaser sizes the canvas in RESIZE mode, the buffer
* becomes `scale` times that and the canvas keeps its CSS size.
*/
function wrapScaleManager(target, resizeMode, restorePrototype) {
	const manager = target.scale;
	const updateScale = manager.updateScale.bind(manager);
	manager.updateScale = () => {
		updateScale();
		restorePrototype();
		const canvas = manager.canvas;
		const resize = manager.scaleMode === resizeMode;
		const width = manager.gameSize.width;
		const height = manager.gameSize.height;
		const next = installed === null ? 1 : scaleWithinGpu(requested, width, height, maxSide);
		css = {
			width,
			height
		};
		if (resize) {
			canvas.style.width = next === 1 ? "" : `${width}px`;
			canvas.style.height = next === 1 ? "" : `${height}px`;
		}
		const buffer = canvasBufferOf(width, height, next, resize);
		if (buffer !== null && canvas.width !== buffer.width) canvas.width = buffer.width;
		if (buffer !== null && canvas.height !== buffer.height) canvas.height = buffer.height;
		if (next !== scale) {
			scale = next;
			reallocateRenderTargets(target);
		}
	};
}
/**
* Hooks the game's WebGL context and scale manager. Call from the game config's `preBoot`, before the renderer asks
* the canvas for its context: the context is wrapped as it is created. `resizeMode` is `Phaser.Scale.RESIZE`, passed
* in so this module never loads Phaser itself (its tests run without a window).
*/
function installRenderScale(target, initial, resizeMode) {
	game = target;
	requested = Math.max(1, initial);
	const canvasProto = HTMLCanvasElement.prototype;
	const getContext = canvasProto.getContext;
	const restorePrototype = () => {
		if (canvasProto.getContext !== getContext) canvasProto.getContext = getContext;
	};
	canvasProto.getContext = function(kind, options) {
		const context = getContext.call(this, kind, options);
		if (context !== null && (kind === "webgl" || kind === "webgl2" || kind === "experimental-webgl")) {
			restorePrototype();
			wrapContext(context, this);
		}
		return context;
	};
	wrapScaleManager(target, resizeMode, restorePrototype);
	target.events.once("ready", restorePrototype);
}
/** Changes the render scale on a running game: the canvas, every render target, and the next frame. */
function setRenderScale(next) {
	requested = Math.max(1, next);
	if (game === null) return;
	const manager = game.scale;
	const before = scale;
	manager.updateScale();
	if (scale !== before) game.renderer?.resize?.(manager.gameSize.width, manager.gameSize.height);
}
// src/ui/scissor-clip.ts
/** Phaser's Graphics command codes (`gameobjects/graphics/Commands.js`) the rectangle check reads. */
var FILL_RECT = 3;
var LINE_STYLE = 6;
var FILL_STYLE = 7;
/**
* The one rectangle a Graphics command buffer fills, or null when it draws anything else (a second rectangle, a
* circle, a path, a stroke, a transform). Style changes draw nothing: `make.graphics` starts every buffer with its
* default line and fill style.
*/
function singleFillRect(commands) {
	let rect = null;
	let index = 0;
	while (index < commands.length) {
		const command = commands[index];
		if (command === LINE_STYLE) index += 4;
		else if (command === FILL_STYLE) index += 3;
		else if (command === FILL_RECT && rect === null) {
			const [x, y, width, height] = commands.slice(index + 1, index + 5);
			if (![
				x,
				y,
				width,
				height
			].every((value) => typeof value === "number" && Number.isFinite(value))) return null;
			rect = {
				x,
				y,
				width,
				height
			};
			index += 5;
		} else return null;
	}
	return rect;
}
/** `rect` through `matrix`, or null when the matrix rotates or skews it off the axes. */
function transformedRect(rect, matrix) {
	if (matrix.b !== 0 || matrix.c !== 0) return null;
	const x1 = matrix.a * rect.x + matrix.tx;
	const x2 = matrix.a * (rect.x + rect.width) + matrix.tx;
	const y1 = matrix.d * rect.y + matrix.ty;
	const y2 = matrix.d * (rect.y + rect.height) + matrix.ty;
	return {
		x: Math.min(x1, x2),
		y: Math.min(y1, y2),
		width: Math.abs(x2 - x1),
		height: Math.abs(y2 - y1)
	};
}
/** Where two rectangles overlap; zero-sized when they don't. */
function intersectRects(a, b) {
	const left = Math.max(a.x, b.x);
	const top = Math.max(a.y, b.y);
	const right = Math.min(a.x + a.width, b.x + b.width);
	const bottom = Math.min(a.y + a.height, b.y + b.height);
	return {
		x: left,
		y: top,
		width: Math.max(0, right - left),
		height: Math.max(0, bottom - top)
	};
}
/** `rect`'s edges moved onto the device-pixel grid at `scale`, so a clip lands where a mask's edge used to. */
function snapRect(rect, scale) {
	const snap = (value) => Math.round(value * scale) / scale;
	const left = snap(rect.x);
	const top = snap(rect.y);
	return {
		x: left,
		y: top,
		width: snap(rect.x + rect.width) - left,
		height: snap(rect.y + rect.height) - top
	};
}
/**
* A scissor box as a drawing context stores it (GL's bottom-left origin) turned back into a top-left rectangle in a
* context `height` tall.
*/
function topLeftOfScissor(box, height) {
	const [x = 0, y = 0, width = 0, height_ = 0] = box;
	return {
		x,
		y: height - y - height_,
		width,
		height: height_
	};
}
/**
* The scissor rectangle for `gameObject` in `context`'s own top-left coordinates, or null when the Mask filter has to
* do the clipping.
*/
function scissorFor(gameObject, context) {
	const mask = gameObject.mask;
	const shape = mask?.maskGameObject;
	if (!mask || mask.invert || !shape || shape.type !== "Graphics" || !shape.commandBuffer) return null;
	const local = singleFillRect(shape.commandBuffer);
	if (local === null || !shape.getWorldTransformMatrix) return null;
	const world = transformedRect(local, shape.getWorldTransformMatrix());
	const camera = context.camera;
	if (world === null || camera === null || camera.isObjectInversion) return null;
	if (camera.zoom !== 1 || (camera.rotation ?? 0) !== 0 || camera.scrollX !== 0 || camera.scrollY !== 0) return null;
	const onCanvas = context.state.bindings?.framebuffer == null;
	const offsetX = onCanvas ? camera.x : 0;
	const offsetY = onCanvas ? camera.y : 0;
	let rect = {
		...world,
		x: world.x + offsetX,
		y: world.y + offsetY
	};
	const scissor = context.state.scissor;
	if (scissor.enable) rect = intersectRects(rect, topLeftOfScissor(scissor.box, context.height));
	return snapRect(rect, currentRenderScale());
}
var clipStep = (renderer, gameObject, context, parentMatrix, renderStep, displayList, index) => {
	const mask = gameObject.mask;
	const rect = mask ? scissorFor(gameObject, context) : null;
	if (mask) mask.active = rect === null;
	if (rect === null) {
		gameObject.renderWebGLStep(renderer, gameObject, context, parentMatrix, renderStep + 1, displayList, index);
		return;
	}
	if (rect.width <= 0 || rect.height <= 0) return;
	const clipped = context.getClone();
	clipped.setScissorEnable(true);
	clipped.setScissorBox(rect.x, rect.y, rect.width, rect.height);
	clipped.use();
	gameObject.renderWebGLStep(renderer, gameObject, clipped, parentMatrix, renderStep + 1, displayList, index);
	renderer.renderNodes.finishBatch();
};
/** Runs the scissor check ahead of `gameObject`'s Mask filter. Idempotent; WebGL only (Canvas has no render steps). */
function addScissorClip(gameObject) {
	const target = gameObject;
	if (!target.addRenderStep || target._renderSteps?.includes(clipStep)) return;
	target.addRenderStep(clipStep, 0);
}
/** Takes the scissor check off again, with the mask. */
function removeScissorClip(gameObject) {
	const steps = gameObject._renderSteps;
	const at = steps?.indexOf(clipStep) ?? -1;
	if (at >= 0) steps.splice(at, 1);
}
// src/ui/rex.ts
/**
* Clips `gameObject` to `maskGameObject`'s shape, in both renderers.
*
* **Why this exists rather than `gameObject.setMask(shape.createGeometryMask())`:**
* that call is a silent no-op under WebGL in Phaser 4 — `Components.Mask#setMask`
* only logs "This method is not supported in WebGL. Create a Mask filter
* instead." and does nothing (`GeometryMask` became Canvas-only in v4; see the
* v4.0 migration guide). The app runs WebGL (PLAN.md Phase 4, "Use the WebGL
* renderer"), so anything masked that way never actually clips — every row a
* `McVirtualList` draws rendered over whatever the scene drew before or after
* it, unclipped, which read as "rows overlap everything above and below the
* list."
*
* rexUI's own `SetMask` (`plugins/utils/mask/MaskMethods.js`) already branches
* on render mode — a WebGL filter mask or a Canvas `GeometryMask` — and our
* rexUI scroll panels (`McScrollPanel`'s `TextArea`) already clip correctly
* through it, so this is the same helper, not a new one.
*
* `maskType: "world"` matches the external/world filter context, so the mask
* shape's coordinates stay in world space — the same space `#layoutTrack`
* (and every other caller) already draws the mask rect in.
*/
/**
* `invert: true` shows `gameObject` everywhere *outside* `maskGameObject`'s shape instead of inside it — the comic
* reader's "rest of the page dimmed, one panel lit" effect draws as a single full-page dark overlay inverse-masked
* to the current panel's rect, rather than four hand-fitted strip rectangles around it.
*/
function setMask(gameObject, maskGameObject, maskType = "world", invert = false) {
	SetMask(gameObject, maskGameObject, invert, maskType);
	addScissorClip(gameObject);
}
function clearMask(gameObject) {
	removeScissorClip(gameObject);
	ClearMask(gameObject);
}
/** What `rexUI.add.inputText(config)` did. Its element is the app's only DOM. */
function addInputText(scene, config) {
	const gameObject = new InputText_default(scene, config);
	scene.add.existing(gameObject);
	return gameObject;
}
// src/ui/widgets.ts
/**
* The `Mc*` widget layer.
*
* Scenes never draw a rectangle or reach for rexUI directly (PLAN.md Phase 4):
* they build widgets, and these widgets implement the design system's state
* matrix through `skin`. Keeping scenes on the wrappers is what leaves the
* toolkit swappable — PhaserJSX was set aside as a later candidate precisely
* because this seam exists.
*
* Depth here is border weight and ground swaps only: there is no shadow in the
* system except the red selection ring, which `McSelectionRing` owns.
*/
/** Draws a rect with the design's border model into an existing Graphics. */
function paintPanel(g, rect, kind, state) {
	const s = skin(kind, state);
	g.fillStyle(s.fill, s.fillAlpha);
	g.fillRect(rect.x, rect.y, rect.width, rect.height);
	g.lineStyle(s.strokeWidth, s.stroke, s.fillAlpha);
	if (s.dashed) dashedRect(g, rect, s.strokeWidth);
	else g.strokeRect(rect.x, rect.y, rect.width, rect.height);
}
/** A dashed outline: the system's mark for a slot that isn't filled yet. */
/** Defaults to the "quiet" skin's own ink stroke (the design system's ordinary "slot not filled" mark); a caller with something more specific to say — the active-but-still-empty seat card's red "SEAT N · PICKING" border (`scenes/seats.ts`) — passes its own color instead. */
function dashedRect(g, rect, width, color = skin("quiet", "rest").stroke) {
	const step = border.dashSegment + border.dashGap;
	const line = (x1, y1, x2, y2) => {
		const length = Math.hypot(x2 - x1, y2 - y1);
		const dx = (x2 - x1) / length;
		const dy = (y2 - y1) / length;
		for (let at = 0; at < length; at += step) {
			const end = Math.min(at + border.dashSegment, length);
			g.lineBetween(x1 + dx * at, y1 + dy * at, x1 + dx * end, y1 + dy * end);
		}
	};
	g.lineStyle(width, color, 1);
	line(rect.x, rect.y, rect.x + rect.width, rect.y);
	line(rect.x + rect.width, rect.y, rect.x + rect.width, rect.y + rect.height);
	line(rect.x + rect.width, rect.y + rect.height, rect.x, rect.y + rect.height);
	line(rect.x, rect.y + rect.height, rect.x, rect.y);
}
/**
* 45° hatching clipped to `rect` — the design's "why this is gone" texture
* (Components.dc.html section 05: a status hatches the control it cancels,
* and Tough hatches the HP bar as armor). Lines of `x + y = k`, each clipped
* to the rect by hand, because a Graphics object has no clip of its own.
*/
function hatchRect(g, rect, color, alpha, spacing = 8, thickness = 3) {
	const { x, y, width, height } = rect;
	if (width <= 0 || height <= 0) return;
	g.lineStyle(thickness, color, alpha);
	for (let k = spacing / 2; k < width + height; k += spacing) {
		const startX = Math.max(0, k - height);
		const endX = Math.min(width, k);
		if (endX <= startX) continue;
		g.lineBetween(x + startX, y + (k - startX), x + endX, y + (k - endX));
	}
}
/**
* The threat meter, painted into `meter`: the board's scheme panel and the "choose a target" tiles both draw it
* here, so they cannot drift apart. Drawn against `meterMax`, not `target`: a side scheme has no threshold but still
* has somewhere it started from, and a bar that empties as it is thwarted says more than a bare number beside a main
* scheme that has one. `projected` (below `threat`) hatches the part an effect would remove, the same texture guided
* mode's thwart preview uses, and the count reads "threat → projected". `style` (the Threat bar setting,
* `Settings.threatMeterStyle`) says how the count is shown; `view/threat-meter-layout.ts` places the parts. The count is
* also placed here (centered on its spot), so a caller only creates `meterText` with origin 0.5.
*/
function paintThreatMeter(mg, meterText, meter, scheme, threat, alpha = 1, projected = null, maxFontSize = typeRole.threatCount.size, style = "box", tallGrowth) {
	const dim = alpha;
	const { bar, countMaxWidth } = threatMeterLayout(meter, style, 0, tallGrowth);
	mg.clear();
	mg.fillStyle(surface.parchment.hex, dim).fillRect(bar.x, bar.y, bar.width, bar.height);
	const previewed = projected !== null && projected < threat;
	if (scheme.meterMax && scheme.meterMax > 0) {
		const ratio = (value) => Math.min(1, Math.max(0, value) / scheme.meterMax);
		const solidWidth = bar.width * ratio(previewed ? projected : threat);
		const fill = scheme.playerScheme ? threatMeter.playerFill.hex : threatMeter.fill.hex;
		mg.fillStyle(fill, dim).fillRect(bar.x, bar.y, solidWidth, bar.height);
		if (previewed) hatchRect(mg, {
			x: bar.x + solidWidth,
			y: bar.y,
			width: bar.width * ratio(threat) - solidWidth,
			height: bar.height
		}, fill, dim, 6, 3);
	}
	mg.lineStyle(2, surface.ink.hex, dim).strokeRect(bar.x, bar.y, bar.width, bar.height);
	const shown = Math.round(threat);
	const reading = previewed ? `${shown} → ${Math.round(projected)}` : `${shown}`;
	const word = style === "beside" ? "" : " THREAT";
	meterText.setText(scheme.target === null ? scheme.targetDashed ? `${reading} / —${word}` : `${reading}${word}` : `${reading} / ${scheme.target}${word}`);
	const face = fontFamilyOf(typeRole.threatCount);
	if (meterText.style.fontFamily !== face) meterText.setFontFamily(face).setFontStyle(`${typeRole.threatCount.weight}`);
	meterText.setLetterSpacing(typeRole.threatCount.letterSpacing);
	const inkColor = meterText.getData("threatInk") ?? String(meterText.style.color);
	if (meterText.getData("threatInk") === void 0) meterText.setData("threatInk", inkColor);
	const color = style === "outline" ? cssOf(16777215, dim) : inkColor;
	const stroke = style === "outline" ? 3 : 0;
	if (meterText.style.color !== color) meterText.setColor(color);
	if (meterText.style.strokeThickness !== stroke) meterText.setStroke(cssOf(surface.ink.hex, dim), stroke);
	fitText(meterText, countMaxWidth, maxFontSize);
	const layout = threatMeterLayout(meter, style, meterText.width + 10, tallGrowth);
	meterText.setPosition(layout.countCenter.x, layout.countCenter.y);
	const box = layout.countBox;
	if (box) {
		mg.fillStyle(surface.parchment.hex, dim).fillRect(box.x, box.y, box.width, box.height);
		mg.lineStyle(layout.chip ? 1 : 2, surface.ink.hex, dim).strokeRect(box.x, box.y, box.width, box.height);
	}
}
/**
* A whole row as one press target (a settings row: pressing its words flips its switch, not only the ON/OFF chip).
* Create it BEFORE the row's own button, so the button, drawn above it, still takes presses on itself. Honors a
* scroll region's `clip` and `suppressClick` exactly as `McButton` does, and the same tap-slop press rule.
*/
function addRowTapZone(scene, rect, options) {
	const press = new PressArm();
	const zone = scene.add.zone(rect.x, rect.y, rect.width, rect.height).setOrigin(0, 0).setInteractive({ useHandCursor: options.enabled !== false });
	zone.on("pointerdown", (pointer) => {
		if (pointer.wasTouch) press.down(pointer.x, pointer.y);
		else press.down();
	});
	zone.on("pointerout", () => press.cancel());
	const fire = (pointer) => {
		if (options.enabled === false || options.suppressClick?.()) return;
		const clip = options.clip?.() ?? null;
		if (clip && !pointInRect(pointer.x, pointer.y, clip)) return;
		noteTapFired(scene, pointer);
		options.onClick();
	};
	zone.on("pointerup", (pointer) => {
		if (press.up(pointer.x, pointer.y)) fire(pointer);
	});
	registerTap(scene, zone, () => tapId("row", rect), fire);
	return zone;
}
/**
* A button. Hover swaps ground and ink; it never moves or scales, per the
* design system. An unavailable button stays exactly where it is and drops to
* 40% ink rather than disappearing.
*/
var McButton = class {
	container;
	#graphics;
	#label;
	#value;
	#zone;
	#scene;
	#options;
	#hovered = false;
	#labelShift = 0;
	/** The state `underlay` shows, when this button has one. */
	#underlaid;
	/**
	* A click needs a pointer-down *and* a pointer-up, both seen by this
	* button (`view/press-arm.ts`). Without this, a button that appears mid-
	* gesture — the Inspect sheet's primary button, drawn under the pointer
	* that opened the sheet via a right-click or a press-and-hold — fires on
	* that same gesture's release, which can play a card the player only meant
	* to inspect.
	*/
	#press = new PressArm();
	/** Ends the current touch's hover, while one is being watched (`#watchTouchHover`). */
	#endTouchHover = null;
	constructor(scene, options) {
		this.#scene = scene;
		this.#options = options;
		const { rect } = options;
		this.#underlaid = options.underlay ? this.state : null;
		if (options.underlay) paintPanel(options.underlay, rect, options.kind, this.state);
		this.#graphics = scene.add.graphics();
		this.#label = scene.add.text(0, 0, caseOf(options.type, options.label), textStyle(options.type, 0)).setOrigin(.5, .5);
		this.#value = options.value ? scene.add.text(0, 0, options.value, textStyle(options.type, 0)).setOrigin(1, .5) : null;
		const press = options.hit ?? rect;
		this.#zone = scene.add.zone(press.x, press.y, press.width, press.height).setOrigin(0, 0).setInteractive({ useHandCursor: true });
		this.#zone.on("pointerover", (pointer) => {
			this.#hovered = true;
			this.redraw();
			this.#options.onHover?.(true);
			if (pointer.wasTouch) this.#watchTouchHover(scene, pointer);
		});
		this.#zone.on("pointerdown", (pointer) => {
			if (pointer.wasTouch) this.#press.down(pointer.x, pointer.y);
			else this.#press.down();
		});
		this.#zone.on("pointerout", () => {
			this.#hovered = false;
			this.#press.cancel();
			this.redraw();
			this.#options.onHover?.(false);
		});
		this.#zone.on("pointerup", (pointer) => this.#release(pointer));
		this.container = scene.add.container(0, 0, [
			this.#graphics,
			this.#label,
			...this.#value ? [this.#value] : [],
			this.#zone
		]);
		this.container.once(__webpack_exports__default.GameObjects.Events.DESTROY, () => this.#endTouchHover?.(false));
		registerTap(scene, this.#zone, () => tapId("btn", this.#options.rect, this.#options.label), (pointer) => this.#fire(pointer));
		this.redraw();
	}
	/** A pointer-up on this button: a click if this button saw the press. */
	#release(pointer) {
		if (!this.#press.up(pointer.x, pointer.y)) return;
		this.#fire(pointer);
	}
	/** The press is a tap on this button (seen by it, or completed by the tap router): run it if it is available. */
	#fire(pointer) {
		if (this.#options.enabled === false) {
			this.#options.onUnavailablePress?.();
			return;
		}
		if (this.#options.suppressClick?.()) return;
		const clip = this.#options.clip?.() ?? null;
		if (clip && !pointInRect(pointer.x, pointer.y, clip)) return;
		noteTapFired(this.#scene, pointer);
		this.#options.onClick();
	}
	/**
	* A touch has no hover: the highlight a finger's press shows is dropped once that finger lifts or moves past the
	* tap slop. A swipe that starts on a button inside a scrolling list otherwise left it highlighted for the whole
	* drag, carried along with the rows (the list disables its rows' input mid-drag, so no `pointerout` ever came),
	* and a lifted finger left its last button highlighted too.
	*/
	#watchTouchHover(scene, pointer) {
		this.#endTouchHover?.();
		const input = scene.input;
		const from = {
			x: pointer.x,
			y: pointer.y
		};
		const onMove = (moved) => {
			if (moved.id === pointer.id && !withinTapSlop(from, moved)) end();
		};
		const onUp = () => end();
		const end = (redraw = true) => {
			input.off(__webpack_exports__default.Input.Events.POINTER_MOVE, onMove);
			input.off(__webpack_exports__default.Input.Events.POINTER_UP, onUp);
			input.off(__webpack_exports__default.Input.Events.POINTER_UP_OUTSIDE, onUp);
			this.#endTouchHover = null;
			if (!redraw || !this.#hovered || !this.container.active) return;
			this.#hovered = false;
			this.redraw();
			this.#options.onHover?.(false);
		};
		input.on(__webpack_exports__default.Input.Events.POINTER_MOVE, onMove);
		input.on(__webpack_exports__default.Input.Events.POINTER_UP, onUp);
		input.on(__webpack_exports__default.Input.Events.POINTER_UP_OUTSIDE, onUp);
		this.#endTouchHover = end;
	}
	/** The minimum height a control of this kind may be drawn at. */
	static minHeight(kind) {
		return kind === "primary" ? hit.primary : hit.target;
	}
	update(options) {
		this.#options = {
			...this.#options,
			...options
		};
		const { rect, hit } = this.#options;
		const press = hit ?? rect;
		this.#zone.setPosition(press.x, press.y).setSize(press.width, press.height);
		this.#zone.input?.hitArea.setSize(press.width, press.height);
		this.redraw();
	}
	get state() {
		if (this.#options.enabled === false) return "unavailable";
		if (this.#options.selected) return "selected";
		return this.#hovered ? "hover" : "rest";
	}
	get reason() {
		return this.#options.enabled === false ? this.#options.reason ?? null : null;
	}
	/** Where the button is drawn, for a glyph hint that sits inside it (`ui/glyph-hints.ts`). */
	get rect() {
		return this.#options.rect;
	}
	/**
	* Where the label really is, before any `nudgeLabel`: its center, drawn width (after fitting), and the room the
	* button leaves on either side (`labelInset` at the left, the value text's 40px at the right). A glyph hint reads
	* this rather than assuming a centered label.
	*/
	get labelBox() {
		const { rect } = this.#options;
		return {
			cx: this.#label.x - this.#labelShift,
			width: this.#label.displayWidth,
			minX: rect.x + (this.#options.labelInset ?? 0),
			maxX: rect.x + rect.width - (this.#options.labelInsetRight ?? 0) - (this.#value ? 40 : 0)
		};
	}
	/** The label as last set. */
	get label() {
		return this.#options.label;
	}
	/** Slides the label sideways by `dx` (a glyph hint making room beside it); 0 puts it back where redraw puts it. */
	nudgeLabel(dx) {
		if (dx === this.#labelShift) return;
		this.#label.x += dx - this.#labelShift;
		this.#labelShift = dx;
	}
	redraw() {
		const { rect, type } = this.#options;
		const state = this.state;
		const tint = this.#options.tint;
		if (tint) {
			this.#redrawTinted(tint, state);
			return;
		}
		const s = skin(this.#options.kind, state);
		this.#graphics.clear();
		if (state !== this.#underlaid) paintPanel(this.#graphics, rect, this.#options.kind, state);
		if (this.#options.hatch !== void 0) {
			hatchRect(this.#graphics, {
				x: rect.x + 2,
				y: rect.y + 2,
				width: rect.width - 4,
				height: rect.height - 4
			}, this.#options.hatch, .55, 10, 4);
			this.#graphics.lineStyle(3, this.#options.hatch, 1).strokeRect(rect.x + 1.5, rect.y + 1.5, rect.width - 3, rect.height - 3);
		}
		const hasValue = this.#value !== null;
		const inset = this.#options.labelInset ?? 0;
		const insetRight = this.#options.labelInsetRight ?? 0;
		this.#label.setText(caseOf(type, this.#options.label)).setColor(cssOf(s.text, s.textAlpha)).setPosition(rect.x + inset + (rect.width - inset - insetRight) / 2 - (hasValue ? 10 : 0) + this.#labelShift, rect.y + rect.height / 2);
		const room = rect.width - inset - insetRight - (hasValue ? 40 : rect.width <= 44 ? 4 : 16);
		if (this.#options.wrap) this.#label.setWordWrapWidth(room).setAlign("center");
		else fitText(this.#label, room, type.size);
		this.#value?.setColor(cssOf(s.text, s.textAlpha)).setPosition(rect.x + rect.width - 12, rect.y + rect.height / 2);
	}
	/**
	* `tint` (see `McButtonOptions.tint`): drawn as the aspect stamp the hero cards wear (`scenes/roster-panel.ts`'s
	* `renderShelfCard` stamps) — the aspect's solid card-frame color with its own ink, a thin ink border, the stamp's
	* uppercase label — so "filter by Justice" and "this deck is Justice" are one mark. Hover thickens the border;
	* selected is a heavy ink border around a paper inner ring, which reads on every aspect color, light or dark.
	*/
	#redrawTinted(tint, state) {
		const { rect, type } = this.#options;
		const dim = state === "unavailable" ? ink.disabled : 1;
		const g = this.#graphics;
		const inkOnHue = surface.inkOnHue.hex;
		const tintInk = tint.ink === surface.ink.hex ? inkOnHue : tint.ink;
		g.clear();
		g.fillStyle(tint.fill, dim).fillRect(rect.x, rect.y, rect.width, rect.height);
		if (state === "selected") {
			g.lineStyle(4, inkOnHue, dim).strokeRect(rect.x + 2, rect.y + 2, rect.width - 4, rect.height - 4);
			g.lineStyle(2, surface.paper.hex, dim).strokeRect(rect.x + 5, rect.y + 5, rect.width - 10, rect.height - 10);
		} else {
			const weight = state === "hover" ? 3 : 1.5;
			g.lineStyle(weight, inkOnHue, dim).strokeRect(rect.x + weight / 2, rect.y + weight / 2, rect.width - weight, rect.height - weight);
		}
		const hasValue = this.#value !== null;
		this.#label.setText(caseOf(type, this.#options.label)).setColor(cssOf(tintInk, dim)).setPosition(rect.x + rect.width / 2 - (hasValue ? 10 : 0) + this.#labelShift, rect.y + rect.height / 2);
		fitText(this.#label, rect.width - (hasValue ? 40 : rect.width <= 44 ? 4 : 20), type.size);
		this.#value?.setColor(cssOf(tintInk, dim)).setPosition(rect.x + rect.width - 12, rect.y + rect.height / 2);
	}
	destroy() {
		this.container.destroy(true);
	}
};
typeRole.stamp;
/**
* The red selection ring — the only shadow in the system. Static means a
* committed choice; pulsing means the board is awaiting a tap.
*/
var McSelectionRing = class {
	scene;
	color;
	focus;
	graphics;
	#tween = null;
	/**
	* `color` overrides the ring's red for the one ground it would disappear into:
	* a focus ring on Game Over's Hero Red loss screen.
	*/
	constructor(scene, color, focus = false) {
		this.scene = scene;
		this.color = color;
		this.focus = focus;
		this.graphics = scene.add.graphics();
	}
	show(rect, mode, reducedMotion) {
		const { offset, width, glowWidth, glowAlpha } = selectionRing;
		const color = { hex: this.color ?? selectionRing.color.hex };
		const outer = {
			x: rect.x - offset,
			y: rect.y - offset,
			width: rect.width + offset * 2,
			height: rect.height + offset * 2
		};
		this.graphics.clear().setVisible(true).setAlpha(1);
		this.graphics.lineStyle(glowWidth, color.hex, glowAlpha);
		this.graphics.strokeRect(outer.x - 2, outer.y - 2, outer.width + 4, outer.height + 4);
		if (this.focus) {
			this.graphics.lineStyle(width + selectionRing.focusEdgeExtra, selectionRing.focusEdge, 1);
			this.graphics.strokeRect(outer.x, outer.y, outer.width, outer.height);
		}
		this.graphics.lineStyle(width, color.hex, 1);
		this.graphics.strokeRect(outer.x, outer.y, outer.width, outer.height);
		this.#tween?.remove();
		this.#tween = null;
		if (mode === "pulse" && !reducedMotion) this.#tween = this.scene.tweens.add({
			targets: this.graphics,
			alpha: {
				from: 1,
				to: .45
			},
			duration: selectionRing.pulseMs,
			yoyo: true,
			repeat: -1
		});
	}
	hide() {
		this.#tween?.remove();
		this.#tween = null;
		this.graphics.clear().setVisible(false);
	}
	destroy() {
		this.#tween?.remove();
		this.graphics.destroy();
	}
};
/**
* A dot grid, which marks the table felt and nothing else.
*
* Drawn as one `spacing`-sized texture and tiled. Filling a 1280×800 table at
* the design's 6px spacing means ~28,000 dots; as individual `fillCircle`
* calls in a Graphics object that overwhelms the renderer and the table draws
* at the wrong size. One tiled texture is a single draw call at any size.
*/
function paintDotGrid(scene, rect, on, spec) {
	const key = `mc-dots-${on}-${spec.spacing}-${spec.radius}-${spec.alpha}`;
	if (!scene.textures.exists(key)) {
		const stencil = scene.make.graphics(void 0, false);
		const c = spec.spacing / 2;
		if (on === "paper") stencil.fillStyle(surface.ink.hex, spec.alpha).fillCircle(c, c, spec.radius);
		else stencil.lineStyle(spec.radius, surface.paper.hex, spec.alpha).strokeCircle(c, c, spec.radius / 2);
		stencil.generateTexture(key, spec.spacing, spec.spacing);
		stencil.destroy();
	}
	return scene.add.tileSprite(rect.x, rect.y, rect.width, rect.height, key).setOrigin(0, 0);
}
/** A label in the design's 9/800 uppercase style, at the ink ladder's label step. */
function label(scene, x, y, text, spec, color, alpha = ink.label) {
	return scene.add.text(x, y, caseOf(spec, text), textStyle(spec, color, alpha));
}
/**
* The phone board's zone rail.
*
* A recessed parchment strip of equal cells; the active one is an ink fill, not
* an underline, because the design system's `rail` skin says so and an
* underline is invisible at 390px. A cell can carry a change badge, which is
* how a card landing on a tab you aren't looking at still reads.
*/
var McTabs = class {
	#buttons = [];
	#badges = [];
	constructor(scene, options) {
		const { rect, tabs, activeId } = options;
		paintPanel(scene.add.graphics(), rect, "rail", "rest");
		const column = rect.height > rect.width;
		const count = Math.max(1, tabs.length);
		const cellWidth = column ? rect.width : rect.width / count;
		const cellHeight = column ? rect.height / count : rect.height;
		tabs.forEach((tab, index) => {
			const cell = {
				x: column ? rect.x : rect.x + index * cellWidth,
				y: column ? rect.y + index * cellHeight : rect.y,
				width: cellWidth,
				height: cellHeight
			};
			this.#buttons.push(new McButton(scene, {
				kind: "rail",
				label: tab.label,
				type: {
					...typeRole.label,
					size: Math.max(minType.phoneLabel, typeRole.label.size)
				},
				rect: cell,
				selected: tab.id === activeId,
				...tab.enabled === false ? { enabled: false } : {},
				...tab.reason ? { reason: tab.reason } : {},
				onClick: () => options.onSelect(tab.id)
			}));
			if (tab.badge && tab.badge > 0 && tab.id !== activeId) {
				const badge = scene.add.graphics();
				badge.fillStyle(accent.heroRed.hex, 1).fillRect(cell.x + cell.width - 18, cell.y + 4, 14, 14);
				const text = scene.add.text(cell.x + cell.width - 11, cell.y + 11, String(Math.min(9, tab.badge)), textStyle(typeRole.label, surface.paper.hex)).setOrigin(.5);
				this.#badges.push(badge, text);
			}
		});
	}
	destroy() {
		for (const button of this.#buttons) button.destroy();
		for (const badge of this.#badges) badge.destroy();
	}
};
/**
* The smallest a caption is allowed to shrink to before it starts being clipped
* instead. The design's phone-label floor: below this the text stops being
* readable, and a shortened readable name beats a complete unreadable one.
*/
var CAPTION_FLOOR = minType.phoneLabel;
/** Cuts a line to `maxWidth` with an ellipsis at the size it has: the title bar's log line, which must stay readable. */
function clipLine(text, maxWidth) {
	if (text.width <= maxWidth) return;
	const full = text.text;
	const clipped = (length) => `${full.slice(0, length).trimEnd()}…`;
	let short = 0;
	let long = full.length - 1;
	while (short < long) {
		const length = short + long + 1 >> 1;
		text.setText(clipped(length));
		if (text.width <= maxWidth) short = length;
		else long = length - 1;
	}
	text.setText(clipped(short));
}
/**
* Shrinks a label to fit, then clips it with an ellipsis if shrinking alone
* isn't enough. Down to the design's phone-label floor and no further: below
* that the text stops being readable, and a shorter readable name beats a
* complete unreadable one.
*/
function fitText(text, maxWidth, startSize = typeRole.rowTitle.size) {
	if (Number.parseFloat(String(text.style.fontSize)) !== startSize) text.setFontSize(startSize);
	if (text.width <= maxWidth) return;
	let low = CAPTION_FLOOR;
	let high = startSize - 1;
	let fits = null;
	while (low <= high) {
		const size = low + high >> 1;
		text.setFontSize(size);
		if (text.width <= maxWidth) {
			fits = size;
			low = size + 1;
		} else high = size - 1;
	}
	if (fits !== null) {
		if (Number.parseFloat(String(text.style.fontSize)) !== fits) text.setFontSize(fits);
		return;
	}
	text.setFontSize(Math.min(CAPTION_FLOOR, startSize));
	const asideless = text.text.replace(/\s*\([^)]*\)\s*$/, "");
	if (asideless !== text.text && asideless !== "") {
		text.setText(asideless);
		if (text.width <= maxWidth) return;
	}
	const full = text.text;
	const clipped = (length) => `${full.slice(0, length).trimEnd()}…`;
	let short = 1;
	let long = full.length - 1;
	let best = 1;
	while (short <= long) {
		const length = short + long >> 1;
		text.setText(clipped(length));
		if (text.width <= maxWidth) {
			best = length;
			short = length + 1;
		} else long = length - 1;
	}
	text.setText(clipped(best));
}
/**
* `fitText`, but a word that is still too wide at the caption floor loses its letter spacing before it loses letters:
* "HANDSP…" for Handspring in an 80px minion tile reads as a broken name, and the tracking is what costs the width.
*/
function fitTight(text, maxWidth, startSize) {
	const whole = text.text;
	fitText(text, maxWidth, startSize);
	if (text.text === whole || text.letterSpacing === 0) return;
	text.setText(whole);
	text.setLetterSpacing(0);
	fitText(text, maxWidth, startSize);
}
/**
* A short label that wraps rather than ends in an ellipsis: at most `maxLines` lines, stepping the font down from
* `startSize` to the caption floor until every word fits its line whole (a word is never broken while a smaller size
* would hold it) and the lines are no more than `maxLines`. Only past the floor does it cut (`clampLines`): longer
* text belongs in Inspect. Leaves the text wrapped at `maxWidth`.
*/
function fitWrapped(text, maxWidth, maxLines, startSize) {
	text.setWordWrapWidth(maxWidth, true);
	const words = text.text.split(/[\s/]+/).filter((word) => word !== "");
	const holdsWords = () => {
		const context = text.context;
		return words.every((word) => context.measureText(word).width + text.letterSpacing * word.length <= maxWidth);
	};
	for (let size = startSize; size >= CAPTION_FLOOR; size--) {
		text.setFontSize(size);
		if (text.getWrappedText().length <= maxLines && holdsWords()) return;
	}
	text.setFontSize(Math.min(CAPTION_FLOOR, startSize));
	if (!holdsWords() && text.letterSpacing > 0) text.setLetterSpacing(0);
	if (text.getWrappedText().length <= maxLines && holdsWords()) return;
	clampLines(text, maxLines);
}
/**
* A DOM-backed text field: rexUI's `InputText`, the app's one DOM element
* (PLAN.md Phase 4, "Text input ... is the only DOM in the app"). It is styled
* to the design tokens through CSS rather than left at rexUI's defaults, and
* its focus state reuses `McSelectionRing` — the same ring a card or a focused
* control gets everywhere else — so it doesn't read as a foreign control next
* to the native widgets beside it.
*/
/** Every live text field by scene, so a card hover popover can move the fields it covers aside (`fieldsOf`). */
var FIELDS = /* @__PURE__ */ new WeakMap();
/** What an empty text field says when it is focused from a controller under Steam. */
var STEAM_KEYBOARD_HINT = "Steam + X: on-screen keyboard";
/** The scene's live text fields: the DOM elements a canvas popover can't draw over. */
var fieldsOf = (scene) => [...FIELDS.get(scene) ?? []];
var McTextInput = class {
	#input;
	/** What the field says while empty and unfocused (restored on blur). */
	#placeholder = "";
	#ring;
	#rect;
	#onChange;
	#numeric;
	#hidden = false;
	/** True while another scene is running above this field's own (`syncCovered`) — kept separate from `setVisible`'s own caller-requested visibility so the two reasons a field might be hidden combine (AND) instead of the per-frame `syncCovered` check silently overriding a caller's own `setVisible(false)` back to visible every frame (found in browser verification, 2026-09-18: the phone Table setup scroll region's own hide-when-scrolled-away call was winning for exactly one frame before `syncCovered` put the field back). */
	#coveredByOtherScene = false;
	/** The caller's own last `setVisible` request — combined with `#coveredByOtherScene` in `#applyVisibility`. */
	#requestedVisible = true;
	/** Whether the field is on screen now: asked to show, and no scene running above its own (a panel over it uses this). */
	get shown() {
		return this.#requestedVisible && !this.#coveredByOtherScene;
	}
	/** The `clip-path` cutting a card hover popover out of the field (`coverWith`), or "" when none overlaps it. */
	#clip = "";
	#scene;
	constructor(scene, options) {
		this.#scene = scene;
		const fields = FIELDS.get(scene) ?? /* @__PURE__ */ new Set();
		fields.add(this);
		FIELDS.set(scene, fields);
		this.#rect = options.rect;
		this.#onChange = options.onChange;
		this.#numeric = options.numeric ?? false;
		const { rect } = options;
		const type = options.type ?? typeRole.mono;
		const s = skin("secondary", "rest");
		this.#ring = new McSelectionRing(scene);
		this.#input = addInputText(scene, {
			x: rect.x,
			y: rect.y,
			width: rect.width,
			height: rect.height,
			origin: 0,
			type: "text",
			text: options.value,
			placeholder: options.placeholder ?? "",
			...options.maxLength !== void 0 ? { maxLength: options.maxLength } : {},
			align: "left",
			fontFamily: fontFamilyOf(type),
			fontSize: `${type.size}px`,
			color: schemeCss(cssOf(s.text, 1), "text", colorScheme()),
			backgroundColor: schemeCss(cssOf(s.fill, 1), "fill", colorScheme()),
			borderColor: schemeCss(cssOf(s.stroke, 1), "line", colorScheme()),
			borderWidth: `${s.strokeWidth}px`,
			borderStyle: "solid",
			borderRadius: "0px",
			outline: "none",
			paddingLeft: "10px",
			paddingRight: "10px"
		});
		/**
		* `origin: 0` in the config above is not enough.
		*
		* rexUI's sizer-based widgets read `origin` from their config, but
		* `InputText` extends Phaser's `DOMElement`, which positions by its
		* *center* and ignores that key — so the field rendered centered on the
		* rect's top-left corner and hung off the left edge of the screen. Every
		* other widget here is top-left anchored, and `layout()` below feeds it
		* top-left rects, so the origin has to be set on the object itself.
		*/
		this.#input.setOrigin(0, 0);
		const recolor = () => {
			const style = this.#input.node.style;
			style.color = schemeCss(cssOf(s.text, 1), "text", colorScheme());
			style.backgroundColor = schemeCss(cssOf(s.fill, 1), "fill", colorScheme());
			style.borderColor = schemeCss(cssOf(s.stroke, 1), "line", colorScheme());
		};
		const stopRecolor = onColorSchemeChange(recolor);
		this.#input.once("destroy", stopRecolor);
		const node = this.#input.node;
		this.#placeholder = options.placeholder ?? "";
		node.addEventListener("focus", () => {
			const device = inputDevice();
			if (device.mode === "pad" && device.pad?.steam === true) node.placeholder = STEAM_KEYBOARD_HINT;
		});
		node.addEventListener("blur", () => {
			node.placeholder = this.#placeholder;
		});
		/**
		* A DOM element is not in the canvas, so it is not under anything drawn
		* there: Phaser's DOM container sits over the whole canvas, and an overlay
		* scene launched on top of this one covered everything *except* this field
		* — Pause's search box showed through the Rules reference. So the field
		* hides itself while any scene is running above its own, and comes back
		* when that scene closes.
		*/
		const syncCovered = () => {
			const running = scene.scene.manager.getScenes(true);
			const covered = running.slice(running.indexOf(scene) + 1).some((other) => other.sys.settings.visible && !CHROME_SCENES.has(other.scene.key));
			if (this.#coveredByOtherScene === covered) return;
			this.#coveredByOtherScene = covered;
			this.#applyVisibility();
		};
		scene.events.on("update", syncCovered);
		this.#input.once("destroy", () => scene.events.off("update", syncCovered));
		/**
		* The same reason again for the screen fade (`ui/transitions.ts`): the camera's fade to the void is drawn in the
		* canvas, so the field stayed at full strength over a black screen, a bright bar across every New game page turn
		* (2026-10-15 report). It fades with the camera instead.
		*/
		const syncFade = () => {
			const fade = scene.cameras.main?.fadeEffect;
			const opacity = fade ? 1 - Math.min(1, Math.max(0, fade.alpha)) : 1;
			if (Math.abs(this.#input.alpha - opacity) > .01) this.#input.setAlpha(opacity);
		};
		syncFade();
		scene.events.on("update", syncFade);
		this.#input.once("destroy", () => scene.events.off("update", syncFade));
		this.#input.on("textchange", () => {
			const raw = this.#input.text;
			const filtered = this.#numeric ? raw.replace(/[^0-9]/g, "") : raw;
			if (filtered !== raw) this.#input.setText(filtered);
			this.#onChange?.(filtered);
		});
		this.#input.on("focus", () => this.#ring.show(this.#rect, "static", true));
		this.#input.on("blur", () => this.#ring.hide());
		this.#input.node.addEventListener("keydown", (event) => {
			if (event.key !== "Enter" && event.key !== "Escape") return;
			event.stopPropagation();
			this.#input.setBlur();
		});
	}
	/** True while the player is typing in the field — a screen's keyboard route stands aside. */
	get focused() {
		return this.#input.isFocused;
	}
	/** Takes the caret out of the field: a pad has no Enter or Escape to press inside it (`scenes/text-field-escape.ts`). */
	blur() {
		if (this.#input.isFocused) this.#input.setBlur();
	}
	/** Puts the caret in the field, for a keyboard or pad user who pressed Enter on it. */
	focus() {
		this.#input.setFocus();
	}
	/** The underlying DOM game object, so a scene can detach it from a full
	* child-list sweep instead of destroying and recreating it — tearing down a
	* DOM `<input>` mid-keystroke blurs it and drops focus and cursor position,
	* which a Graphics-backed widget never has to worry about. */
	get gameObject() {
		return this.#input;
	}
	/** Everything the field puts on the display list: the input and its focus ring's Graphics. A scene that keeps the
	* field through a redraw detaches all of them; keeping only `gameObject` destroys the ring, and the field then
	* takes keystrokes with no focus ring. */
	get gameObjects() {
		return [this.#input, this.#ring.graphics];
	}
	get value() {
		return this.#input.text;
	}
	setValue(value) {
		this.#input.setText(value);
	}
	/** Repositions and resizes in place, for a scene that redraws on every state change. */
	/** Rewords the placeholder (a language switch); a focused field on a Steam pad keeps its keyboard hint until blur. */
	setPlaceholder(placeholder) {
		if (placeholder === this.#placeholder) return;
		this.#placeholder = placeholder;
		const node = this.#input.node;
		if (node.placeholder !== STEAM_KEYBOARD_HINT) node.placeholder = placeholder;
	}
	/** Shifts the field `dy` below its rect (a pop-up's box sliding in or out carries its field with it); 0 is home. */
	slide(dy) {
		this.#input.setPosition(this.#rect.x, this.#rect.y + dy);
	}
	layout(rect) {
		this.#rect = rect;
		this.#input.setPosition(rect.x, rect.y);
		this.#input.resize(rect.width, rect.height);
		if (this.#input.isFocused) this.#ring.show(rect, "static", true);
	}
	/**
	* Shows or hides the field — for a caller positioning it inside a scrolled, masked region (`ui/scroll-region.ts`):
	* a DOM element sits above the canvas, so a Phaser mask never clips it, and it has to be hidden by hand whenever
	* `layout` would otherwise place it outside its own scrollable viewport. Combined (AND) with `syncCovered`'s own
	* "another scene is covering this one" state in `#applyVisibility`, not applied directly — two independent
	* reasons a field might need to be hidden must not silently overwrite each other every frame.
	*/
	setVisible(visible) {
		this.#requestedVisible = visible;
		this.#applyVisibility();
	}
	/**
	* Cuts `popover` (a card hover popover's rect, or null) out of the field. The field is a DOM element over the canvas,
	* so a popover drawn on the canvas would otherwise show under it (the Seats search bar cut a hero's popover in half);
	* the field stays where it is and the card shows through the hole, rather than the field blinking out (#470).
	*/
	coverWith(popover) {
		const clip = fieldClipPath(this.#rect, popover);
		if (this.#clip === clip) return;
		this.#clip = clip;
		this.#input.node.style.clipPath = clip;
	}
	/**
	* Applies `#requestedVisible && !#coveredByOtherScene` via Phaser's own native `setVisible` — **not** a direct
	* `node.style.display` write. Browser verification (2026-09-18, the phone Table setup scroll region) found and
	* ruled out that shortcut: `DOMElementCSSRenderer` (Phaser's own per-*frame* DOM sync, not a one-shot render)
	* unconditionally rewrites `style.display` from the element's own `renderFlags` every frame the element is still
	* flagged visible, so a manual `style.display = 'none'` written *this* frame is silently put back to `'block'`
	* the very next one. The native call is what actually flips `renderFlags`, which that per-frame sync then
	* honors correctly on its own. Blurs on hide, so a hidden field can't silently keep the keyboard focus (and the
	* screen's own focus route blocked on `focused`) after either reason makes it invisible.
	*/
	#applyVisibility() {
		const visible = this.#requestedVisible && !this.#coveredByOtherScene;
		if (this.#hidden === !visible) return;
		this.#hidden = !visible;
		this.#input.setVisible(visible);
		if (!visible && this.#input.isFocused) this.#input.setBlur();
	}
	destroy() {
		this.#ring.destroy();
		FIELDS.get(this.#scene)?.delete(this);
		this.#input.destroy();
	}
};
/** A five-point star's outline, centered on 0,0 (the printed stat star, issue #766). */
function starPoints(radius) {
	return Array.from({ length: 10 }, (_unused, index) => {
		const reach = index % 2 === 0 ? radius : radius * .45;
		const angle = -Math.PI / 2 + index * Math.PI / 5;
		return new __webpack_exports__default.Math.Vector2(Math.cos(angle) * reach, Math.sin(angle) * reach);
	});
}
/** Points on the starburst: enough to read as the printed splat at badge size without becoming a circle. */
var BURST_POINTS = 10;
var BURST_INNER = .78;
/**
* One stat, drawn the way the printed card draws it: a colored starburst
* holding the number, with the stat's name on an ink ribbon beneath.
*
* It replaced four boxed tiles crammed into the ~110px text column beside the
* card, where "THW ATK DEF" collapsed into overlapping fragments and the
* number was the smallest thing on the panel. A player already reads these
* shapes as these stats from the card, so the live number goes into the same
* shape rather than a new one.
*
* **It draws the engine's number, not the card's.** The scan still prints the
* base value; this is where a modified value shows, and a buff or penalty gets
* a signed chip ("+1") rather than only a color change, because color never
* carries meaning alone in this design.
*
* One container, so a card-shaped panel that turns sideways when exhausted
* turns its badges with it, and `update()` changes the number in place for a
* future animation pass. It registers nothing on an emitter that outlives the
* scene, so destroying the container is the whole cleanup.
*/
var McStatBadge = class {
	container;
	#burst;
	#ribbon;
	#number;
	#label;
	#chip;
	#chipText;
	#star;
	#options;
	constructor(scene, options) {
		this.#options = options;
		this.#burst = scene.add.graphics();
		this.#ribbon = scene.add.graphics();
		this.#number = scene.add.text(0, 0, "", textStyle(typeRole.stat, surface.paper.hex)).setOrigin(.5, .5);
		this.#label = scene.add.text(0, 0, "", textStyle(typeRole.label, surface.paper.hex)).setOrigin(.5, .5);
		this.#chip = scene.add.graphics();
		this.#chipText = scene.add.text(0, 0, "", textStyle(typeRole.label, surface.paper.hex)).setOrigin(.5, .5);
		this.#star = scene.add.graphics();
		this.container = scene.add.container(options.cx, options.cy, [
			this.#burst,
			this.#ribbon,
			this.#number,
			this.#label,
			this.#chip,
			this.#chipText,
			this.#star
		]);
		this.redraw();
	}
	update(options) {
		this.#options = {
			...this.#options,
			...options
		};
		this.redraw();
	}
	redraw() {
		const { cx, cy, size, stat, value, bonus = 0, star = false, alpha = 1 } = this.#options;
		this.container.setPosition(cx, cy);
		const radius = size / 2;
		this.#star.clear();
		const drawStar = (radiusOf, x, y) => {
			const points = starPoints(radiusOf).map((point) => new __webpack_exports__default.Math.Vector2(point.x + x, point.y + y));
			this.#star.fillStyle(surface.paper.hex, alpha).fillPoints(points, true);
			this.#star.lineStyle(1.5, surface.ink.hex, alpha).strokePoints(points, true, true);
		};
		if (star && bonus === 0) drawStar(Math.max(5, size * .2), radius * .95, radius * .05);
		const burst = Array.from({ length: 20 }, (_unused, index) => {
			const reach = index % 2 === 0 ? radius : radius * BURST_INNER;
			const angle = -Math.PI / 2 + index * Math.PI / BURST_POINTS;
			return new __webpack_exports__default.Math.Vector2(Math.cos(angle) * reach, Math.sin(angle) * reach);
		});
		this.#burst.clear();
		this.#burst.fillStyle(statHue[stat].hex, alpha).fillPoints(burst, true);
		this.#burst.lineStyle(2, surface.ink.hex, alpha).strokePoints(burst, true, true);
		this.#number.setText(value).setFontSize(Math.max(CAPTION_FLOOR + 2, Math.round(size * .52))).setColor(cssOf(surface.paper.hex, alpha)).setStroke(cssOf(surface.ink.hex, alpha), Math.max(2, Math.round(size * .09))).setPosition(bonus === 0 ? 0 : -size * .05, bonus === 0 ? -size * .03 : size * .02);
		const ribbon = ribbonHeight(size);
		const ribbonTop = size * .34;
		const labelSize = Math.max(CAPTION_FLOOR, Math.min(typeRole.label.size + 1, Math.round(ribbon * .74)));
		this.#label.setText(caseOf(typeRole.label, stat)).setColor(cssOf(surface.paper.hex, alpha));
		this.#label.setFontSize(CAPTION_FLOOR);
		const ribbonWidth = Math.max(Math.round(size * .94), Math.ceil(this.#label.width) + 6);
		this.#ribbon.clear();
		this.#ribbon.fillStyle(surface.ink.hex, alpha).fillRect(-ribbonWidth / 2, ribbonTop, ribbonWidth, ribbon);
		fitText(this.#label, ribbonWidth - 2, labelSize);
		this.#label.setPosition(0, ribbonTop + ribbon / 2);
		const signed = bonus === 0 ? "" : `${bonus > 0 ? "+" : "−"}${Math.abs(bonus)}`;
		this.#chip.clear();
		this.#chipText.setVisible(signed !== "");
		if (signed) {
			this.#chipText.setText(signed).setFontSize(Math.max(CAPTION_FLOOR, Math.round(size * .28))).setColor(cssOf(surface.paper.hex, alpha));
			const chipHeight = Math.ceil(this.#chipText.height) + 2;
			const starRadius = star ? Math.max(3, chipHeight * .34) : 0;
			const starRoom = star ? starRadius * 2 + 2 : 0;
			const chipWidth = Math.ceil(this.#chipText.width) + 6 + starRoom;
			const chipX = radius * .92;
			const chipY = -radius * .9;
			this.#chip.fillStyle(bonus > 0 ? signal.heal.hex : surface.ink.hex, alpha).fillRect(chipX - chipWidth / 2, chipY - chipHeight / 2, chipWidth, chipHeight);
			this.#chip.lineStyle(1.5, surface.paper.hex, alpha).strokeRect(chipX - chipWidth / 2, chipY - chipHeight / 2, chipWidth, chipHeight);
			this.#chipText.setPosition(chipX + starRoom / 2, chipY);
			if (star) drawStar(starRadius, chipX - chipWidth / 2 + 3 + starRadius, chipY);
		}
	}
	destroy() {
		this.container.destroy(true);
	}
};
/**
* Hit points as the most prominent number on a character panel.
*
* HP was a 17px "9/11" in the last of four equal boxes. It is the number a
* player checks most and the one that ends the game, so it gets a full-width
* plate: the current value large, the maximum beside it smaller, and a meter
* along the foot so "how hurt" reads before the digits do.
*/
var McHpPlate = class {
	container;
	#graphics;
	#caption;
	#current;
	#max;
	#chip;
	#chipText;
	#options;
	constructor(scene, options) {
		this.#options = options;
		this.#graphics = scene.add.graphics();
		this.#caption = scene.add.text(0, 0, caseOf(typeRole.label, "hp"), textStyle(typeRole.label, surface.ink.hex)).setOrigin(0, .5);
		this.#current = scene.add.text(0, 0, "", textStyle(typeRole.stat, surface.ink.hex)).setOrigin(0, .5);
		this.#max = scene.add.text(0, 0, "", textStyle(typeRole.statSmall, surface.ink.hex)).setOrigin(0, .5);
		this.#chip = scene.add.graphics();
		this.#chipText = scene.add.text(0, 0, "", textStyle(typeRole.label, surface.paper.hex)).setOrigin(.5, .5);
		this.container = scene.add.container(options.rect.x, options.rect.y, [
			this.#graphics,
			this.#caption,
			this.#current,
			this.#max,
			this.#chip,
			this.#chipText
		]);
		this.redraw();
	}
	update(options) {
		this.#options = {
			...this.#options,
			...options
		};
		this.redraw();
	}
	redraw() {
		const { rect, current, max, bonus = 0, alpha = 1, tough = false, after = null } = this.#options;
		const previewed = after !== null && after < current;
		const afterHigh = this.#options.afterHigh ?? null;
		const best = previewed && afterHigh !== null && afterHigh > after ? Math.min(current, afterHigh) : null;
		const { width, height } = rect;
		this.container.setPosition(rect.x, rect.y);
		const meter = Math.max(3, Math.round(height * .14));
		const body = height - meter - 3;
		const infinite = max === Infinity;
		const ratio = infinite ? 1 : max > 0 ? Math.max(0, Math.min(1, current / max)) : 0;
		this.#graphics.clear();
		this.#graphics.fillStyle(surface.paper.hex, alpha).fillRect(0, 0, width, height);
		if (tough) hatchRect(this.#graphics, {
			x: 0,
			y: 0,
			width,
			height
		}, status.tough.hex, alpha * .28, 9, 3);
		this.#graphics.fillStyle(surface.parchment.hex, alpha).fillRect(2, height - meter - 2, width - 4, meter);
		const solid = previewed && !infinite && max > 0 ? Math.max(0, Math.min(1, after / max)) : ratio;
		this.#graphics.fillStyle(signal.heal.hex, alpha).fillRect(2, height - meter - 2, (width - 4) * solid, meter);
		if (previewed && !infinite) {
			const lost = {
				x: 2 + (width - 4) * solid,
				y: height - meter - 2,
				width: (width - 4) * (ratio - solid),
				height: meter
			};
			this.#graphics.fillStyle(surface.paper.hex, alpha).fillRect(lost.x, lost.y, lost.width, lost.height);
			if (best !== null && max > 0) {
				const split = 2 + (width - 4) * Math.max(0, Math.min(1, best / max));
				const maybe = {
					...lost,
					width: split - lost.x
				};
				const sure = {
					...lost,
					x: split,
					width: lost.x + lost.width - split
				};
				hatchRect(this.#graphics, maybe, accent.heroRed.hex, alpha * .4, 6, 3);
				hatchRect(this.#graphics, sure, accent.heroRed.hex, alpha, 6, 3);
			} else hatchRect(this.#graphics, lost, accent.heroRed.hex, alpha, 6, 3);
		}
		if (tough) {
			const track = {
				x: 2,
				y: height - meter - 2,
				width: width - 4,
				height: meter
			};
			this.#graphics.fillStyle(surface.ink.hex, alpha * .9).fillRect(track.x, track.y, track.width, track.height);
			hatchRect(this.#graphics, track, status.tough.hex, alpha, 6, 3);
		}
		this.#graphics.lineStyle(2, surface.ink.hex, alpha).strokeRect(0, 0, width, height);
		if (tough) this.#graphics.lineStyle(3, status.tough.hex, alpha).strokeRect(2.5, 2.5, width - 5, height - 5);
		const mid = body / 2 + 1;
		this.#caption.setColor(cssOf(surface.ink.hex, ink.label * alpha)).setPosition(6, mid);
		const signed = bonus === 0 ? "" : `${bonus > 0 ? "+" : "−"}${Math.abs(bonus)}`;
		this.#chip.clear();
		this.#chipText.setVisible(signed !== "");
		let chipWidth = 0;
		if (signed) {
			this.#chipText.setText(signed).setFontSize(Math.max(CAPTION_FLOOR, Math.round(body * .42))).setColor(cssOf(surface.paper.hex, alpha));
			chipWidth = Math.ceil(this.#chipText.width) + 6;
		}
		const left = 6 + Math.ceil(this.#caption.width) + 6;
		this.#current.setText(infinite ? "∞" : previewed ? `${current}→${after}${best !== null ? `–${best}` : ""}` : String(current)).setColor(cssOf(surface.ink.hex, alpha));
		this.#max.setText(infinite ? "" : `/${max}`).setColor(cssOf(surface.ink.hex, ink.meta * alpha));
		let big = Math.max(CAPTION_FLOOR + 2, Math.round(body * .86));
		for (;;) {
			this.#current.setFontSize(big);
			this.#max.setFontSize(Math.max(CAPTION_FLOOR, Math.round(big * .58)));
			if (left + this.#current.width + 2 + this.#max.width + (chipWidth > 0 ? chipWidth + 6 : 0) <= width - 6 || big <= CAPTION_FLOOR + 2) break;
			big -= 1;
		}
		this.#current.setPosition(left, mid);
		this.#max.setPosition(left + this.#current.width + 2, mid + big * .14);
		if (signed) {
			const chipHeight = Math.ceil(this.#chipText.height) + 2;
			const chipX = width - 4 - chipWidth / 2;
			this.#chip.fillStyle(bonus > 0 ? signal.heal.hex : surface.ink.hex, alpha).fillRect(chipX - chipWidth / 2, mid - chipHeight / 2, chipWidth, chipHeight);
			this.#chipText.setPosition(chipX, mid);
		}
	}
	destroy() {
		this.container.destroy(true);
	}
};
/** Cuts a word-wrapped `text` to `maxLines`, ending the last kept line with an ellipsis. */
function clampLines(text, maxLines) {
	const lines = text.getWrappedText();
	if (lines.length <= maxLines) return;
	const kept = lines.slice(0, maxLines);
	kept[maxLines - 1] = `${kept[maxLines - 1].trimEnd().replace(/\s+\S*$/, "")}…`;
	text.setWordWrapWidth(null).setText(kept.join("\n"));
}
export { installHoldDebug as A, hoverCardSize as B, currentRenderScale as C, bindDragSurface as D, setRenderScale as E, cardRectInRow as F, hoverWorthShowing as G, hoverPlacement as H, clipHoverRect as I, slotOfHoverKey as K, hoverArea as L, Momentum as M, pointInRect as N, bindHoldTarget as O, tallGrowthFor as P, hoverCandidateAt as R, setMask as S, installRenderScale as T, hoverSlotOf as U, hoverKeyOfCardId as V, hoverStateLines as W, label as _, McStatBadge as a, paintThreatMeter as b, addRowTapZone as c, dashedRect as d, fieldsOf as f, hatchRect as g, fitWrapped as h, McSelectionRing as i, DragGesture as j, holdDebugWanted as k, clampLines as l, fitTight as m, McButton as n, McTabs as o, fitText as p, villainHoverArea as q, McHpPlate as r, McTextInput as s, CAPTION_FLOOR as t, clipLine as u, paintDotGrid as v, gpuRendererName as w, clearMask as x, paintPanel as y, hoverCardIdAt as z };
