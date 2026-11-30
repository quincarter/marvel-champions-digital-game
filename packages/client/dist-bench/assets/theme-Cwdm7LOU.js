import { a as accent, b as surface, c as font, f as ink, o as border } from "./tokens-73oS1jOt.js";
// src/ui/theme.ts
/**
* Bangers is a hand-lettered, slanted face — its rightmost glyphs (the tail of a
* cursive "T", the lean on "Y"/"D"/"N"…) draw past the metrics-reported advance
* width Phaser measures the text box from, so a right-aligned or tightly-fit
* container clips them ("READY", "EXHAUSTED", "DISCOUNT" losing their last
* glyph's right edge — found on the Rules overlay's Card list/Glossary tabs).
* A few px of right padding gives the slant somewhere to draw without changing
* the glyphs' own left-origin position (Phaser's text canvas only grows to the
* right when `padding.left` is 0, so origin-0 callers never shift).
*/
var BANGERS_RIGHT_PADDING = 6;
var solid = (fill, text, stroke, strokeWidth) => ({
	fill,
	fillAlpha: 1,
	text,
	textAlpha: ink.body,
	stroke,
	strokeWidth,
	dashed: false
});
/**
* The state matrix. `unavailable` never hides anything: it keeps the control in
* place and drops its ink, because the board must not reflow while the player
* is deciding ("dim, don't hide").
*/
function skin(kind, state) {
	switch (kind) {
		case "primary": switch (state) {
			case "hover": return solid(accent.redDeep.hex, surface.paper.hex, accent.redDeep.hex, border.object);
			case "unavailable": return {
				...solid(surface.paper.hex, surface.ink.hex, surface.ink.hex, border.object),
				textAlpha: ink.disabled
			};
			default: return solid(accent.heroRed.hex, surface.paper.hex, accent.heroRed.hex, border.object);
		}
		case "secondary": switch (state) {
			case "hover": return solid(surface.ink.hex, surface.paper.hex, surface.ink.hex, border.control);
			case "selected": return solid(surface.ink.hex, surface.paper.hex, surface.ink.hex, border.control);
			case "unavailable": return {
				...solid(surface.paper.hex, surface.ink.hex, surface.ink.hex, border.control),
				textAlpha: ink.disabled
			};
			default: return solid(surface.paper.hex, surface.ink.hex, surface.ink.hex, border.control);
		}
		case "quiet": switch (state) {
			case "hover": return {
				...solid(surface.parchment.hex, surface.ink.hex, surface.ink.hex, border.detail),
				textAlpha: ink.body
			};
			case "unavailable": return {
				...solid(surface.paper.hex, surface.ink.hex, surface.ink.hex, border.detail),
				textAlpha: ink.disabled,
				dashed: true
			};
			default: return {
				...solid(surface.paper.hex, surface.ink.hex, surface.ink.hex, border.detail),
				textAlpha: ink.secondary
			};
		}
		case "onInk": switch (state) {
			case "hover": return solid(accent.heroRed.hex, surface.paper.hex, accent.heroRed.hex, border.control);
			case "selected": return solid(accent.heroRed.hex, surface.paper.hex, accent.heroRed.hex, border.control);
			case "unavailable": return {
				...solid(surface.ink.hex, surface.paper.hex, surface.paper.hex, border.control),
				textAlpha: ink.disabled
			};
			default: return {
				...solid(surface.ink.hex, surface.paper.hex, surface.paper.hex, border.control),
				textAlpha: ink.body
			};
		}
		case "card": switch (state) {
			case "hover": return solid(surface.card.hex, surface.ink.hex, accent.heroRed.hex, border.object);
			case "selected": return solid(surface.card.hex, surface.ink.hex, accent.heroRed.hex, border.object);
			case "unavailable": return {
				...solid(surface.card.hex, surface.ink.hex, surface.ink.hex, border.object),
				fillAlpha: ink.illegal,
				textAlpha: ink.illegal
			};
			default: return solid(surface.card.hex, surface.ink.hex, surface.ink.hex, border.object);
		}
		case "rail":
			if (state === "selected") return solid(surface.ink.hex, surface.paper.hex, surface.ink.hex, border.detail);
			if (state === "unavailable") return {
				...solid(surface.parchment.hex, surface.ink.hex, surface.ink.hex, border.detail),
				textAlpha: ink.disabled,
				dashed: true
			};
			return {
				...solid(surface.parchment.hex, surface.ink.hex, surface.ink.hex, border.detail),
				textAlpha: ink.label
			};
	}
}
/**
* The color to draw a shape (an icon's triangle, a bar, a dot) in when its text color is `color`. A button's skin gives
* paper or ink as the *text* color, and text keeps paper bright in dark mode; a filled shape goes through `fillStyle`,
* which turns paper into the charcoal ground and so left a paper icon on an ink button dark on dark (the replay
* transport's arrows, #1067). `paperOnInk` and `inkMark` are the same two colors to the eye that no scheme swaps wrongly:
* paper stays bright on ink or red, ink turns cream on a charcoal ground.
*/
function markColor(color) {
	if (color === surface.paper.hex) return surface.paperOnInk.hex;
	if (color === surface.ink.hex) return surface.inkMark.hex;
	return color;
}
/**
* Text resolution. Phaser 4 has no game-level text resolution, so it is set per
* text object — which means it belongs here, where every text object in the app
* is created, rather than being repeated in each scene.
*/
var textResolution = 1;
function setTextResolution(value) {
	textResolution = value;
}
/** The resolution every text object is created at right now — for anything that rasterizes text itself (`art/card-face.ts`). */
var currentTextResolution = () => textResolution;
/**
* A `TypeSpec`'s font stack as a CSS `font-family` value, shared by every
* text object Phaser draws and by the one DOM element in the app
* (`McTextInput`'s rexUI `InputText`), so a seed field's digits render in the
* same mono face as the rest of the app's specs and tokens.
*/
function fontFamilyOf(spec) {
	return `"${spec.family}", ${spec.family === font.mono ? "monospace" : "sans-serif"}`;
}
/** A `TypeSpec` as a Phaser text style. */
function textStyle(spec, color, alpha = 1) {
	return {
		fontFamily: fontFamilyOf(spec),
		fontSize: `${spec.size}px`,
		fontStyle: spec.weight === 400 ? "normal" : `${spec.weight}`,
		color: cssOf(color, alpha),
		resolution: textResolution,
		...spec.letterSpacing ? { letterSpacing: spec.letterSpacing } : {},
		...spec.family === font.display ? { padding: { right: BANGERS_RIGHT_PADDING } } : {}
	};
}
/**
* A `TypeSpec` as `art/card-face.ts` paints it: the same family, weight, letter spacing and Bangers padding
* `textStyle` would give a Phaser `Text`, as plain data a worker can take.
*/
function faceFontOf(spec) {
	return {
		family: fontFamilyOf(spec),
		size: spec.size,
		weight: spec.weight,
		letterSpacing: spec.letterSpacing,
		padRight: spec.family === font.display ? BANGERS_RIGHT_PADDING : 0,
		uppercase: spec.uppercase
	};
}
/** A Phaser color number as a CSS string, optionally with alpha. */
function cssOf(color, alpha = 1) {
	const hex = `#${color.toString(16).padStart(6, "0")}`;
	if (alpha >= 1) return hex;
	return `rgba(${color >> 16 & 255},${color >> 8 & 255},${color & 255},${alpha})`;
}
/** Uppercases per the type spec, so a label is never shouted by accident. */
var caseOf = (spec, text) => spec.uppercase ? text.toUpperCase() : text;
export { fontFamilyOf as a, skin as c, faceFontOf as i, textStyle as l, cssOf as n, markColor as o, currentTextResolution as r, setTextResolution as s, caseOf as t };
