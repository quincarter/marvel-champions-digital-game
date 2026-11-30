import { i as t } from "./translate-7QrPtBxA.js";
import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { S as typeRole, _ as signal, b as surface, d as hit, v as statHue } from "./tokens-73oS1jOt.js";
import { l as textStyle, t as caseOf } from "./theme-Cwdm7LOU.js";
import { t as GlyphHints } from "./glyph-hints-EN0xHyr5.js";
import { n as McButton, s as McTextInput } from "./widgets-BW_6LTr4.js";
import { t as destroyChildren } from "./destroy-children-BzZ_i2fM.js";
import { t as encode } from "./dist-B6hFUU5t.js";
import { t as OverlayMotion } from "./transitions-BhnwY3dE.js";
import { i as countdownOf } from "./save-transfer-model-C7fqJqX7.js";
import { t as NO_STATUS } from "./save-data-model-VtjobiSa.js";
import { A as syncStepWorking, C as syncOffIntro, D as syncStatusDisplay, E as syncRowTitle, M as unlinkTitle, S as syncLinkUrlOf, _ as recoveryCodeText, a as JOINED_STATUS, b as showCodeHelp, d as joinHelp, f as joinLinkBody, g as linkTypeHelp, h as linkHelp, i as DELETED_STATUS, j as unlinkBody, k as syncStepMustAcknowledge, l as deleteBody, m as joinLinkTitle, n as COPIED_STATUS, o as RECOVERY_PLACEHOLDER, p as joinLinkSwitchBody, r as COPY_FAILED_STATUS, s as UNLINKED_STATUS, u as deleteTitle, v as setupHelp, w as syncOnIntro, x as syncFailureStatusOf, y as setupLockNotice } from "./sync-model-BOIMIeob.js";
import { r as syncService } from "./sync-wiring-BBYZaimw.js";
import { n as lastSyncNowPress, r as pressSyncNow } from "./sync-chip-watch-CspPa8yl.js";
import { i as syncNowAvailableAt } from "./sync-chip-model-8cBEhY6B.js";
import { t as drawBetaTagBeside } from "./beta-tag-BVRHu7MO.js";
import { i as openExternal, r as isNativeShell } from "./platform-gHsC5gzk.js";
import { n as syncInfoUrl, t as SYNC_INFO_LABEL } from "./sync-info-link-C7wlIeJl.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { t as PressGuard } from "./press-guard-DRYt_260.js";
import { n as bindTextFieldEscape } from "./text-field-escape-DFcB3uix.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/ui/qr-draw.ts
function drawQr(scene, text, x, y, size) {
	const { data } = encode(text, {
		ecc: "M",
		border: 0
	});
	const cell = Math.max(1, Math.floor(size / (data.length + 8)));
	const drawn = cell * (data.length + 8);
	const left = x + Math.floor((size - drawn) / 2);
	const graphics = scene.add.graphics();
	graphics.fillStyle(surface.paper.hex, 1).fillRect(left, y, drawn, drawn);
	graphics.fillStyle(surface.ink.hex, 1);
	data.forEach((row, r) => row.forEach((dark, c) => {
		if (dark) graphics.fillRect(left + (c + 4) * cell, y + (r + 4) * cell, cell, cell);
	}));
}
function overlayPanelLayout(bounds, headerHeight, footerHeight, maxWidth = 640) {
	const width = Math.min(maxWidth, bounds.width - 32);
	const height = bounds.height - 32;
	const panel = {
		x: bounds.x + (bounds.width - width) / 2,
		y: bounds.y + 16,
		width,
		height
	};
	const header = {
		x: panel.x,
		y: panel.y,
		width: panel.width,
		height: headerHeight
	};
	const footer = {
		x: panel.x,
		y: panel.y + panel.height - footerHeight,
		width: panel.width,
		height: footerHeight
	};
	return {
		panel,
		header,
		body: {
			x: panel.x,
			y: header.y + header.height,
			width: panel.width,
			height: Math.max(0, footer.y - (header.y + header.height))
		},
		footer
	};
}
// src/scenes/sync-data.ts
/**
* Save data ▸ Sync across devices (issue #276, step 2): turn device sync on (a recovery code shown once), join a synced
* space with a typed code or a scanned link, link another device with a QR code, sync now, show the recovery code, and
* the two ways out (unlink this device; delete the cloud data for all). Launched over Save data
* (`scenes/save-data.ts`), in the same ink-and-paper panel; ✕ or Escape stops only this overlay.
*
* The work is `sync/sync-service.ts`; the wording and the decisions are `view/sync-model.ts`. This scene draws them.
* Rules it keeps: every press is a `McButton` (nothing fires on the lift of a swipe), nothing sits over a scrolling
* region (the screen has none: each step fits the panel), and the typed field is kept through a redraw (a phone's
* keyboard shrinks the viewport, which redraws the scene, and a new `<input>` would close the keyboard at once).
*/
var HEADER_HEIGHT = 60;
var buttonType = {
	...typeRole.label,
	size: 13
};
var codeFieldType = {
	...typeRole.mono,
	size: 18
};
var WIDE_ROW = 520;
var WIDE_QR = 220;
var GAP = 10;
var SyncDataOverlay = class extends __webpack_exports__default.Scene {
	#buttons = [];
	#field = null;
	#hints;
	/** Holds the pad for a moment on every new step, so a press meant for the last one cannot join or unlink. */
	#guard;
	#route = null;
	#motion = new OverlayMotion();
	#step = { kind: "home" };
	#status = NO_STATUS;
	#ticker = null;
	#countdown = null;
	#statusLine = null;
	constructor() {
		super(SCENES.syncData);
	}
	create(data = {}) {
		this.sys.settings.data = {};
		this.#motion = new OverlayMotion();
		this.#step = data.link ? {
			kind: "join-link",
			link: data.link,
			phase: "asking"
		} : data.start === "join" ? {
			kind: "join",
			phase: "typing",
			input: ""
		} : data.start === "setup" && !syncService().isOn() ? {
			kind: "setup",
			phase: "creating"
		} : { kind: "home" };
		this.#status = NO_STATUS;
		const service = syncService();
		const onResize = () => this.#draw();
		this.scale.on("resize", onResize, this);
		this.#hints = new GlyphHints(this);
		this.#guard = new PressGuard(this);
		bindTextFieldEscape(this, () => this.#field);
		this.#route = new FocusRoute(this, {
			blocked: () => (this.#field?.focused ?? false) || !this.#guard.armed,
			onCancel: () => this.#cancel(),
			primary: () => this.#step.kind === "join" ? "join-go" : this.#step.kind === "join-link" ? "join-link" : null
		});
		let subscribed = false;
		const stopStatus = service.status.subscribe(() => {
			if (!subscribed || !this.sys.isActive()) return;
			if (this.#step.kind === "home") this.#draw();
		});
		const stopLink = service.onLinkChange(() => {
			if (this.sys.isActive() && this.#step.kind === "home") this.#draw();
		});
		subscribed = true;
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.scale.off("resize", onResize, this);
			this.#hints.dispose();
			stopStatus();
			stopLink();
			this.#clearControls();
		});
		this.#draw();
		if (this.#step.kind === "setup") this.#createSpace();
	}
	#close() {
		if (syncStepMustAcknowledge(this.#step)) return;
		this.#motion.exit(this, () => this.scene.stop());
	}
	/** Escape: backs out one step, then closes; ignored while something is in flight or a code is unacknowledged. */
	#cancel() {
		if (syncStepWorking(this.#step) || syncStepMustAcknowledge(this.#step)) return;
		if (this.#step.kind === "home") this.#close();
		else this.#set({ kind: "home" }, NO_STATUS);
	}
	#set(step, status) {
		this.#step = step;
		this.#status = status;
		this.#guard.restart();
		this.#draw();
	}
	get #working() {
		return syncStepWorking(this.#step);
	}
	async #setUp() {
		if (this.#step.kind !== "home" || syncService().isOn()) return;
		this.#set({
			kind: "setup",
			phase: "creating"
		}, NO_STATUS);
		await this.#createSpace();
	}
	/** The setup step's work, from "creating": makes the space, then shows the code (or says why not, back home). */
	async #createSpace() {
		const result = await syncService().setUp();
		if (!this.sys.isActive()) return;
		if (result.ok) this.#set({
			kind: "setup",
			phase: { code: result.recoveryCode }
		}, NO_STATUS);
		else this.#set({ kind: "home" }, syncFailureStatusOf(result.failure));
	}
	async #join() {
		const step = this.#step;
		if (step.kind !== "join" || step.phase !== "typing") return;
		this.#set({
			kind: "join",
			phase: "working",
			input: step.input
		}, NO_STATUS);
		const result = await syncService().joinWithInput(step.input);
		if (!this.sys.isActive()) return;
		if (result.ok) this.#set({ kind: "home" }, JOINED_STATUS);
		else this.#set({
			kind: "join",
			phase: "typing",
			input: step.input
		}, syncFailureStatusOf(result.failure));
	}
	async #joinFromLink() {
		const step = this.#step;
		if (step.kind !== "join-link" || step.phase !== "asking") return;
		this.#set({
			kind: "join-link",
			link: step.link,
			phase: "working"
		}, NO_STATUS);
		const result = await syncService().joinFromLink(step.link);
		if (!this.sys.isActive()) return;
		this.#set({ kind: "home" }, result.ok ? JOINED_STATUS : syncFailureStatusOf(result.failure));
	}
	async #link() {
		const from = this.#step;
		const expired = from.kind === "link" && typeof from.phase === "object" && Date.now() >= from.phase.expiresAt;
		if (!(from.kind === "home" || expired)) return;
		this.#set({
			kind: "link",
			phase: "uploading"
		}, NO_STATUS);
		const result = await syncService().linkDevice();
		if (!this.sys.isActive()) return;
		if (result.ok) this.#set({
			kind: "link",
			phase: {
				link: result.link,
				expiresAt: result.expiresAt,
				typed: result.typedText
			}
		}, NO_STATUS);
		else this.#set({ kind: "home" }, syncFailureStatusOf(result.failure));
	}
	#syncNowRelease = null;
	/** Whether Sync now was drawn enabled on the last home screen (null: not drawn). */
	#syncNowDrawn = null;
	#syncNowEnabled() {
		const status = syncService().status.get();
		return status.state !== "syncing" && Date.now() >= syncNowAvailableAt(status, lastSyncNowPress());
	}
	/** Draws the home screen again when Sync now's cooldown ends, so its button comes back by itself. */
	#releaseSyncNowAt(availableAt) {
		this.#syncNowRelease?.remove();
		this.#syncNowRelease = null;
		const wait = availableAt - Date.now();
		if (wait <= 0) return;
		this.#syncNowRelease = this.time.delayedCall(wait + 50, () => {
			this.#syncNowRelease = null;
			if (this.sys.isActive() && this.#step.kind === "home") this.#draw();
		});
	}
	/** The same Sync now as the Title's and Your stats' chip, with its cooldown (`sync/sync-chip-watch.ts`). */
	#syncNow() {
		if (this.#step.kind !== "home") return;
		pressSyncNow(syncService());
	}
	async #unlink() {
		if (this.#step.kind !== "unlink") return;
		await syncService().unlink();
		if (this.sys.isActive()) this.#set({ kind: "home" }, UNLINKED_STATUS);
	}
	async #delete() {
		const step = this.#step;
		if (step.kind !== "delete" || step.phase !== "asking") return;
		this.#set({
			kind: "delete",
			phase: "working"
		}, NO_STATUS);
		const result = await syncService().deleteCloudData();
		if (!this.sys.isActive()) return;
		this.#set({ kind: "home" }, result.ok ? DELETED_STATUS : syncFailureStatusOf(result.failure));
	}
	#copy(text) {
		const clipboard = typeof navigator !== "undefined" ? navigator.clipboard : void 0;
		const done = (status) => {
			if (!this.sys.isActive()) return;
			const step = this.#step;
			const copied = status === COPIED_STATUS && step.kind === "setup" && typeof step.phase === "object" ? {
				...step,
				phase: {
					...step.phase,
					copied: true
				}
			} : step;
			this.#set(copied, status);
		};
		if (!clipboard?.writeText) {
			done(COPY_FAILED_STATUS);
			return;
		}
		clipboard.writeText(text).then(() => done(COPIED_STATUS), () => done(COPY_FAILED_STATUS));
	}
	#tick() {
		const step = this.#step;
		if (step.kind === "link" && typeof step.phase === "object") {
			const left = countdownOf(step.phase.expiresAt, Date.now());
			if (left.expired) {
				this.#status = NO_STATUS;
				this.#draw();
			} else this.#countdown?.setText(left.text);
		} else if (step.kind === "home") {
			this.#statusLine?.setText(this.#statusText());
			if (this.#syncNowDrawn !== null && this.#syncNowEnabled() !== this.#syncNowDrawn) this.#draw();
		}
	}
	#statusText() {
		return t("sync.statusLine", { status: syncStatusDisplay(syncService().isOn(), syncService().status.get(), Date.now()) });
	}
	#clearControls(keepField = false) {
		for (const button of this.#buttons) button.destroy();
		this.#buttons = [];
		if (!keepField) {
			this.#field?.destroy();
			this.#field = null;
		}
		this.#ticker?.remove(false);
		this.#ticker = null;
		this.#countdown = null;
		this.#statusLine = null;
		this.#syncNowDrawn = null;
	}
	#draw() {
		if (this.#motion.leaving) return;
		const step = this.#step;
		const keepField = step.kind === "join" && step.phase === "typing";
		this.#clearControls(keepField);
		this.#hints.reset();
		const kept = keepField && this.#field?.gameObjects || [];
		for (const object of kept) this.children.remove(object);
		destroyChildren(this);
		for (const object of kept) this.children.add(object);
		const { width, height } = this.scale.gameSize;
		const { panel, header, body } = overlayPanelLayout({
			x: 0,
			y: 0,
			width,
			height
		}, HEADER_HEIGHT, 0);
		this.add.zone(0, 0, width, height).setOrigin(0, 0).setInteractive();
		const scrim = this.add.graphics();
		scrim.fillStyle(surface.void.hex, .7).fillRect(0, 0, width, height);
		const panelsFrom = this.children.list.length;
		const ground = this.add.graphics();
		ground.fillStyle(surface.ink.hex, 1).fillRect(panel.x, panel.y, panel.width, panel.height);
		ground.lineStyle(4, surface.paper.hex, 1).strokeRect(panel.x, panel.y, panel.width, panel.height);
		ground.fillStyle(surface.paper.hex, .4).fillRect(header.x, header.y + header.height - 2, header.width, 2);
		const stops = /* @__PURE__ */ new Map();
		const order = ["back"];
		const closeSize = 32;
		const closeRect = {
			x: header.x + header.width - closeSize - 16,
			y: header.y + (header.height - closeSize) / 2,
			width: closeSize,
			height: closeSize
		};
		const locked = this.#working || syncStepMustAcknowledge(step);
		const closeButton = new McButton(this, {
			kind: "secondary",
			label: "✕",
			type: typeRole.rowTitle,
			rect: closeRect,
			enabled: !locked,
			onClick: () => this.#close()
		});
		this.#buttons.push(closeButton);
		if (!locked) this.#hints.button(closeButton, ["cancel"], "ink");
		stops.set("back", {
			rect: closeRect,
			activate: () => this.#close()
		});
		const barTitle = this.add.text(header.x + 16, header.y + header.height / 2, caseOf(typeRole.barTitle, syncRowTitle()), {
			...textStyle(typeRole.barTitle, surface.paper.hex),
			fontSize: "24px"
		}).setOrigin(0, .5);
		drawBetaTagBeside(this, barTitle, closeRect.x - 8);
		const x = body.x + 16;
		const rowWidth = body.width - 32;
		const bodyBottom = body.y + body.height;
		const hasInfo = step.kind === "home" || step.kind === "join" || step.kind === "setup" || step.kind === "show-code";
		if (hasInfo) {
			const infoRect = {
				x,
				y: body.y + 12,
				width: Math.min(rowWidth, 170),
				height: 32
			};
			const open = () => openExternal(syncInfoUrl(globalThis.location?.href ?? "", isNativeShell()));
			this.#buttons.push(new McButton(this, {
				kind: "secondary",
				label: SYNC_INFO_LABEL,
				type: {
					...typeRole.label,
					size: 11
				},
				rect: infoRect,
				onClick: open
			}));
			stops.set("more-info", {
				rect: infoRect,
				activate: open
			});
			order.push("more-info");
		}
		const top = body.y + 16 + (hasInfo ? 44 : 0);
		let y = top;
		switch (step.kind) {
			case "home":
				y = syncService().isOn() ? this.#drawOn(x, top, rowWidth, stops, order) : this.#drawOff(x, top, rowWidth, stops, order);
				break;
			case "setup":
				y = this.#drawCode(t("sync.recoveryCode"), setupHelp(), step.phase === "creating" ? null : step.phase.code, [{
					id: "copy",
					label: t("saveData.copyCode"),
					onClick: () => this.#copy(recoveryText(step))
				}, {
					id: "ack",
					label: t("sync.savedMyCode"),
					onClick: () => this.#set({ kind: "home" }, NO_STATUS)
				}], x, top, rowWidth, stops, order);
				if (syncStepMustAcknowledge(step)) {
					const notice = this.add.text(x, y + 14, setupLockNotice(), textStyle(typeRole.body, signal.caution.hex, .95)).setFontSize(12).setWordWrapWidth(rowWidth);
					y = notice.y + notice.height;
				}
				break;
			case "show-code":
				y = this.#drawCode(t("sync.recoveryCode"), showCodeHelp(), step.code, [{
					id: "copy",
					label: t("saveData.copyCode"),
					onClick: () => this.#copy(recoveryCodeText(step.code))
				}, {
					id: "back-menu",
					label: t("saveData.back"),
					onClick: () => this.#set({ kind: "home" }, NO_STATUS)
				}], x, top, rowWidth, stops, order);
				break;
			case "join":
				y = this.#drawJoin(step, x, top, rowWidth, stops, order);
				break;
			case "link":
				y = this.#drawLink(step, x, top, rowWidth, bodyBottom, stops, order);
				break;
			case "join-link":
				y = this.#drawConfirm(joinLinkTitle(), syncService().isOn() ? joinLinkSwitchBody() : joinLinkBody(), step.phase === "working", [{
					id: "cancel",
					label: t("saveData.cancel"),
					onClick: () => this.#set({ kind: "home" }, NO_STATUS)
				}, {
					id: "join-link",
					label: t("sync.join"),
					onClick: () => void this.#joinFromLink()
				}], x, top, rowWidth, stops, order);
				break;
			case "unlink":
				y = this.#drawConfirm(unlinkTitle(), unlinkBody(), false, [
					{
						id: "show-first",
						label: t("sync.showFirst"),
						onClick: () => {
							const code = syncService().recoveryCode();
							if (code) this.#set({
								kind: "show-code",
								code
							}, NO_STATUS);
						}
					},
					{
						id: "cancel",
						label: t("saveData.cancel"),
						onClick: () => this.#set({ kind: "home" }, NO_STATUS)
					},
					{
						id: "confirm-unlink",
						label: t("sync.unlink"),
						onClick: () => void this.#unlink()
					}
				], x, top, rowWidth, stops, order);
				break;
			case "delete": y = this.#drawConfirm(deleteTitle(), deleteBody(), step.phase === "working", [{
				id: "cancel",
				label: t("saveData.cancel"),
				onClick: () => this.#set({ kind: "home" }, NO_STATUS)
			}, {
				id: "confirm-delete",
				label: t("sync.delete"),
				destructive: true,
				onClick: () => void this.#delete()
			}], x, top, rowWidth, stops, order);
		}
		if (this.#status.tone !== "none" || this.#working) {
			const text = this.#working ? t("saveData.working") : this.#status.text;
			const error = this.#status.tone === "error" && !this.#working;
			this.add.text(x, y + 16, error ? t("saveData.problem", { text }) : text, textStyle(typeRole.body, error ? signal.caution.hex : surface.paper.hex, .95)).setFontSize(12).setWordWrapWidth(rowWidth);
		}
		this.#route?.set(order, stops);
		this.#motion.enter(this, {
			scrim: [scrim],
			panels: this.children.list.slice(panelsFrom)
		});
	}
	/** Buttons in one column, or two by two on a wide panel; returns the y below them. */
	#drawButtons(specs, x, top, width, stops, order) {
		const per = width >= WIDE_ROW ? 2 : 1;
		const cell = per === 2 ? (width - 12) / 2 : Math.min(width, 360);
		let y = top;
		for (let i = 0; i < specs.length; i += per) {
			for (const [at, spec] of specs.slice(i, i + per).entries()) {
				const rect = {
					x: x + at * (cell + 12),
					y,
					width: cell,
					height: hit.primary
				};
				const enabled = spec.enabled !== false && !this.#working;
				this.#buttons.push(new McButton(this, {
					kind: "secondary",
					label: spec.label,
					type: buttonType,
					rect,
					enabled,
					...spec.destructive ? { tint: {
						fill: statHue.atk.hex,
						ink: surface.paper.hex
					} } : {},
					onClick: spec.onClick
				}));
				stops.set(spec.id, {
					rect,
					activate: spec.onClick,
					...enabled ? {} : { disabled: true }
				});
				order.push(spec.id);
			}
			y += hit.primary + GAP;
		}
		return y - GAP;
	}
	#heading(text, x, y, width) {
		return this.add.text(x, y, caseOf(typeRole.sectionHeader, text), textStyle(typeRole.sectionHeader, surface.paper.hex)).setWordWrapWidth(width);
	}
	#paragraph(text, x, y, width) {
		return this.add.text(x, y, text, textStyle(typeRole.body, surface.paper.hex, .85)).setFontSize(12).setWordWrapWidth(width).setLineSpacing(3);
	}
	#drawOff(x, top, width, stops, order) {
		const title = this.#heading(t("sync.heading.off"), x, top, width);
		this.#statusLine = this.add.text(x, title.y + title.height + 6, this.#statusText(), textStyle(typeRole.body, surface.paper.hex)).setFontSize(14);
		const intro = this.#paragraph(syncOffIntro(), x, this.#statusLine.y + this.#statusLine.height + 10, width);
		this.#startTicker();
		return this.#drawButtons([{
			id: "sync:setup",
			label: t("sync.setUp"),
			onClick: () => void this.#setUp()
		}, {
			id: "sync:join",
			label: t("sync.joinWithCode"),
			onClick: () => this.#set({
				kind: "join",
				phase: "typing",
				input: ""
			}, NO_STATUS)
		}], x, intro.y + intro.height + 16, width, stops, order);
	}
	#drawOn(x, top, width, stops, order) {
		const title = this.#heading(t("sync.heading.on"), x, top, width);
		this.#statusLine = this.add.text(x, title.y + title.height + 6, this.#statusText(), textStyle(typeRole.body, surface.paper.hex)).setFontSize(14);
		const intro = this.#paragraph(syncOnIntro(), x, this.#statusLine.y + this.#statusLine.height + 10, width);
		this.#startTicker();
		const code = syncService().recoveryCode();
		const status = syncService().status.get();
		const availableAt = syncNowAvailableAt(status, lastSyncNowPress());
		this.#releaseSyncNowAt(availableAt);
		this.#syncNowDrawn = this.#syncNowEnabled();
		return this.#drawButtons([
			{
				id: "sync:now",
				label: t("sync.now"),
				enabled: this.#syncNowEnabled(),
				onClick: () => this.#syncNow()
			},
			{
				id: "sync:link",
				label: t("sync.linkDevice"),
				onClick: () => void this.#link()
			},
			{
				id: "sync:show-code",
				label: t("sync.showCode"),
				onClick: () => code ? this.#set({
					kind: "show-code",
					code
				}, NO_STATUS) : void 0
			},
			{
				id: "sync:unlink",
				label: t("sync.unlinkDevice"),
				onClick: () => this.#set({ kind: "unlink" }, NO_STATUS)
			},
			{
				id: "sync:delete",
				label: t("sync.deleteCloud"),
				destructive: true,
				onClick: () => this.#set({
					kind: "delete",
					phase: "asking"
				}, NO_STATUS)
			}
		], x, intro.y + intro.height + 16, width, stops, order);
	}
	#startTicker() {
		this.#ticker = this.time.addEvent({
			delay: 1e3,
			loop: true,
			callback: () => this.#tick()
		});
	}
	/** The recovery code big in the mono face, grouped in fives, with help and its buttons. */
	#drawCode(title, help, code, buttons, x, top, width, stops, order) {
		const heading = this.#heading(code === null ? t("sync.settingUp") : title, x, top, width);
		if (code === null) return heading.y + heading.height;
		const text = this.#paragraph(help, x, heading.y + heading.height + 8, width);
		const size = Math.max(14, Math.min(30, Math.floor(width / 17.98)));
		const shown = this.add.text(x, text.y + text.height + 14, recoveryCodeText(code), textStyle(typeRole.mono, surface.paper.hex)).setFontSize(size);
		return this.#drawButtons(buttons, x, shown.y + shown.height + 16, width, stops, order);
	}
	#drawJoin(step, x, top, width, stops, order) {
		const title = this.#heading(t("sync.joinWithCode"), x, top, width);
		if (step.phase === "working") return title.y + title.height;
		const help = this.#paragraph(joinHelp(), x, title.y + title.height + 8, width);
		const fieldRect = {
			x,
			y: help.y + help.height + 14,
			width: Math.min(width, 440),
			height: hit.primary
		};
		const field = this.#field ?? this.#newField(fieldRect, step.input);
		field.layout(fieldRect);
		stops.set("code", {
			rect: fieldRect,
			activate: () => field.focus()
		});
		order.push("code");
		return this.#drawButtons([{
			id: "join-go",
			label: t("sync.join"),
			onClick: () => void this.#join()
		}, {
			id: "back-menu",
			label: t("saveData.back"),
			onClick: () => this.#set({ kind: "home" }, NO_STATUS)
		}], x, fieldRect.y + fieldRect.height + 14, Math.min(width, 440), stops, order);
	}
	#newField(rect, input) {
		const field = new McTextInput(this, {
			rect,
			value: input,
			type: codeFieldType,
			placeholder: RECOVERY_PLACEHOLDER,
			maxLength: 40,
			onChange: (value) => {
				this.#step = {
					kind: "join",
					phase: "typing",
					input: value
				};
			}
		});
		this.#field = field;
		field.gameObject.node.addEventListener("keydown", (event) => {
			if (event.key === "Enter") this.#join();
		});
		if (!this.sys.game.device.input.touch && input === "") field.focus();
		return field;
	}
	#drawLink(step, x, top, width, bodyBottom, stops, order) {
		const wide = width >= WIDE_ROW;
		const column = wide ? width - WIDE_QR - 24 : width;
		const title = this.#heading(t("sync.linkDevice"), x, top, column);
		const phase = step.phase;
		if (phase === "uploading") return title.y + title.height;
		const short = bodyBottom - top < 360;
		const help = this.#paragraph(short ? t("sync.scanShort") : linkHelp(), x, title.y + title.height + 8, column);
		let y = help.y + help.height + 10;
		const orType = this.#paragraph(linkTypeHelp(), x, y, column);
		y = orType.y + orType.height + 6;
		const typed = this.add.text(x, y, phase.typed, textStyle(typeRole.mono, surface.paper.hex)).setFontSize(Math.max(16, Math.min(28, Math.floor(column / 11.78))));
		y = typed.y + typed.height + 12;
		const url = syncLinkUrlOf(phase.link, location);
		let qrBottom = 0;
		if (wide) {
			const size = Math.max(112, Math.min(WIDE_QR, bodyBottom - 16 - top));
			drawQr(this, url, x + width - WIDE_QR + (WIDE_QR - size) / 2, top, size);
			qrBottom = top + size;
		} else {
			const size = Math.max(112, Math.min(width, 240, bodyBottom - 16 - y - 200));
			drawQr(this, url, x + (width - size) / 2, y, size);
			y += size + 12;
		}
		const left = countdownOf(phase.expiresAt, Date.now());
		this.#countdown = this.add.text(x, y, left.text, textStyle(typeRole.body, surface.paper.hex)).setFontSize(15);
		if (!left.expired) this.#startTicker();
		y += this.#countdown.height + 12;
		const buttons = [];
		if (left.expired) buttons.push({
			id: "new-link",
			label: t("sync.newLink"),
			onClick: () => void this.#link()
		});
		else buttons.push({
			id: "copy",
			label: t("saveData.copyCode"),
			onClick: () => this.#copy(phase.typed)
		});
		buttons.push({
			id: "back-menu",
			label: t("saveData.back"),
			onClick: () => this.#set({ kind: "home" }, NO_STATUS)
		});
		return Math.max(qrBottom, this.#drawButtons(buttons, x, y, column, stops, order));
	}
	#drawConfirm(title, text, working, buttons, x, top, width, stops, order) {
		const heading = this.#heading(title, x, top, width);
		if (working) return heading.y + heading.height;
		const body = this.add.text(x, heading.y + heading.height + 10, text, textStyle(typeRole.body, surface.paper.hex, .9)).setFontSize(14).setWordWrapWidth(width).setLineSpacing(4);
		return this.#drawButtons(buttons, x, body.y + body.height + 16, Math.min(width, 380), stops, order);
	}
};
function recoveryText(step) {
	return typeof step.phase === "object" ? recoveryCodeText(step.phase.code) : "";
}
export { SyncDataOverlay };
