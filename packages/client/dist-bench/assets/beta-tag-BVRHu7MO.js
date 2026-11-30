import { S as typeRole, a as accent, b as surface, c as font } from "./tokens-73oS1jOt.js";
import { n as BETA_TAG_TEXT, t as BETA_TAG_SIZE } from "./beta-tag-DID-bXLI.js";
import { l as textStyle } from "./theme-Cwdm7LOU.js";
// src/ui/beta-tag.ts
/** The tag with its left edge at `x` and vertically centred on `centerY`; returns its rect, or null when tags are off. */
function drawBetaTag(scene, x, centerY, depth) {
	const rect = {
		x: Math.round(x),
		y: Math.round(centerY - BETA_TAG_SIZE.height / 2),
		width: BETA_TAG_SIZE.width,
		height: BETA_TAG_SIZE.height
	};
	const ground = scene.add.graphics();
	ground.fillStyle(accent.heroRed.hex, .28).fillRoundedRect(rect.x, rect.y, rect.width, rect.height, 4);
	ground.lineStyle(1.5, accent.heroRed.hex, 1).strokeRoundedRect(rect.x, rect.y, rect.width, rect.height, 4);
	const label = scene.add.text(rect.x + rect.width / 2, rect.y + rect.height / 2, BETA_TAG_TEXT, textStyle({
		...typeRole.mono,
		family: font.mono,
		size: 9,
		weight: 700,
		letterSpacing: 1
	}, surface.paper.hex)).setOrigin(.5, .5);
	if (depth !== void 0) {
		ground.setDepth(depth);
		label.setDepth(depth);
	}
	return rect;
}
/** The tag just right of `text` (its bounds, wherever its origin is); null when tags are off or it would pass `maxRight`. */
function drawBetaTagBeside(scene, text, maxRight = Infinity) {
	const bounds = text.getBounds();
	const x = bounds.right + 8;
	if (x + BETA_TAG_SIZE.width > maxRight) return null;
	return drawBetaTag(scene, x, bounds.centerY, text.depth);
}
export { drawBetaTagBeside as t };
