import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { S as typeRole, b as surface, d as hit } from "./tokens-73oS1jOt.js";
import { l as textStyle, t as caseOf } from "./theme-Cwdm7LOU.js";
import { n as McButton } from "./widgets-BW_6LTr4.js";
import { t as destroyChildren } from "./destroy-children-BzZ_i2fM.js";
import { t as OverlayMotion } from "./transitions-BhnwY3dE.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { i as onLanguageChange } from "./language-change-FOdj55m0.js";
import { c as webglHelpText, o as rendererNoticeWanted, s as markRendererNoticeSeen } from "./input-DMPENlYx.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/scenes/renderer-notice.ts
/**
* "Drawing without WebGL": a one-time notice over Title when the browser had no WebGL and the game fell back to the
* Canvas renderer by itself (`platform/renderer-options.ts`). It says why the game may run slower and look softer, and
* how to turn WebGL back on in this browser (`view/webgl-help.ts`). Launched by `maybeShowRendererNotice`
* (`scenes/renderer-notice-launch.ts`).
*
* Closing it (the button, Escape or the pad's B) is remembered on this device, so it never comes again. Its one press
* is an `McButton` (nothing fires on the lift of a swipe) and nothing here scrolls. Modeled on the sync setup prompt.
*/
var buttonType = {
	...typeRole.label,
	size: 13
};
var PANEL_MAX = 560;
var PAD = 20;
function browserStorage() {
	try {
		return globalThis.localStorage ?? null;
	} catch {
		return null;
	}
}
var RendererNoticeOverlay = class extends __webpack_exports__default.Scene {
	#buttons = [];
	#route = null;
	#motion = new OverlayMotion();
	#closed = false;
	constructor() {
		super(SCENES.rendererNotice);
	}
	create() {
		if (!rendererNoticeWanted()) {
			this.scene.stop();
			return;
		}
		this.#motion = new OverlayMotion();
		this.#closed = false;
		this.sys.setVisible(true);
		const onResize = () => this.#draw();
		this.scale.on("resize", onResize, this);
		const offLanguage = onLanguageChange(onResize);
		this.#route = new FocusRoute(this, {
			onCancel: () => this.#close(),
			primary: () => "ok"
		});
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.scale.off("resize", onResize, this);
			offLanguage();
			for (const button of this.#buttons) button.destroy();
			this.#buttons = [];
		});
		this.#draw();
	}
	/** Read by the debug snapshot (`ui/debug-dump.ts`) and the e2e specs. */
	debugState() {
		return { closed: this.#closed };
	}
	#close() {
		if (this.#closed || this.#motion.leaving) return;
		this.#closed = true;
		markRendererNoticeSeen(browserStorage());
		this.#motion.exit(this, () => this.scene.stop());
	}
	#draw() {
		if (this.#motion.leaving || this.#closed) return;
		for (const button of this.#buttons) button.destroy();
		this.#buttons = [];
		destroyChildren(this);
		const { width, height } = this.scale.gameSize;
		const stops = /* @__PURE__ */ new Map();
		const zone = this.add.zone(0, 0, width, height).setOrigin(0, 0).setInteractive();
		const scrim = this.add.graphics();
		scrim.fillStyle(surface.void.hex, .7).fillRect(0, 0, width, height);
		const ground = this.add.graphics();
		const panelWidth = Math.min(PANEL_MAX, width - 24);
		const x = Math.round((width - panelWidth) / 2);
		const narrow = width < 480;
		const ua = globalThis.navigator?.userAgent ?? "";
		const build = (scale, pad) => {
			const inner = panelWidth - pad * 2;
			const rows = [];
			const texts = [];
			const textRow = (value, style, size, gap) => {
				const object = this.add.text(x + pad, 0, value, style).setFontSize(Math.round(size * scale)).setWordWrapWidth(inner).setLineSpacing(scale < 1 ? 1 : 3);
				texts.push(object);
				rows.push({
					height: object.height + Math.round(gap * scale),
					place: (y) => object.setY(y)
				});
			};
			textRow(caseOf(typeRole.sectionHeader, t("rendererNotice.heading")), textStyle(typeRole.sectionHeader, surface.paper.hex), 20, 10);
			textRow(t("rendererNotice.body"), textStyle(typeRole.body, surface.paper.hex, .9), narrow ? 13 : 14, 12);
			textRow(t("rendererNotice.stepsHeading"), textStyle(typeRole.label, surface.paper.hex), 13, 6);
			textRow(webglHelpText(ua), textStyle(typeRole.body, surface.paper.hex, .9), narrow ? 12 : 13, 14);
			const close = () => this.#close();
			rows.push({
				height: hit.primary,
				place: (y) => {
					const buttonWidth = Math.min(inner, 220);
					const rect = {
						x: x + panelWidth - pad - buttonWidth,
						y,
						width: buttonWidth,
						height: hit.primary
					};
					this.#buttons.push(new McButton(this, {
						kind: "primary",
						label: t("rendererNotice.ok"),
						type: buttonType,
						rect,
						onClick: close
					}));
					stops.set("ok", {
						rect,
						activate: close
					});
				}
			});
			return {
				rows,
				texts
			};
		};
		const room = height - 16;
		let pad = PAD;
		let built = build(1, pad);
		for (const scale of [
			.9,
			.8,
			.7
		]) {
			if (built.rows.reduce((sum, row) => sum + row.height, 0) + pad * 2 <= room) break;
			for (const text of built.texts) text.destroy();
			pad = 12;
			built = build(scale, pad);
		}
		const panelHeight = built.rows.reduce((sum, row) => sum + row.height, 0) + pad * 2;
		const panelTop = Math.max(8, Math.round((height - panelHeight) / 2));
		let y = panelTop + pad;
		for (const row of built.rows) {
			row.place(y);
			y += row.height;
		}
		ground.fillStyle(surface.ink.hex, 1).fillRect(x, panelTop, panelWidth, panelHeight);
		ground.lineStyle(4, surface.paper.hex, 1).strokeRect(x, panelTop, panelWidth, panelHeight);
		this.children.sendToBack(ground);
		this.children.sendToBack(scrim);
		this.children.sendToBack(zone);
		this.#route?.set(["ok"], stops);
		this.#motion.enter(this, {
			scrim: [scrim],
			panels: this.children.list.filter((o) => o !== zone && o !== scrim)
		});
	}
};
export { RendererNoticeOverlay };
