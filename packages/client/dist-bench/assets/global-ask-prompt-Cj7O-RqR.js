import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { S as typeRole, b as surface, d as hit } from "./tokens-73oS1jOt.js";
import { l as textStyle, t as caseOf } from "./theme-Cwdm7LOU.js";
import { n as McButton } from "./widgets-BW_6LTr4.js";
import { t as destroyChildren } from "./destroy-children-BzZ_i2fM.js";
import { t as OverlayMotion } from "./transitions-BhnwY3dE.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { c as turnOffGlobalStats, l as turnOnGlobalStats, r as finishedIdsOf } from "./global-consent-DAJNIse5.js";
import { i as askAnswerAllowed, n as GLOBAL_ASK_BUTTONS, r as GLOBAL_ASK_TITLE, t as GLOBAL_ASK_BODY } from "./global-ask-D-4ePsxE.js";
import { f as syncSetupButtonSpan } from "./sync-setup-prompt-CALtQZ0m.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/scenes/global-ask-prompt.ts
/**
* The one-time "Share your results?" question for the global win rates, launched over Title by
* `maybeAskGlobalStats` (`scenes/global-ask-launch.ts`), which decides whether it is due.
*
* It says exactly what is sent and offers two buttons of equal weight: Share and No thanks. Neither is drawn as the
* forward action and Start presses neither, so declining is as easy as accepting. Escape is No thanks. Either answer
* is remembered at once through `global-stats/global-consent.ts` (Share by `turnOnGlobalStats` with the games already
* finished, so they are never sent), and the question never comes again. Every press is an `McButton` (nothing fires
* on the lift of a swipe) and nothing here scrolls.
*/
var buttonType = {
	...typeRole.label,
	size: 13
};
var PANEL_MAX = 520;
var PAD = 20;
var GlobalStatsPromptOverlay = class extends __webpack_exports__default.Scene {
	#buttons = [];
	#route = null;
	#motion = new OverlayMotion();
	#answered = false;
	/** When the question opened (ms), so a stray press in its first moments is ignored. */
	#openedAt = 0;
	constructor() {
		super(SCENES.globalStatsPrompt);
	}
	create() {
		this.#motion = new OverlayMotion();
		this.#answered = false;
		this.#openedAt = performance.now();
		const onResize = () => this.#draw();
		this.scale.on("resize", onResize, this);
		this.#route = new FocusRoute(this, { onCancel: () => void this.#answer("decline") });
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.scale.off("resize", onResize, this);
			for (const button of this.#buttons) button.destroy();
			this.#buttons = [];
		});
		this.#draw();
	}
	async #answer(answer) {
		if (this.#answered || this.#motion.leaving || !askAnswerAllowed(this.#openedAt, performance.now())) return;
		this.#answered = true;
		if (answer === "decline") turnOffGlobalStats();
		else try {
			turnOnGlobalStats(finishedIdsOf(await appSession().store.listSaves()));
		} catch {}
		if (this.sys.isActive()) this.#motion.exit(this, () => this.scene.stop());
	}
	#draw() {
		if (this.#motion.leaving) return;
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
		const inner = panelWidth - 40;
		const buttons = syncSetupButtonSpan(x + PAD, inner);
		const rows = [];
		const textRow = (value, style, size, gap) => {
			const object = this.add.text(x + PAD, 0, value, style).setFontSize(size).setWordWrapWidth(inner).setLineSpacing(3);
			rows.push({
				height: object.height + gap,
				place: (y) => object.setY(y)
			});
		};
		const buttonRow = (id, label, answer) => {
			const onClick = () => void this.#answer(answer);
			rows.push({
				height: hit.primary + 10,
				place: (y) => {
					const rect = {
						x: buttons.x,
						y,
						width: buttons.width,
						height: hit.primary
					};
					this.#buttons.push(new McButton(this, {
						kind: "secondary",
						label,
						type: buttonType,
						rect,
						onClick
					}));
					stops.set(id, {
						rect,
						activate: onClick
					});
				}
			});
		};
		textRow(caseOf(typeRole.sectionHeader, GLOBAL_ASK_TITLE), textStyle(typeRole.sectionHeader, surface.paper.hex), 20, 10);
		textRow(GLOBAL_ASK_BODY, textStyle(typeRole.body, surface.paper.hex, .9), 14, 14);
		buttonRow("share", GLOBAL_ASK_BUTTONS.share, "share");
		buttonRow("decline", GLOBAL_ASK_BUTTONS.decline, "decline");
		const panelHeight = rows.reduce((sum, row) => sum + row.height, 0) + 40;
		const panelTop = Math.max(8, Math.round((height - panelHeight) / 2));
		let y = panelTop + PAD;
		for (const row of rows) {
			row.place(y);
			y += row.height;
		}
		ground.fillStyle(surface.ink.hex, 1).fillRect(x, panelTop, panelWidth, panelHeight);
		ground.lineStyle(4, surface.paper.hex, 1).strokeRect(x, panelTop, panelWidth, panelHeight);
		this.children.sendToBack(ground);
		this.children.sendToBack(scrim);
		this.children.sendToBack(zone);
		this.#route?.set(["share", "decline"], stops);
		this.#motion.enter(this, {
			scrim: [scrim],
			panels: this.children.list.filter((o) => o !== zone && o !== scrim)
		});
	}
};
export { GlobalStatsPromptOverlay };
