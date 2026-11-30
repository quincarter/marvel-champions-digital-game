import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { A as cardLanguage } from "./art-source-BkYxbMUr.js";
import { i as openExternal } from "./platform-gHsC5gzk.js";
import { i as startSelfUpdate } from "./self-update-Begn029v.js";
import { c as startSteamUpdate, i as steamAddDone, n as startSteamAdd, s as quitForSteamUpdate, u as steamUpdateStatus } from "./steam-add-x6ayJ9f5.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { S as typeRole, _ as signal, b as surface, d as hit } from "./tokens-73oS1jOt.js";
import { t as GlyphHints } from "./glyph-hints-EN0xHyr5.js";
import { l as textStyle, t as caseOf } from "./theme-Cwdm7LOU.js";
import { n as McButton } from "./widgets-BW_6LTr4.js";
import { t as destroyChildren } from "./destroy-children-BzZ_i2fM.js";
import { t as OverlayMotion } from "./transitions-BhnwY3dE.js";
import { _ as steamUpdateViewOf, f as STEAM_UPDATE_CLOSED, p as jobOf } from "./summary-backfill-CYIi3Kq0.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { t as PressGuard } from "./press-guard-DRYt_260.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/scenes/steam-update.ts
/**
* The update panel for a game the Install for Steam script installed: it runs the script's saved copy
* (`platform/steam-install.ts`) with its progress on screen, because a Steam Deck in Game Mode has no terminal. Opened
* from the Title's update banner and from Settings ▸ More. Closing it mid-download leaves the script running: it
* finishes whenever the player quits, and opening the panel again picks it back up.
*
* It also runs the game's own updater for an install from the release's installers (issue #843,
* `platform/self-update.ts`): the same steps, except that once the download is ready the player restarts, and the game
* comes back up on the new version by itself.
*/
var POLL_MS = 500;
var PANEL_MAX = 480;
var PAD = 20;
var BAR_HEIGHT = 10;
var buttonType = {
	...typeRole.label,
	size: 13
};
var SteamUpdateOverlay = class extends __webpack_exports__default.Scene {
	#data = {
		version: null,
		fallbackUrl: ""
	};
	#status = null;
	#started = false;
	/** Asked the shell to start, and it hasn't answered. */
	#starting = false;
	#startError = null;
	#buttons = [];
	#route = null;
	#motion = new OverlayMotion();
	#hints;
	#guard;
	#primary = null;
	/** What is on screen, so a poll that changes nothing doesn't rebuild the panel under the player's press or focus. */
	#shown = "";
	#phase = null;
	/** The download bar's fill, redrawn alone as the percent moves. */
	#bar = null;
	constructor() {
		super(SCENES.steamUpdate);
	}
	create(data) {
		this.#data = data;
		this.#status = null;
		this.#started = false;
		this.#starting = false;
		this.#startError = null;
		this.#shown = "";
		this.#phase = null;
		this.#bar = null;
		this.#primary = null;
		this.#motion = new OverlayMotion();
		const onResize = () => this.#draw();
		this.scale.on("resize", onResize, this);
		this.#hints = new GlyphHints(this);
		this.#guard = new PressGuard(this);
		this.#route = new FocusRoute(this, {
			blocked: () => !this.#guard.armed,
			onCancel: () => this.#close(),
			primary: () => this.#primary
		});
		const poll = this.time.addEvent({
			delay: POLL_MS,
			loop: true,
			callback: () => void this.#poll()
		});
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.game.events.emit(STEAM_UPDATE_CLOSED);
			poll.remove(false);
			this.scale.off("resize", onResize, this);
			this.#hints.dispose();
			for (const button of this.#buttons) button.destroy();
			this.#buttons = [];
		});
		steamUpdateStatus().then((status) => {
			if (!this.sys.isActive() || !status.running) return;
			if (status.job != null && status.job !== jobOf(this.#data.mode ?? "steam")) {
				this.#startError = t("update.busy");
				this.#draw();
				return;
			}
			this.#started = true;
			this.#status = status;
			this.#draw();
		}).catch(() => void 0);
		this.#draw();
	}
	/** Read by the debug snapshot (`ui/debug-dump.ts`) and the e2e specs. */
	debugState() {
		return {
			phase: this.#view().phase,
			started: this.#started,
			armed: this.#guard.armed
		};
	}
	#view() {
		if (this.#startError !== null) return {
			phase: "failed",
			heading: "The update didn't start",
			body: this.#startError,
			percent: null
		};
		return steamUpdateViewOf(this.#status, this.#started, this.#data.version, this.#data.mode ?? "steam");
	}
	async #start() {
		if (this.#starting) return;
		this.#starting = true;
		try {
			const { mode = "steam", installerUrl, installerDigest, version } = this.#data;
			if (mode === "steam") await startSteamUpdate(cardLanguage());
			else if (mode === "add-steam") await startSteamAdd(cardLanguage());
			else if (installerUrl !== void 0 && installerDigest !== void 0 && version !== null) await startSelfUpdate(installerUrl, version, installerDigest);
			else throw new Error("There's no installer to download for this update.");
			this.#started = true;
			await this.#poll();
		} catch (error) {
			this.#startError = String(error);
			this.#draw();
		}
	}
	async #poll() {
		if (!this.#started || this.#startError !== null || this.#motion.leaving) return;
		const status = await steamUpdateStatus().catch(() => null);
		if (status === null || !this.sys.isActive()) return;
		this.#status = status;
		this.#draw(false);
	}
	#close() {
		this.#motion.exit(this, () => this.scene.stop());
	}
	#draw(always = true) {
		if (this.#motion.leaving) return;
		const view = this.#view();
		this.#paintBar(view.percent);
		const fingerprint = `${view.phase}|${view.heading}|${view.body}`;
		if (!always && fingerprint === this.#shown) return;
		this.#shown = fingerprint;
		if (this.#phase !== null && view.phase !== this.#phase) this.#guard.restart();
		this.#phase = view.phase;
		for (const button of this.#buttons) button.destroy();
		this.#buttons = [];
		this.#hints.reset();
		destroyChildren(this);
		const { width, height } = this.scale.gameSize;
		this.add.zone(0, 0, width, height).setOrigin(0, 0).setInteractive();
		this.add.graphics().fillStyle(surface.void.hex, .7).fillRect(0, 0, width, height);
		const ground = this.add.graphics();
		const panelWidth = Math.min(PANEL_MAX, width - 24);
		const x = Math.round((width - panelWidth) / 2);
		const inner = panelWidth - 40;
		const title = this.add.text(x + PAD, 0, caseOf(typeRole.sectionHeader, view.heading), textStyle(typeRole.sectionHeader, surface.paper.hex)).setFontSize(20).setWordWrapWidth(inner);
		const body = this.add.text(x + PAD, 0, view.body, textStyle(typeRole.body, surface.paper.hex, .9)).setFontSize(14).setWordWrapWidth(inner).setLineSpacing(3);
		const actions = this.#actionsOf(view.phase);
		const showBar = view.phase === "working";
		const panelHeight = title.height + 10 + body.height + 16 + (showBar ? 26 : 0) + actions.length * (hit.primary + 8) - 8 + 40;
		const top = Math.max(12, Math.round((height - panelHeight) / 2));
		ground.fillStyle(surface.ink.hex, 1).fillRect(x, top, panelWidth, panelHeight);
		ground.lineStyle(2, surface.paper.hex, 1).strokeRect(x, top, panelWidth, panelHeight);
		let y = top + PAD;
		title.setY(y);
		y += title.height + 10;
		body.setY(y);
		y += body.height + 16;
		if (showBar) {
			ground.fillStyle(surface.void.hex, 1).fillRect(x + PAD, y, inner, BAR_HEIGHT);
			this.#bar = {
				fill: this.add.graphics(),
				rect: {
					x: x + PAD,
					y,
					width: inner,
					height: BAR_HEIGHT
				}
			};
			this.#paintBar(view.percent);
			y += 26;
		} else this.#bar = null;
		const stops = /* @__PURE__ */ new Map();
		actions.forEach((action, index) => {
			const rect = {
				x: x + PAD,
				y,
				width: inner,
				height: hit.primary
			};
			const button = new McButton(this, {
				kind: index === 0 && actions.length > 1 ? "primary" : "secondary",
				label: action.label,
				type: buttonType,
				rect,
				onClick: action.onClick
			});
			this.#buttons.push(button);
			if (action.id === "close") this.#hints.button(button, ["cancel"], "paper");
			stops.set(action.id, {
				rect,
				activate: action.onClick
			});
			y += hit.primary + 8;
		});
		this.#primary = actions[0]?.id ?? null;
		this.#route?.set(actions.map((action) => action.id), stops);
	}
	#paintBar(percent) {
		if (this.#bar === null) return;
		const { fill, rect } = this.#bar;
		fill.clear().fillStyle(signal.caution.hex, 1);
		fill.fillRect(rect.x, rect.y, rect.width * (percent ?? 0) / 100, rect.height);
	}
	#actionsOf(phase) {
		const close = {
			id: "close",
			label: "Close",
			onClick: () => this.#close()
		};
		const quit = {
			id: "quit",
			label: "Quit and install",
			onClick: () => void quitForSteamUpdate()
		};
		const mode = this.#data.mode ?? "steam";
		const installer = mode !== "steam";
		if (mode === "add-steam") {
			if (phase === "ask") return [{
				id: "start",
				label: t("steamAdd.ask.start"),
				onClick: () => void this.#start()
			}, {
				...close,
				label: t("update.ask.notNow")
			}];
			if (phase === "done") steamAddDone();
			if (phase === "failed") return [{
				id: "download",
				label: "Go to the download ↗",
				onClick: () => openExternal(this.#data.fallbackUrl)
			}, close];
			return [close];
		}
		switch (phase) {
			case "ask": return [{
				id: "start",
				label: installer ? t("update.ask.start") : "Update now",
				onClick: () => void this.#start()
			}, {
				...close,
				label: installer ? t("update.ask.notNow") : "Not now"
			}];
			case "ready":
				if (installer) return [{
					...quit,
					label: t("update.ready.restart")
				}, {
					...close,
					label: t("update.ready.later")
				}];
				return [quit, {
					...close,
					label: "Keep playing"
				}];
			case "done": return [{
				...quit,
				label: "Quit"
			}, close];
			case "failed": return [{
				id: "download",
				label: "Go to the download ↗",
				onClick: () => openExternal(this.#data.fallbackUrl)
			}, close];
			default: return [close];
		}
	}
};
export { SteamUpdateOverlay };
