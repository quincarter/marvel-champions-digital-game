import { n as lerp } from "./motion-math-Cpgdm6Bp.js";
// src/view/first-player-token-motion.ts
/** Each style's name on Settings' First player token row, as a catalog key (`t` reads it in the current language). */
var FIRST_PLAYER_TOKEN_MOTION_KEYS = {
	toss: "settings.tokenMotion.toss",
	slide: "settings.tokenMotion.slide",
	bounce: "settings.tokenMotion.bounce",
	spin: "settings.tokenMotion.spin",
	instant: "settings.tokenMotion.instant"
};
/** The style a flight actually plays: Reduced motion always places the token without moving it. */
function effectiveTokenMotion(settings) {
	return settings.reducedMotion ? "instant" : settings.firstPlayerTokenMotion;
}
/** How long a flight takes: a longer throw takes a little longer, within limits so neither end drags. 0 for instant. */
function tokenMotionDurationMs(style, from, to) {
	if (style === "instant") return 0;
	const distance = Math.hypot(to.x - from.x, to.y - from.y);
	return Math.round((style === "slide" ? 420 : style === "bounce" ? 760 : 640) + Math.min(320, distance * .35));
}
/** How high a throw rises over the straight line between its ends: higher for a longer throw, never flat. */
function tossArcHeight(from, to) {
	const distance = Math.hypot(to.x - from.x, to.y - from.y);
	return Math.min(180, 36 + distance * .4);
}
var easeOutCubic = (t) => 1 - (1 - t) ** 3;
var easeInOutSine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;
/** The token at `t` (0 to 1, clamped) of a flight from `from` to `to`. Every style starts at `from` and rests at `to`, upright at scale 1. */
function tokenMotionFrame(style, from, to, t) {
	const p = Math.min(1, Math.max(0, t));
	const at = (k, lift = 0) => ({
		x: lerp(from.x, to.x, k),
		y: lerp(from.y, to.y, k) - lift,
		lift
	});
	if (style === "instant" || p >= 1) return {
		x: to.x,
		y: to.y,
		lift: 0,
		scaleX: 1,
		scaleY: 1,
		angle: 0
	};
	switch (style) {
		case "slide": return {
			...at(easeOutCubic(p)),
			scaleX: 1,
			scaleY: 1,
			angle: Math.sin(p * Math.PI) * 14 * (1 - p)
		};
		case "bounce": {
			const k = easeInOutSine(p);
			const hops = [
				.42,
				.74,
				1
			];
			const heights = [
				tossArcHeight(from, to) * .55,
				tossArcHeight(from, to) * .25,
				10
			];
			let start = 0;
			let lift = 0;
			let squash = 1;
			for (let i = 0; i < hops.length; i += 1) {
				const end = hops[i];
				if (p <= end) {
					const local = (p - start) / (end - start);
					lift = Math.sin(local * Math.PI) * heights[i];
					squash = 1 - .15 * Math.max(0, 1 - Math.min(local, 1 - local) * 10);
					break;
				}
				start = end;
			}
			return {
				...at(k, lift),
				scaleX: 1 + (1 - squash) * .6,
				scaleY: squash,
				angle: 0
			};
		}
		case "spin": {
			const k = easeInOutSine(p);
			const lift = Math.sin(p * Math.PI) * tossArcHeight(from, to) * .45;
			const scaleX = Math.cos(p * Math.PI * 2 * 3);
			return {
				...at(k, lift),
				scaleX,
				scaleY: 1,
				angle: 0
			};
		}
		case "toss": {
			const flight = .8;
			if (p < flight) {
				const local = p / flight;
				const k = easeInOutSine(local);
				const lift = Math.sin(local * Math.PI) * tossArcHeight(from, to);
				const grow = 1 + .35 * Math.sin(local * Math.PI);
				return {
					...at(k, lift),
					scaleX: grow,
					scaleY: grow,
					angle: 360 * easeOutCubic(local)
				};
			}
			const local = (p - flight) / .19999999999999996;
			return {
				...at(1, Math.sin(local * Math.PI) * Math.min(16, tossArcHeight(from, to) * .12)),
				scaleX: 1,
				scaleY: 1,
				angle: 0
			};
		}
	}
}
export { tokenMotionFrame as i, effectiveTokenMotion as n, tokenMotionDurationMs as r, FIRST_PLAYER_TOKEN_MOTION_KEYS as t };
