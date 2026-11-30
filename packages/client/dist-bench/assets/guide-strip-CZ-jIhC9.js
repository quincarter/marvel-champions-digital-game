import { S as typeRole, _ as signal, b as surface, d as hit, o as border } from "./tokens-73oS1jOt.js";
import { l as textStyle } from "./theme-Cwdm7LOU.js";
// src/ui/guide-strip.ts
/** Draws the strip at `rect` into `scene`'s current display list — every object it creates is torn down the same
* way the rest of that scene's own redraw already tears its children down, so nothing here outlives one frame.
* Returns each control's own rect (`GuideStripRects`) for the host's own focus route. */
function drawGuideStrip(scene, rect, content) {
	const g = scene.add.graphics();
	g.fillStyle(signal.caution.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
	g.lineStyle(border.object, surface.inkOnHue.hex, 1);
	g.strokeRect(rect.x, rect.y, rect.width, rect.height);
	const pad = 12;
	const cy = rect.y + rect.height / 2;
	const stampMeasure = scene.add.text(0, 0, "GUIDE", textStyle({
		...typeRole.label,
		size: 10
	}, surface.paper.hex)).setVisible(false);
	const stampPad = 8;
	const stampHeight = 20;
	const stampWidth = stampMeasure.width + 16;
	stampMeasure.destroy();
	scene.add.graphics().fillStyle(surface.ink.hex, 1).fillRect(rect.x + pad, cy - stampHeight / 2, stampWidth, stampHeight);
	scene.add.text(rect.x + pad + stampPad, cy, "GUIDE", textStyle({
		...typeRole.label,
		size: 10
	}, surface.paper.hex)).setOrigin(0, .5).setLetterSpacing(1);
	const stopLabel = scene.add.text(0, 0, "×", {
		...textStyle({
			...typeRole.label,
			size: 10
		}, surface.inkOnHue.hex),
		fontSize: "20px"
	}).setOrigin(.5, .5);
	const stopWidth = Math.max(hit.target, stopLabel.width + 16);
	stopLabel.setPosition(rect.x + rect.width - pad - stopWidth / 2, cy);
	scene.add.zone(rect.x + rect.width - pad - stopWidth, rect.y, stopWidth, rect.height).setOrigin(0, 0).setInteractive({ useHandCursor: true }).on("pointerup", () => content.onStop());
	const skipLabel = scene.add.text(0, 0, "Skip", textStyle({
		...typeRole.label,
		size: 12
	}, surface.inkOnHue.hex)).setOrigin(.5, .5);
	const skipWidth = Math.max(hit.target, skipLabel.width + 16);
	const skipX = rect.x + rect.width - pad - stopWidth - 8 - skipWidth;
	skipLabel.setPosition(skipX + skipWidth / 2, cy);
	scene.add.zone(skipX, rect.y, skipWidth, rect.height).setOrigin(0, 0).setInteractive({ useHandCursor: true }).on("pointerup", () => content.onSkip());
	let primaryX = skipX;
	let primaryRect = null;
	if (content.onPrimary && content.primaryLabel) {
		const primaryMeasure = scene.add.text(0, 0, content.primaryLabel, textStyle({
			...typeRole.label,
			size: 12
		}, surface.paper.hex)).setVisible(false);
		const primaryWidth = Math.max(hit.target, primaryMeasure.width + 20);
		primaryMeasure.destroy();
		const primaryHeight = Math.min(rect.height - 16, 36);
		primaryX = skipX - 8 - primaryWidth;
		scene.add.graphics().fillStyle(surface.ink.hex, 1).fillRoundedRect(primaryX, cy - primaryHeight / 2, primaryWidth, primaryHeight, 6);
		scene.add.text(0, 0, content.primaryLabel, textStyle({
			...typeRole.label,
			size: 12
		}, surface.paper.hex)).setOrigin(.5, .5).setPosition(primaryX + primaryWidth / 2, cy);
		scene.add.zone(primaryX, rect.y, primaryWidth, rect.height).setOrigin(0, 0).setInteractive({ useHandCursor: true }).on("pointerup", () => content.onPrimary?.());
		primaryRect = {
			x: primaryX,
			y: rect.y,
			width: primaryWidth,
			height: rect.height
		};
	}
	const textX = rect.x + pad + stampWidth + 10;
	const textWidth = Math.max(40, primaryX - 8 - textX);
	scene.add.text(textX, cy, content.text, textStyle(typeRole.body, surface.inkOnHue.hex)).setOrigin(0, .5).setWordWrapWidth(textWidth).setMaxLines(3);
	return {
		stop: {
			x: rect.x + rect.width - pad - stopWidth,
			y: rect.y,
			width: stopWidth,
			height: rect.height
		},
		skip: {
			x: skipX,
			y: rect.y,
			width: skipWidth,
			height: rect.height
		},
		primary: primaryRect
	};
}
export { drawGuideStrip as t };
