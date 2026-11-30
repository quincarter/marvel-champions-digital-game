import { G as i$1, J as b, K as A, V as ThemeStyles, X as i } from "./dom-ring-DIjOu6gq.js";
import { i as ownedDialogKey, r as ownedDialogDismiss, t as dialogButton } from "./dialog-actions-DQ7EsVWV.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { t as clearGameAddress } from "./game-address-cNskcKla.js";
import { h as leaveRoom, zt as clearRoomAddress } from "./room-Dz31bzXh.js";
import { n as cssOf } from "./theme-Cwdm7LOU.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { n as fadeScreenIn, r as goToScreen } from "./transitions-BhnwY3dE.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { t as OverlayScene } from "./overlay-scene-B39esnhS.js";
import { t as resumeLocalSave } from "./resume-save-Dq5SREKU.js";
import { t as guidePrefs } from "./guide-store-BNm0s3vv.js";
import { t as tutorialResumeDecisionFor } from "./tutorial-resume-C3dDGIha.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
// src/views/online/mc-rejoin-dialog/mc-rejoin-dialog.styles.ts
var McRejoinDialogStyles = i`
  :host {
    display: block;
    position: absolute;
    inset: 0;
  }
  .line {
    margin: 0;
    font-size: 15px;
    line-height: 1.4;
    opacity: 0.9;
  }
  .buttons {
    height: 48px;
  }
`;
// src/views/online/mc-rejoin-dialog/mc-rejoin-dialog.types.ts
/** The one event the rejoin sheet raises (composed, bubbling); it is in `GUARDED_EVENTS`. */
var REJOIN_EVENT = "mc-rejoin";
function rejoinEvent(detail) {
	return new CustomEvent(REJOIN_EVENT, {
		detail,
		bubbles: true,
		composed: true
	});
}
// src/views/online/mc-rejoin-dialog/McRejoinDialog.ts
/**
* # Rejoining (dialog)
* "Rejoining room ABC123..." (a refreshed page reconnecting to its room) and "Resuming your game..." (a reload loading
* its save): one line and Cancel (the focus stop `cancel`). Cancel, or a tap on the scrim, says `{ type: "cancel" }`.
*
* Needs `@mc/ui` defined (`mc-dialog`, `mc-popup-button`).
*
* @element mc-rejoin-dialog
* @prop model - `RejoinDialogModel`.
* @fires mc-rejoin - `{ type: "cancel" }`.
*/
var McRejoinDialog = class extends i$1 {
	static styles = [ThemeStyles, McRejoinDialogStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	#dismiss = (event) => {
		if (ownedDialogDismiss(event)) this.dispatchEvent(rejoinEvent({ type: "cancel" }));
	};
	#activate = (event) => {
		if (ownedDialogKey(event, ["cancel"])) this.dispatchEvent(rejoinEvent({ type: "cancel" }));
	};
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-dialog
      .heading=${m.title}
      .width=${480}
      @mc-dialog-dismiss=${this.#dismiss}
      @mc-activate=${this.#activate}
    >
      <p class="line" role="status">${m.line}</p>
      <div slot="footer" class="buttons">
        ${dialogButton({
			key: "cancel",
			label: m.cancelLabel,
			kind: "secondary"
		}, m.cancelGlyph ? { cancel: m.cancelGlyph } : {})}
      </div>
    </mc-dialog>`;
	}
};
// src/views/online/mc-rejoin-dialog/mc-rejoin-dialog.ts
if (!customElements.get("mc-rejoin-dialog")) customElements.define("mc-rejoin-dialog", McRejoinDialog);
/** The height a pop-up button's glyph is drawn for. */
var BUTTON_HEIGHT = 48;
var RejoinOverlay = class extends OverlayScene {
	#data = null;
	#shown = false;
	#cancelled = false;
	#alive = false;
	constructor() {
		super(SCENES.rejoin);
	}
	init(data) {
		this.#data = data;
		this.#shown = data.kind === "room";
		this.#cancelled = false;
	}
	create() {
		this.#alive = true;
		const data = this.#data;
		if (!data) return;
		if (data.kind === "game") this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
		this.openOverlay({
			tag: "mc-rejoin-dialog",
			mount: false,
			glyphs: true,
			redraw: () => this.#draw(),
			route: {
				blocked: () => this.#cancelled,
				onCancel: () => this.#cancel(),
				primary: () => "cancel"
			}
		});
		this.events.once("shutdown", () => {
			this.#alive = false;
		});
		if (data.kind === "game") {
			fadeScreenIn(this);
			this.time.delayedCall(600, () => {
				if (!this.#alive || this.#cancelled) return;
				this.#shown = true;
				this.#draw();
			});
			this.#resume(data.gameId);
		} else this.#draw();
	}
	/** The same resume as Title's Continue: a local save only, never a guided run, setup deal when the mulligans are not done. */
	async #resume(gameId) {
		const meta = (await appSession().store.listSaves().catch(() => [])).find((save) => save.id === gameId);
		if (meta && tutorialResumeDecisionFor(meta, guidePrefs()).kind !== "plain") {
			clearGameAddress();
			goToScreen(this, SCENES.title);
			return;
		}
		const screen = await resumeLocalSave(gameId);
		if (this.#cancelled || !this.#alive) {
			clearGameAddress();
			return;
		}
		if (!screen) {
			clearGameAddress();
			goToScreen(this, SCENES.title);
			return;
		}
		goToScreen(this, screen);
	}
	#cancel() {
		const data = this.#data;
		if (this.#cancelled || !data) return;
		this.#cancelled = true;
		if (data.kind === "room") {
			leaveRoom();
			clearRoomAddress();
			this.scene.stop();
			data.onCancel();
			return;
		}
		clearGameAddress();
		goToScreen(this, SCENES.title);
	}
	/** Mounts the sheet the first time it shows, then sets its model and hands the route its stops. */
	#draw() {
		const data = this.#data;
		const glyphs = this.glyphs;
		if (!data || !glyphs || !this.#shown) return;
		if (!this.overlay) this.mountOverlay().element.addEventListener("mc-rejoin", () => {
			if (this.takePress()) this.#cancel();
		});
		glyphs.reset();
		this.present((element) => {
			element.model = {
				title: t("rejoin.title"),
				line: data.kind === "room" ? t("rejoin.room", { code: data.code }) : t("rejoin.game"),
				cancelLabel: t("rejoin.cancel"),
				cancelGlyph: glyphs.glyph("cancel", ["cancel"], "paper", BUTTON_HEIGHT) ?? null
			};
			glyphs.settled();
		}, { order: ["cancel"] });
	}
};
export { RejoinOverlay };
