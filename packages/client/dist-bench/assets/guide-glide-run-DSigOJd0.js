import "./phaser.esm-BDwlYpnm.js";
import { m as motion } from "./tokens-73oS1jOt.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { n as lerp, t as clampedProgress } from "./motion-math-Cpgdm6Bp.js";
import { t as McGuideTag } from "./guide-tag-YJo_KHe-.js";
// src/view/pick-sets.ts
/**
* Building an "any number" pick one card at a time (issue #966, Enhanced Combat Sense) out of the sets the engine
* offers. Up to eight candidates the engine offers every set, so every tap changes only the card tapped. Past eight it
* caps the list, and a tap never picks a card the player did not tap: adding a card that makes a set the engine does
* not list changes nothing (its tile says so), and taking a card out of such a set clears the whole pick, so a picked
* card can always be put back and no card is exhausted by surprise. Shared by the pay bar (`payment-model.ts`) and the
* payment sheet (`spend-choice.ts`).
*/
var keyOf = (ids) => [...ids].sort().join(",");
/**
* The offered set a tap on `card` lands on, from `current` (what is picked now), or undefined when adding it makes a
* set the engine does not list. `[]` is no pick.
*/
function nextPickSet(offered, current, card) {
	const removing = current.includes(card);
	const target = removing ? current.filter((id) => id !== card) : [...current, card];
	if (target.length === 0) return [];
	const key = keyOf(target);
	const exact = offered.find((set) => keyOf(set) === key);
	if (exact) return exact;
	return removing ? [] : void 0;
}
var easeInOutSine = (t) => (1 - Math.cos(Math.PI * t)) / 2;
var sameRect = (a, b) => a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
/** How much of the smaller rect the two share before a glide between them stops reading as a move. */
var ON_TOP_SHARE = 1 / 3;
var onTopOfEachOther = (a, b) => {
	const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
	const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
	if (width <= 0 || height <= 0) return false;
	return width * height >= ON_TOP_SHARE * Math.min(a.width * a.height, b.width * b.height);
};
var fadeTotalMs = () => motion.guideFadeMs * 2 + motion.guideFadeHoldMs;
var GuideGlide = class {
	#key = null;
	#from = null;
	#to = null;
	#startedAt = 0;
	/** True while this move is the fade between two targets on top of each other, rather than a glide. */
	#fading = false;
	/** When the highlight last left the screen, `null` while it's showing. */
	#hiddenAt = null;
	/** Starts the next `place` from `rect` as though the highlight were there: a sheet's stamp picks up from the board. */
	seed(rect, nowMs) {
		this.#key = null;
		this.#from = rect;
		this.#to = rect;
		this.#startedAt = nowMs;
		this.#fading = false;
		this.#hiddenAt = null;
	}
	/**
	* Shows the highlight on `target`, gliding from where it is when `key` names a different target than last time.
	* Returns where to draw it this frame. `animate` false (Reduced motion) always lands on `target`. `fades` false keeps
	* a glide even onto an overlapping target: a sheet's small stamp reads as moving across a short way.
	*/
	place(key, target, nowMs, animate, fades = true) {
		const shown = this.recentRect(nowMs);
		const moving = this.remainingMs(nowMs) > 0;
		const newTarget = key !== this.#key;
		this.#key = key;
		this.#hiddenAt = null;
		if (!animate || !shown || !newTarget && !moving) {
			this.#from = target;
			this.#to = target;
			this.#fading = false;
		} else if (moving && (this.#fading || !newTarget)) this.#to = target;
		else {
			this.#from = shown;
			this.#to = target;
			this.#startedAt = nowMs;
			this.#fading = fades && onTopOfEachOther(shown, target);
		}
		return this.rectAt(nowMs) ?? target;
	}
	/** Nothing to show this draw. The position is kept, so a target that shows up soon glides from it. */
	hide(nowMs) {
		this.#hiddenAt ??= nowMs;
	}
	/** Drops the position: a resized window has moved everything, so the next target is simply shown. */
	forget() {
		this.#key = null;
		this.#from = null;
		this.#to = null;
		this.#fading = false;
		this.#hiddenAt = null;
	}
	/** The highlight's rect at `nowMs`, or `null` before anything has been placed. */
	rectAt(nowMs) {
		if (!this.#from || !this.#to) return null;
		if (this.#fading) return nowMs - this.#startedAt < fadeTotalMs() / 2 ? this.#from : this.#to;
		const progress = clampedProgress(nowMs - this.#startedAt, motion.guideGlideMs);
		if (progress === 1) return this.#to;
		const t = easeInOutSine(progress);
		return {
			x: lerp(this.#from.x, this.#to.x, t),
			y: lerp(this.#from.y, this.#to.y, t),
			width: lerp(this.#from.width, this.#to.width, t),
			height: lerp(this.#from.height, this.#to.height, t)
		};
	}
	/** How opaque the highlight is at `nowMs`: 1 except through a fade. */
	alphaAt(nowMs) {
		if (!this.#fading) return 1;
		const elapsed = nowMs - this.#startedAt;
		const fadeOut = clampedProgress(elapsed, motion.guideFadeMs);
		const fadeIn = clampedProgress(elapsed - motion.guideFadeMs - motion.guideFadeHoldMs, motion.guideFadeMs);
		return easeInOutSine(fadeOut < 1 ? 1 - fadeOut : fadeIn);
	}
	/** `rectAt`, unless the highlight has been gone too long for its old position to mean anything. */
	recentRect(nowMs) {
		if (this.#hiddenAt !== null && nowMs - this.#hiddenAt > 2500) return null;
		return this.rectAt(nowMs);
	}
	/** Time left in the glide under way, 0 once it has landed. */
	remainingMs(nowMs) {
		if (!this.#from || !this.#to) return 0;
		if (this.#fading) return Math.max(0, this.#startedAt + fadeTotalMs() - nowMs);
		if (sameRect(this.#from, this.#to)) return 0;
		return Math.max(0, this.#startedAt + motion.guideGlideMs - nowMs);
	}
};
// src/ui/guide-glide-run.ts
/** The clock a glide runs on: the game's, since a scene's own `time.now` is stale until its first frame after a launch. */
var glideNow = (scene) => scene.game.getTime();
/** Paints the rest of the glide under way, if there is one. Returns what stops it. */
function runGuideGlide(scene, glide, paint) {
	const remaining = glide.remainingMs(glideNow(scene));
	if (remaining <= 0) return () => {};
	const tween = scene.tweens.addCounter({
		from: 0,
		to: 1,
		duration: remaining,
		onUpdate: () => {
			const now = glideNow(scene);
			const rect = glide.rectAt(now);
			if (rect) paint(rect, glide.alphaAt(now));
		},
		onComplete: () => {
			const rect = glide.rectAt(Number.POSITIVE_INFINITY);
			if (rect) paint(rect, 1);
		}
	});
	return () => tween.stop();
}
/**
* A sheet's own stamp (`TRY THIS` on Inspect's Play, `GUIDE PICK` on a defend option): those scenes sit above Board, so
* they draw their own `McGuideTag`, and it flies in from wherever the board's highlight was. One instance per opening
* of the sheet, since a fresh opening is what glides in. Call `draw` from the sheet's rebuild, which destroys the tag.
*/
var GuideStampGlide = class {
	#glide = new GuideGlide();
	#started = false;
	#tag = null;
	#stop = null;
	/** Where the stamp is this moment, for a test to read mid-glide. */
	shownRect(scene) {
		return this.#glide.rectAt(glideNow(scene));
	}
	/** The box the stamp fills now (not the control under it): the part of a panel over the canvas that must be open to show it. */
	stampRect(scene) {
		const on = this.shownRect(scene);
		return on && this.#tag?.alive ? this.#tag.rectOn(on) : null;
	}
	draw(scene, variant, target, from) {
		this.#stop?.();
		const now = glideNow(scene);
		if (!this.#started && from) this.#glide.seed(from, now);
		this.#started = true;
		const shown = this.#glide.place("stamp", target, now, !appSession().settings.reducedMotion, false);
		const tag = new McGuideTag(scene, variant);
		this.#tag = tag;
		tag.update(shown);
		if (this.#glide.remainingMs(now) > 0) tag.skipEntrance();
		this.#stop = runGuideGlide(scene, this.#glide, (rect) => {
			if (tag.alive) tag.update(rect);
		});
	}
};
export { nextPickSet as a, GuideGlide as i, glideNow as n, runGuideGlide as r, GuideStampGlide as t };
