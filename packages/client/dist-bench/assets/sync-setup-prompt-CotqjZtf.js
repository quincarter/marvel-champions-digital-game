import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { S as typeRole, b as surface, d as hit } from "./tokens-73oS1jOt.js";
import { l as textStyle, t as caseOf } from "./theme-Cwdm7LOU.js";
import { n as McButton } from "./widgets-BW_6LTr4.js";
import { t as destroyChildren } from "./destroy-children-BzZ_i2fM.js";
import { t as OverlayMotion } from "./transitions-BhnwY3dE.js";
import { i as setToasts } from "./toast-state-C_KDgVKn.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { d as formFactorFor } from "./layout-DGbpO-ga.js";
import { d as syncSetupBody, f as syncSetupButtonSpan, h as syncSetupTitle, m as syncSetupLater, o as syncNoticeBody, p as syncSetupButtons, r as markSyncPromptAnswered, s as syncNoticeHeading, t as SYNC_NOTICE_HOLD_MS, u as syncSetupAnswerOutcome } from "./sync-setup-prompt-CALtQZ0m.js";
import { r as syncService } from "./sync-wiring-BBYZaimw.js";
import { t as drawBetaTagBeside } from "./beta-tag-BVRHu7MO.js";
import { i as openExternal, r as isNativeShell } from "./platform-gHsC5gzk.js";
import { n as syncInfoUrl, t as SYNC_INFO_LABEL } from "./sync-info-link-C7wlIeJl.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/scenes/sync-setup-prompt.ts
/**
* The one-time "Set up cross-device sync?" prompt (issue #276, step 2) and the note that follows its "Not now".
*
* The prompt is launched over Title by `maybeShowSyncSetupPrompt` (`scenes/sync-setup-prompt-launch.ts`), which decides
* whether it is due (`view/sync-setup-prompt.ts`). It says what sync does and offers Set up, Join with a code and Not
* now. Set up and Join hand over to the Sync across devices screen (`scenes/sync-data.ts`, opened at the setup or the
* join step), so the recovery code, its acknowledge and the join field are that screen's, not copies of them; the prompt
* steps aside while it is up and closes once sync is on (it comes back if the player backs out without turning it on).
*
* Any answer is remembered at once (`mcsync.prompted`), so it never comes again. Escape is Not now. While it is up it
* owns the keyboard and the pad (`conflictPromptOwnsInput`), like the conflict prompt. Every press is an `McButton`
* (nothing fires on the lift of a swipe) and nothing here scrolls.
*
* "Not now" launches `SyncSetupNotice`: a few seconds of text along the bottom edge saying where to find sync later. It
* takes no input, so a tap lands on the screen under it (`CHROME_SCENES`).
*/
var buttonType = {
	...typeRole.label,
	size: 13
};
/** "More information" is smaller than the three answers. */
var infoType = {
	...typeRole.label,
	size: 11
};
var PANEL_MAX = 520;
var PAD = 20;
var SOURCE = "sync-setup-notice";
function browserStorage() {
	try {
		return globalThis.localStorage ?? null;
	} catch {
		return null;
	}
}
var SyncSetupPromptOverlay = class extends __webpack_exports__default.Scene {
	#buttons = [];
	#route = null;
	#motion = new OverlayMotion();
	#answered = false;
	constructor() {
		super(SCENES.syncSetupPrompt);
	}
	create() {
		this.#motion = new OverlayMotion();
		this.#answered = false;
		this.sys.setVisible(true);
		const onResize = () => this.#draw();
		this.scale.on("resize", onResize, this);
		this.#route = new FocusRoute(this, {
			blocked: () => this.scene.isActive(SCENES.syncData),
			onCancel: () => this.#answer("not-now"),
			primary: () => "set-up"
		});
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.scale.off("resize", onResize, this);
			for (const button of this.#buttons) button.destroy();
			this.#buttons = [];
		});
		this.#draw();
	}
	#answer(answer) {
		if (this.#answered || this.#motion.leaving) return;
		this.#answered = true;
		markSyncPromptAnswered(browserStorage());
		const outcome = syncSetupAnswerOutcome(answer);
		if (outcome.openSyncScreen) {
			this.#openSync(outcome.openSyncScreen);
			return;
		}
		if (outcome.notice) this.scene.launch(SCENES.syncSetupNotice);
		this.#motion.exit(this, () => this.scene.stop());
	}
	/** The sync screen draws its own full-screen panel; this one steps aside until it closes. */
	#openSync(start) {
		this.input.enabled = false;
		this.sys.setVisible(false);
		this.scene.launch(SCENES.syncData, { start });
		this.scene.get(SCENES.syncData)?.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			if (!this.sys.isActive()) return;
			if (syncService().isOn()) {
				this.input.enabled = true;
				this.#motion.exit(this, () => this.scene.stop(), 0);
				return;
			}
			this.#answered = false;
			this.input.enabled = true;
			this.sys.setVisible(true);
			this.#draw();
		});
	}
	#draw() {
		if (this.#motion.leaving || this.#answered) return;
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
		const textRow = (value, style, size, gap, afterPlace) => {
			const object = this.add.text(x + PAD, 0, value, style).setFontSize(size).setWordWrapWidth(inner).setLineSpacing(3);
			rows.push({
				height: object.height + gap,
				place: (y) => {
					object.setY(y);
					afterPlace?.(object);
				}
			});
		};
		const infoRow = () => {
			const open = () => openExternal(syncInfoUrl(globalThis.location?.href ?? "", isNativeShell()));
			rows.push({
				height: hit.target + 10,
				place: (y) => {
					const info = syncSetupButtonSpan(buttons.x, buttons.width, 200);
					const rect = {
						x: info.x,
						y,
						width: info.width,
						height: hit.target
					};
					this.#buttons.push(new McButton(this, {
						kind: "secondary",
						label: SYNC_INFO_LABEL,
						type: infoType,
						rect,
						onClick: open
					}));
					stops.set("more-info", {
						rect,
						activate: open
					});
				}
			});
		};
		const buttonRow = (id, label, primary, answer) => {
			const onClick = () => this.#answer(answer);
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
						kind: primary ? "primary" : "secondary",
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
		textRow(caseOf(typeRole.sectionHeader, syncSetupTitle()), textStyle(typeRole.sectionHeader, surface.paper.hex), 20, 10, (title) => drawBetaTagBeside(this, title, x + panelWidth - PAD));
		textRow(syncSetupBody(), textStyle(typeRole.body, surface.paper.hex, .9), 14, 10);
		textRow(syncSetupLater(), textStyle(typeRole.body, surface.paper.hex, .85), 12, 10);
		infoRow();
		buttonRow("set-up", syncSetupButtons.setUp, true, "set-up");
		buttonRow("join", syncSetupButtons.join, false, "join");
		buttonRow("not-now", syncSetupButtons.notNow, false, "not-now");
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
		this.#route?.set([
			"set-up",
			"join",
			"not-now",
			"more-info"
		], stops);
		this.#motion.enter(this, {
			scrim: [scrim],
			panels: this.children.list.filter((o) => o !== zone && o !== scrim)
		});
	}
};
/**
* The note after "Not now": where sync lives later. Stops itself after `SYNC_NOTICE_HOLD_MS`. It draws nothing: it
* times the note and publishes it (`ui/toast-state.ts`) for `mc-toast` in the chrome layer, along the bottom edge.
*/
var SyncSetupNotice = class extends __webpack_exports__default.Scene {
	#tweens = [];
	#timer = null;
	constructor() {
		super(SCENES.syncSetupNotice);
	}
	create() {
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			for (const tween of this.#tweens) tween.stop();
			this.#tweens = [];
			this.#timer?.remove(false);
			setToasts(SOURCE, []);
		});
		const { width, height } = this.scale.gameSize;
		const phone = formFactorFor(width, height) === "phone" || formFactorFor(width, height) === "phoneLandscape";
		const margin = phone ? 8 : 16;
		const boxWidth = phone ? width - 2 * margin : Math.min(480, width - 2 * margin);
		const publish = (dy) => setToasts(SOURCE, [{
			key: SOURCE,
			variant: "notice",
			box: {
				x: Math.round((width - boxWidth) / 2),
				y: 0,
				width: boxWidth,
				height: 0
			},
			anchor: "bottom",
			bottom: margin,
			alpha: 1,
			dx: 0,
			dy,
			heading: syncNoticeHeading(),
			body: syncNoticeBody(),
			accent: "paper",
			icon: null,
			phone
		}]);
		const stop = () => {
			if (this.sys.isActive()) this.scene.stop();
		};
		if (appSession().settings.reducedMotion) {
			publish(0);
			this.#timer = this.time.delayedCall(SYNC_NOTICE_HOLD_MS, stop);
			return;
		}
		const away = 200;
		const state = { y: away };
		publish(away);
		this.#tweens.push(this.tweens.add({
			targets: state,
			y: 0,
			duration: 260,
			ease: "Back.easeOut",
			onUpdate: () => publish(state.y),
			onComplete: () => {
				this.#tweens.push(this.tweens.add({
					targets: state,
					y: away,
					delay: SYNC_NOTICE_HOLD_MS,
					duration: 260,
					ease: "Quad.easeIn",
					onUpdate: () => publish(state.y),
					onComplete: stop
				}));
			}
		}));
	}
};
export { SyncSetupNotice, SyncSetupPromptOverlay };
