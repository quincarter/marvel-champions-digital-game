// src/view/color-scheme.ts
var INK = 1315086;
/** Light value to dark value, per channel. A color not listed is the same in both schemes. */
var DARK = {
	fill: /* @__PURE__ */ new Map([
		[16052195, 3814445],
		[15393747, 3025188],
		[16777215, 4735290],
		[16775920, 4472118],
		[15920352, 3617067],
		[14998729, 2893602],
		[14998726, 2827809],
		[14275261, 2499101],
		[1315084, 14208957]
	]),
	line: /* @__PURE__ */ new Map([[INK, 14208957]]),
	text: /* @__PURE__ */ new Map([[INK, 15788507], [13111342, 16756152]])
};
var LIGHT = {
	fill: invert(DARK.fill),
	line: invert(DARK.line),
	text: invert(DARK.text)
};
function invert(map) {
	return new Map([...map].map(([light, dark]) => [dark, light]));
}
/** `color` as drawn in `to`, given it was chosen for `from` (`light` for every token in `tokens.ts`). */
function schemeColor(color, channel, to, from = "light") {
	if (from === to) return color;
	return (to === "dark" ? DARK : LIGHT)[channel].get(color) ?? color;
}
/** Whether `color` is one a scheme swap changes in `channel`, in either scheme: what a live recolor has to track. */
function isSchemeColor(color, channel) {
	return DARK[channel].has(color) || LIGHT[channel].has(color);
}
/**
* The same for a CSS color string: `#rrggbb`, `#rgb` or `rgba(r,g,b,a)` (what `cssOf` writes). Anything else (a named
* color, `transparent`) is returned unchanged.
*/
function schemeCss(css, channel, to, from = "light") {
	if (from === to) return css;
	const parsed = parseCss(css);
	if (!parsed) return css;
	const next = schemeColor(parsed.color, channel, to, from);
	if (next === parsed.color) return css;
	if (parsed.alpha === null) return `#${next.toString(16).padStart(6, "0")}`;
	return `rgba(${next >> 16 & 255},${next >> 8 & 255},${next & 255},${parsed.alpha})`;
}
function parseCss(css) {
	const text = css.trim().toLowerCase();
	const long = /^#([0-9a-f]{6})$/.exec(text);
	if (long) return {
		color: Number.parseInt(long[1], 16),
		alpha: null
	};
	const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(text);
	if (short) return {
		color: Number.parseInt(`${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`, 16),
		alpha: null
	};
	const rgba = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(text);
	if (!rgba) return null;
	return {
		color: Number(rgba[1]) << 16 | Number(rgba[2]) << 8 | Number(rgba[3]),
		alpha: rgba[4] ?? null
	};
}
var current = "light";
var listeners = /* @__PURE__ */ new Set();
/** The scheme every draw call is getting now. */
function colorScheme() {
	return current;
}
/** Switch schemes; listeners (the Phaser bridge, the toggle button) hear about a real change only. */
function setColorScheme(next) {
	if (next === current) return;
	const previous = current;
	current = next;
	for (const listener of listeners) listener(next, previous);
}
function onColorSchemeChange(listener) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}
/** The scheme a `darkMode` setting asks for. */
var colorSchemeOf = (darkMode) => darkMode ? "dark" : "light";
export { schemeColor as a, onColorSchemeChange as i, colorSchemeOf as n, schemeCss as o, isSchemeColor as r, setColorScheme as s, colorScheme as t };
