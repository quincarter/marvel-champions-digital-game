import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { a as issueStoryFor, c as storyFor } from "./story-BYbBQe1z.js";
import { a as campaignFrame, c as drawPicture, d as speechBubble, f as villainPicture, o as campaignPagePicture } from "./campaign-chrome-CWcGWpa0.js";
import { r as ensurePictureLoaded } from "./pictures-WLbUCBA8.js";
import { t as coverCropFavoringBeats } from "./comic-crop-DzzCMzeo.js";
import { S as typeRole, a as accent, b as surface, s as dotGrid } from "./tokens-73oS1jOt.js";
import { l as textStyle } from "./theme-Cwdm7LOU.js";
import { d as dashedRect, v as paintDotGrid } from "./widgets-BW_6LTr4.js";
import { t as destroyChildren } from "./destroy-children-BzZ_i2fM.js";
import { t as OverlayMotion } from "./transitions-BhnwY3dE.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { n as specsForShortcuts } from "./glyph-hints-EN0xHyr5.js";
import { t as bindExtraInput } from "./extra-input-DVu6WJ6l.js";
import { n as createHints } from "./pad-hints-BhO-DCf_.js";
// src/scenes/campaign/beat.ts
/**
* C04 — the in-game beat: a villain flipping to a new stage, told as a comic splash over the Board (launched by
* `scenes/board.ts`'s guarded hook, `#tryOpenCampaignBeat`, off `view/campaign-beat-model.ts`'s pure detection).
*
* Static — launched once with `CampaignBeatData` and never subscribes to the store, unlike the villain-phase
* walkthrough this can run alongside: the flip already happened, this only narrates it. Dismisses on a tap
* anywhere or after a few seconds (`OverlayMotion`, no auto-dismiss under reduced motion — the same contract
* `scenes/villain-phase.ts`'s own "REDUCED MOTION" section documents).
*/
/** How long the splash stays up before dismissing itself, at normal motion. */
var AUTO_CLOSE_DELAY_MS = 4e3;
var ROMAN = [
	"",
	"I",
	"II",
	"III",
	"IV",
	"V",
	"VI",
	"VII",
	"VIII"
];
var roman = (n) => ROMAN[n] ?? String(n);
function stagePanelCropFor(pages, ref) {
	if (!pages || !ref) return null;
	const pageIndex = pages.findIndex((candidate) => candidate.file === ref.page);
	const page = pages[pageIndex];
	const beat = page?.beats[ref.beatIndex];
	if (!page || !beat) return null;
	return {
		file: page.file,
		width: page.width,
		height: page.height,
		rect: beat.panel,
		beats: [beat.panel],
		pageNumber: pageIndex + 1
	};
}
/** Draws a `StagePanelCrop` cover-fit into `rect`, the same crop math The Run's own page crop uses (`scenes/
* campaign/run.ts`'s `drawPageCrop`) — here for one panel instead of an issue's whole page slice. Null while the
* page's art hasn't loaded (or has none); `onReady` is `ensurePictureLoaded`'s redraw hook. */
function drawStagePanelPicture(scene, campaignId, crop, rect, onReady) {
	if (rect.width <= 0 || rect.height <= 0) return null;
	const picture = campaignPagePicture(campaignId, crop.file);
	if (!picture) return null;
	const key = ensurePictureLoaded(scene, picture, onReady);
	if (!key) return null;
	const fit = coverCropFavoringBeats(crop, rect);
	return scene.add.image(rect.x - fit.cropX * fit.scale, rect.y - fit.cropY * fit.scale, key).setOrigin(0, 0).setScale(fit.scale).setCrop(fit.cropX, fit.cropY, fit.cropWidth, fit.cropHeight);
}
var CampaignBeatOverlay = class extends __webpack_exports__default.Scene {
	#data;
	#motion = new OverlayMotion();
	#closeTimer = null;
	#hints = null;
	constructor() {
		super(SCENES.campaignBeat);
	}
	create(data) {
		this.#data = data;
		this.#motion = new OverlayMotion();
		this.#hints = createHints(this);
		const close = () => this.#close();
		bindExtraInput(this, {
			keys: {
				enter: close,
				" ": close,
				escape: close
			},
			intents: {
				activate: close,
				cancel: close,
				pause: close,
				view: close,
				inspect: close
			}
		});
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.#closeTimer?.remove();
			this.#closeTimer = null;
		});
		this.scale.on("resize", this.#draw, this);
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => this.scale.off("resize", this.#draw, this));
		this.#draw();
		if (!appSession().settings.reducedMotion) this.#closeTimer = this.time.delayedCall(AUTO_CLOSE_DELAY_MS, () => this.#close());
	}
	#close() {
		this.#motion.exit(this, () => this.scene.stop());
	}
	#draw() {
		if (this.#motion.leaving) return;
		this.#hints?.reset();
		destroyChildren(this);
		const { width, height, topBar, phone } = campaignFrame(this);
		const story = issueStoryFor(this.#data.campaignId, this.#data.nodeId);
		const line = story?.stageLines[this.#data.stage] ?? "";
		const note = story?.stageNotes?.[this.#data.stage];
		const pages = storyFor(this.#data.campaignId)?.pages;
		const panelCrop = stagePanelCropFor(pages, story?.stagePanels?.[this.#data.stage]);
		this.add.rectangle(0, 0, width, height, surface.paper.hex).setOrigin(0, 0);
		paintDotGrid(this, {
			x: 0,
			y: topBar,
			width,
			height: height - topBar
		}, "paper", dotGrid.onPaper);
		const panelsFrom = this.children.list.length;
		const frameGutter = 24;
		const frameRects = [{
			x: frameGutter,
			y: topBar + frameGutter,
			width: (width - 72) / 2,
			height: height - topBar - 48
		}, {
			x: 48 + (width - 72) / 2,
			y: topBar + frameGutter,
			width: (width - 72) / 2,
			height: height - topBar - 48
		}];
		const frames = this.add.graphics();
		for (const frameRect of frameRects) dashedRect(frames, frameRect, 1, surface.ink.hex);
		frames.setAlpha(.15);
		this.add.rectangle(0, 0, width, topBar, surface.ink.hex).setOrigin(0, 0);
		const chip = this.add.text(0, topBar / 2, `ROUND ${this.#data.round}`, textStyle({
			...typeRole.barTitle,
			size: 15
		}, surface.paper.hex)).setOrigin(0, .5);
		const chipPad = 22;
		const chipWidth = chip.width + chipPad;
		this.add.rectangle(chipPad / 2, topBar / 2, chipWidth, 26, accent.heroRed.hex).setOrigin(0, .5);
		chip.setX(chipPad / 2 + (chipWidth - chip.width) / 2);
		this.children.bringToTop(chip);
		const titleX = chipPad + chipWidth + 14;
		this.add.text(titleX, topBar / 2, `${this.#data.villainName.toUpperCase()} ${roman(this.#data.stage)}`, textStyle({
			...typeRole.barTitle,
			size: 20
		}, surface.paper.hex)).setOrigin(0, .5);
		const splashRect = phone ? {
			x: 0,
			y: topBar,
			width,
			height: Math.min(height - topBar, width * .72)
		} : (() => {
			const maxHeight = height - topBar - 48;
			let splashWidth = Math.min(width * .62, 900);
			let splashHeight = splashWidth * .656;
			if (splashHeight > maxHeight) {
				splashHeight = maxHeight;
				splashWidth = splashHeight / .656;
			}
			return {
				x: (width - splashWidth) / 2,
				y: topBar + Math.max(frameGutter, (height - topBar - splashHeight) / 2 - 10),
				width: splashWidth,
				height: splashHeight
			};
		})();
		const cx = splashRect.x + splashRect.width / 2;
		const cy = splashRect.y + splashRect.height / 2;
		const local = phone ? splashRect : {
			x: -splashRect.width / 2,
			y: -splashRect.height / 2,
			width: splashRect.width,
			height: splashRect.height
		};
		const splashGroup = phone ? null : this.add.container(cx, cy).setAngle(-1.5);
		const splashBg = this.add.rectangle(local.x, local.y, local.width, local.height, surface.ink.hex).setOrigin(0, 0);
		const splashImage = panelCrop ? drawStagePanelPicture(this, this.#data.campaignId, panelCrop, local, () => this.#draw()) : drawPicture(this, villainPicture(this.#data.scenarioId), local, () => this.#draw(), { focusY: .3 });
		const border = this.add.graphics();
		border.lineStyle(4, surface.ink.hex, 1).strokeRect(local.x, local.y, local.width, local.height);
		const tagText = `STAGE ${roman(this.#data.stage)}`;
		const tag = this.add.text(0, 0, tagText, textStyle({
			...typeRole.barTitle,
			size: 14
		}, surface.paper.hex));
		const tagRect = {
			x: local.x + (phone ? 8 : 0),
			y: local.y + (phone ? 8 : 0),
			width: tag.width + 18,
			height: 24
		};
		const tagBg = this.add.rectangle(tagRect.x, tagRect.y, tagRect.width, tagRect.height, accent.heroRed.hex).setOrigin(0, 0);
		tag.setPosition(tagRect.x + 9, tagRect.y + 5);
		this.children.bringToTop(tag);
		splashGroup?.add([
			splashBg,
			...splashImage ? [splashImage] : [],
			border,
			tagBg,
			tag
		]);
		const bubbleWidth = phone ? width - 24 : Math.min(440, width - 48);
		const bubbleX = phone ? 12 : splashRect.x + splashRect.width - bubbleWidth * .62;
		const bubbleY = phone ? splashRect.y + splashRect.height + 12 : splashRect.y + splashRect.height - 20;
		let bubbleBottom = bubbleY;
		if (line) {
			const { rect: bubbleRect } = speechBubble(this, bubbleX, bubbleY, bubbleWidth, line, {
				tail: "none",
				size: phone ? 15 : 19
			});
			bubbleBottom = bubbleRect.y + bubbleRect.height;
		}
		const noteLead = panelCrop ? `PANEL FROM PAGE ${panelCrop.pageNumber}` : note;
		const noteText = noteLead ? `${noteLead} · TAP ANYWHERE` : "TAP ANYWHERE";
		const noteY = phone ? bubbleBottom + 10 : splashRect.y + splashRect.height + 8;
		const noteX = phone ? 0 : splashRect.x;
		const noteLabel = this.add.text(0, 0, noteText.toUpperCase(), textStyle({
			...typeRole.label,
			size: 12
		}, surface.paper.hex)).setOrigin(0, 0).setWordWrapWidth(width - 24);
		const noteBg = this.add.rectangle(0, 0, phone ? width : noteLabel.width + 16, noteLabel.height + 8, surface.ink.hex).setOrigin(0, 0);
		noteBg.setPosition(noteX, noteY);
		noteLabel.setPosition(noteX + (phone ? 12 : 8), noteY + 4);
		this.children.bringToTop(noteLabel);
		this.#hints?.custom((_set, snapshot) => specsForShortcuts(["activate"], snapshot), Math.max(16, noteBg.height - 4), ({ width: glyphWidth }) => ({
			x: phone ? width - 12 - glyphWidth : noteX + noteBg.width + 8,
			y: noteY + noteBg.height / 2
		}), { ground: "paper" });
		const tapZone = this.add.zone(0, 0, width, height).setOrigin(0, 0).setInteractive();
		tapZone.on("pointerup", () => this.#close());
		this.children.sendToBack(tapZone);
		this.#motion.enter(this, { panels: this.children.list.slice(panelsFrom) });
	}
};
export { CampaignBeatOverlay };
