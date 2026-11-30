import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { C as c, G as i$1, J as b, K as A, V as ThemeStyles, X as i, a as focusStopsOf, f as mountElement, r as bindStopFocus, t as domFocusRing } from "./dom-ring-DIjOu6gq.js";
import "./mc-settings-shell-B58HVDq_.js";
import { t as ControlGlyphs } from "./control-glyphs-DdiC6V3A.js";
import { t as SceneRender } from "./scene-render-h3VhiOX0.js";
import { T as sceneOpen } from "./input-DMPENlYx.js";
import { t as hintGlyphOf } from "./hint-glyph-H7a-DDLG.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { t as addPressShield } from "./press-shield-mFTWGQ8Y.js";
import { t as OverlayMotion } from "./transitions-BhnwY3dE.js";
import { i as pickSaveFile, t as deliverSaveFile } from "./file-transfer-DI4L_neR.js";
import { c as importSaveData, s as exportSaveData } from "./sync-credentials-ztWRIsXJ.js";
import { f as receiveSaveFile, p as sendSaveFile } from "./sync-status-C3nU6mIV.js";
import { t as syncServiceUrl } from "./transfer-config-C9eU-U5f.js";
import { a as exportStatusOf, c as importRowTitle, i as exportRowTitle, l as replaceConfirmOf, n as badFileStatusOf, o as importFailedStatusOf, r as exportRowDetail, s as importRowDetail, t as NO_STATUS } from "./save-data-model-VtjobiSa.js";
import { a as receiveLinkOf, c as sendFailedStatusOf, d as transferFailureStatusOf, f as typedCodeOf, i as countdownOf, l as sendRowDetail, n as COPY_FAILED_STATUS, o as receiveRowDetail, r as codeTextOf, s as receiveRowTitle, t as COPIED_STATUS, u as sendRowTitle } from "./save-transfer-model-C7fqJqX7.js";
import { d as formFactorFor } from "./layout-DGbpO-ga.js";
import { r as syncService } from "./sync-wiring-BBYZaimw.js";
import { c as turnOffGlobalStats, l as turnOnGlobalStats, o as readConsent, r as finishedIdsOf } from "./global-consent-DAJNIse5.js";
import { c as globalRowButton, d as globalRowTitle, l as globalRowDetail, u as globalRowFailed } from "./global-stats-ui-Cuy38Dcg.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { n as bindTextFieldEscape } from "./text-field-escape-DFcB3uix.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { t as encode } from "./dist-B6hFUU5t.js";
import { D as syncStatusDisplay, E as syncRowTitle } from "./sync-model-BOIMIeob.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/components/save-data/save-data.types.ts
/**
* Everything Settings ▸ Save data's elements say to the scene: one `mc-save-data` event (bubbles and composed), listed
* in `GUARDED_EVENTS`. (The code field's own `mc-input` and `mc-field-focus` pass through as they are.)
*/
var SAVE_DATA_EVENT = "mc-save-data";
function saveDataEvent(detail) {
	return new CustomEvent(SAVE_DATA_EVENT, {
		detail,
		bubbles: true,
		composed: true
	});
}
// src/components/save-data/mc-save-data-actions/mc-save-data-actions.styles.ts
var McSaveDataActionsStyles = i`
  :host {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));
    gap: 18px 16px;
    color: var(--mc-text-paper);
  }
  .row {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
  }
  .title {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    margin: 0;
    font-family: var(--mc-font-display);
    font-size: 20px;
    font-weight: 400;
    letter-spacing: 0.04em;
  }
  .detail {
    margin: 0 0 6px;
    font-size: var(--mc-small-12, 12px);
    line-height: 1.4;
    opacity: 0.8;
  }
  .button {
    width: min(100%, 200px);
    height: 44px;
    --mc-button-size: 13px;
  }
`;
// src/components/save-data/mc-save-data-actions/McSaveDataActions.ts
/**
* # Save data actions
* The six ways to move or share your data (Export, Import, Send, Receive, Sync, Share results): each a title (device
* sync carries a BETA stamp), a line of detail and a button, the stop `row:<id>`. They sit in a column on a phone and two
* by two where the panel is wide; the page scrolls them. While a file is in flight every button is dimmed and inert.
*
* @element mc-save-data-actions
* @prop input - `SaveDataActionsInput`.
* @fires mc-save-data - `{ type: "action", id }`.
*/
var McSaveDataActions = class extends i$1 {
	static styles = [McSaveDataActionsStyles];
	static properties = { input: { attribute: false } };
	constructor() {
		super();
		this.input = null;
	}
	render() {
		const input = this.input;
		if (!input) return A;
		return b`${c(input.rows, (row) => row.id, (row) => b`<section class="row">
          <h3 class="title">
            <span>${row.title}</span>${row.beta ? b`<mc-stamp tone="red" label="BETA"></mc-stamp>` : A}
          </h3>
          <p class="detail">${row.detail}</p>
          <mc-hint-button
            class="button"
            kind="secondary"
            data-stop=${`row:${row.id}`}
            .label=${row.label}
            ?disabled=${input.disabled}
            @mc-press=${(event) => {
			event.stopPropagation();
			this.dispatchEvent(saveDataEvent({
				type: "action",
				id: row.id
			}));
		}}
          ></mc-hint-button>
        </section>`)}`;
	}
};
// src/components/save-data/mc-save-data-actions/mc-save-data-actions.ts
if (!customElements.get("mc-save-data-actions")) customElements.define("mc-save-data-actions", McSaveDataActions);
// src/components/save-data/mc-save-data-confirm/mc-save-data-confirm.styles.ts
var McSaveDataConfirmStyles = i`
  :host {
    display: block;
    color: var(--mc-text-paper);
  }
  .title {
    margin: 0 0 10px;
    font-family: var(--mc-font-display);
    font-size: 22px;
    font-weight: 400;
    letter-spacing: 0.04em;
  }
  .body {
    margin: 0 0 16px;
    font-size: var(--mc-small-14, 14px);
    line-height: 1.5;
    opacity: 0.9;
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
  }
  mc-hint-button {
    width: 180px;
    max-width: 100%;
    height: 44px;
    --mc-button-size: 13px;
  }
`;
// src/components/save-data/mc-save-data-confirm/McSaveDataConfirm.ts
/**
* # Save data replace confirm
* Importing or receiving a save replaces what is on the device, so a good file lands here first: what the file holds and
* that it overwrites, then Cancel (stop `cancel`, with its Cancel glyph) and Replace (stop `replace`, the attack red: the
* word says it, never the colour alone).
*
* @element mc-save-data-confirm
* @prop input - `SaveDataConfirmInput`.
* @fires mc-save-data - `{ type: "menu" }` from Cancel, `{ type: "replace" }` from Replace.
*/
var McSaveDataConfirm = class extends i$1 {
	static styles = [McSaveDataConfirmStyles];
	static properties = { input: { attribute: false } };
	constructor() {
		super();
		this.input = null;
	}
	#say(type) {
		return (event) => {
			event.stopPropagation();
			this.dispatchEvent(saveDataEvent({ type }));
		};
	}
	render() {
		const input = this.input;
		if (!input) return A;
		return b`<h3 class="title">${input.title}</h3>
      <p class="body">${input.body}</p>
      <div class="buttons">
        <mc-hint-button
          kind="secondary"
          data-stop="cancel"
          .label=${input.cancelLabel}
          .glyph=${input.cancelGlyph}
          @mc-press=${this.#say("menu")}
        ></mc-hint-button>
        <mc-hint-button
          kind="primary"
          data-stop="replace"
          .label=${input.confirmLabel}
          @mc-press=${this.#say("replace")}
        ></mc-hint-button>
      </div>`;
	}
};
// src/components/save-data/mc-save-data-confirm/mc-save-data-confirm.ts
if (!customElements.get("mc-save-data-confirm")) customElements.define("mc-save-data-confirm", McSaveDataConfirm);
// src/components/save-data/mc-save-data-receive/mc-save-data-receive.styles.ts
var McSaveDataReceiveStyles = i`
  :host {
    display: block;
    color: var(--mc-text-paper);
  }
  .title {
    margin: 0 0 8px;
    font-family: var(--mc-font-display);
    font-size: 22px;
    font-weight: 400;
    letter-spacing: 0.04em;
  }
  .help {
    margin: 0 0 14px;
    font-size: var(--mc-small-12, 12px);
    line-height: 1.5;
    opacity: 0.85;
  }
  mc-text-field {
    display: block;
    width: min(100%, 320px);
    margin-bottom: 14px;
    font-family: var(--mc-font-mono);
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
  }
  mc-hint-button {
    width: 150px;
    max-width: 100%;
    height: 44px;
    --mc-button-size: 13px;
  }
`;
// src/components/save-data/mc-save-data-receive/McSaveDataReceive.ts
/**
* # Save data Receive
* The Receive step: the instructions, the code field (`mc-text-field`, stop `code`, 18px mono so a code reads the same
* everywhere; the screen keeps what was typed), Receive (stop `receive`) and Back (stop `back-menu`). Enter in the field
* (a `submits` field, IME-safe) asks for the save as the button does, through one guard on the current model. While the service answers only the title shows.
*
* @element mc-save-data-receive
* @prop input - `SaveDataReceiveInput`.
* @fires mc-save-data - `{ type: "receive" }` or `{ type: "menu" }`.
* @fires mc-input - The field's text (`McInputDetail`), passed through.
* @fires mc-field-focus - The caret went into or left the field, passed through.
*/
var McSaveDataReceive = class extends i$1 {
	static styles = [McSaveDataReceiveStyles];
	static properties = { input: { attribute: false } };
	constructor() {
		super();
		this.input = null;
	}
	/** The code field, for the scene's caret rules. */
	get field() {
		return this.renderRoot.querySelector("mc-text-field");
	}
	/**
	* The one receive: Enter in the field (`mc-submit`, which is IME-safe and inert while the field is disabled) and the
	* Receive button both come here, and both read the model as it is now: nothing is asked while the service is already
	* answering, even before the old field has been redrawn away.
	*/
	receive() {
		if (!this.input || this.input.fetching) return false;
		this.dispatchEvent(saveDataEvent({ type: "receive" }));
		return true;
	}
	#submitted = (event) => {
		event.stopPropagation();
		this.receive();
	};
	#menu = (event) => {
		event.stopPropagation();
		this.dispatchEvent(saveDataEvent({ type: "menu" }));
	};
	#received = (event) => {
		event.stopPropagation();
		this.receive();
	};
	render() {
		const input = this.input;
		if (!input) return A;
		if (input.fetching) return b`<h3 class="title">${input.title}</h3>`;
		return b`<h3 class="title">${input.title}</h3>
      <p class="help">${input.help}</p>
      <mc-text-field
        data-stop="code"
        .value=${input.value}
        .placeholder=${input.placeholder}
        .size=${18}
        submits
        @mc-submit=${this.#submitted}
      ></mc-text-field>
      <div class="buttons">
        <mc-hint-button
          kind="secondary"
          data-stop="receive"
          .label=${input.receiveLabel}
          @mc-press=${this.#received}
        ></mc-hint-button>
        <mc-hint-button
          kind="secondary"
          data-stop="back-menu"
          .label=${input.backLabel}
          .glyph=${input.backGlyph}
          @mc-press=${this.#menu}
        ></mc-hint-button>
      </div>`;
	}
};
// src/components/save-data/mc-save-data-receive/mc-save-data-receive.ts
if (!customElements.get("mc-save-data-receive")) customElements.define("mc-save-data-receive", McSaveDataReceive);
// src/components/save-data/mc-save-data-send/mc-save-data-send.styles.ts
var McSaveDataSendStyles = i`
  :host {
    display: block;
    color: var(--mc-text-paper);
  }
  .layout {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 18px 24px;
  }
  .text {
    flex: 1 1 280px;
    min-width: 0;
  }
  mc-qr-code {
    flex: 0 1 220px;
    --qr-size: 220px;
  }
  .title {
    margin: 0 0 8px;
    font-family: var(--mc-font-display);
    font-size: 22px;
    font-weight: 400;
    letter-spacing: 0.04em;
  }
  .help {
    margin: 0 0 14px;
    font-size: var(--mc-small-12, 12px);
    line-height: 1.5;
    opacity: 0.85;
  }
  .code {
    margin: 0 0 14px;
    font-family: var(--mc-font-mono);
    font-size: clamp(16px, 5vw, 30px);
    letter-spacing: 0.04em;
    overflow-wrap: anywhere;
  }
  .countdown {
    margin: 0 0 12px;
    font-size: var(--mc-small-14, 14px);
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
  }
  mc-hint-button {
    width: 180px;
    max-width: 100%;
    height: 44px;
    --mc-button-size: 13px;
  }
`;
// src/components/save-data/mc-save-data-send/McSaveDataSend.ts
/**
* # Save data Send
* The Send step: while the save uploads, only its title; then the instructions, the code in the mono face, the countdown
* and a QR code (`mc-qr-code`) of the receive link beside the text where there is room and under it where there is not.
* Copy code (stop `copy`) turns into New code (stop `new-code`) when the code runs out; Back (stop `back-menu`) returns to
* the six rows. The code is shown in full, never clipped: it wraps before it overflows.
*
* @element mc-save-data-send
* @prop input - `SaveDataSendInput`.
* @fires mc-save-data - `{ type: "copy" }`, `{ type: "new-code" }` or `{ type: "menu" }`.
*/
var McSaveDataSend = class extends i$1 {
	static styles = [McSaveDataSendStyles];
	static properties = { input: { attribute: false } };
	constructor() {
		super();
		this.input = null;
	}
	#say(type) {
		return (event) => {
			event.stopPropagation();
			this.dispatchEvent(saveDataEvent({ type }));
		};
	}
	render() {
		const input = this.input;
		if (!input) return A;
		if (input.phase === "uploading") return b`<h3 class="title">${input.title}</h3>`;
		const first = input.expired ? {
			stop: "new-code",
			label: input.newCodeLabel,
			type: "new-code"
		} : {
			stop: "copy",
			label: input.copyLabel,
			type: "copy"
		};
		return b`<div class="layout">
      <div class="text">
        <h3 class="title">${input.title}</h3>
        <p class="help">${input.help}</p>
        <p class="code" data-key="code">${input.code}</p>
        <p class="countdown" data-key="countdown">${input.countdown}</p>
        <div class="buttons">
          <mc-hint-button
            kind="secondary"
            data-stop=${first.stop}
            .label=${first.label}
            @mc-press=${this.#say(first.type)}
          ></mc-hint-button>
          <mc-hint-button
            kind="secondary"
            data-stop="back-menu"
            .label=${input.backLabel}
            .glyph=${input.backGlyph}
            @mc-press=${this.#say("menu")}
          ></mc-hint-button>
        </div>
      </div>
      <mc-qr-code .rows=${input.qr} .label=${input.link}></mc-qr-code>
    </div>`;
	}
};
// src/components/save-data/mc-save-data-send/mc-save-data-send.ts
if (!customElements.get("mc-save-data-send")) customElements.define("mc-save-data-send", McSaveDataSend);
// src/components/save-data/mc-save-data-status/mc-save-data-status.styles.ts
var McSaveDataStatusStyles = i`
  :host {
    display: block;
    color: var(--mc-text-paper);
  }
  .line {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    margin: 0;
    font-size: var(--mc-small-12, 12px);
    line-height: 1.45;
    opacity: 0.95;
  }
  .line[data-tone="error"] {
    color: var(--mc-text-caution, var(--mc-text-paper));
  }
  .mark {
    flex: none;
    display: grid;
    place-items: center;
    width: 16px;
    height: 16px;
    border: 2px solid currentColor;
    border-radius: 50%;
    font-size: 11px;
    font-weight: 800;
  }
  mc-hint-button {
    display: block;
    width: min(100%, 200px);
    height: 44px;
    margin-top: 10px;
    --mc-button-size: 13px;
  }
`;
// src/components/save-data/mc-save-data-status/McSaveDataStatus.ts
/**
* # Save data status
* The line under the step: what just happened or that a file is in flight, a polite live region. An error says so in its
* words (the text arrives already prefixed with "Problem:") and in a caution mark, never in colour alone. When the
* service is unavailable an Export button (stop `status-export`) offers the offline way to move a save.
*
* @element mc-save-data-status
* @prop input - `SaveDataStatusInput`.
* @fires mc-save-data - `{ type: "status-export" }`.
*/
var McSaveDataStatus = class extends i$1 {
	static styles = [McSaveDataStatusStyles];
	static properties = { input: { attribute: false } };
	constructor() {
		super();
		this.input = null;
	}
	render() {
		const input = this.input;
		if (!input) return A;
		return b`<p class="line" data-tone=${input.tone} role="status">
        ${input.tone === "error" ? b`<span class="mark" aria-hidden="true">!</span>` : A}<span
          >${input.text}</span
        >
      </p>
      ${input.exportLabel ? b`<mc-hint-button
              kind="secondary"
              data-stop="status-export"
              .label=${input.exportLabel}
              @mc-press=${(event) => {
			event.stopPropagation();
			this.dispatchEvent(saveDataEvent({ type: "status-export" }));
		}}
            ></mc-hint-button>` : A}`;
	}
};
// src/components/save-data/mc-save-data-status/mc-save-data-status.ts
if (!customElements.get("mc-save-data-status")) customElements.define("mc-save-data-status", McSaveDataStatus);
// src/views/save-data/mc-save-data-page/mc-save-data-page.styles.ts
/** Save data's own part of the shared shell: one column at most 760px wide that scrolls when the step is taller than the screen. */
var McSaveDataPageStyles = i`
  :host {
    display: block;
    box-sizing: border-box;
    width: 100%;
    height: 100%;
  }
  *,
  *::before,
  *::after {
    box-sizing: inherit;
  }
  mc-settings-shell {
    --shell-column: 760px;
    --shell-gap: 16px;
  }
`;
// src/views/save-data/mc-save-data-page/McSaveDataPage.ts
/**
* # Save data (page)
* Settings ▸ Save data as one element that composes sections and holds no state: the ink `mc-top-bar`, then the step
* (the six action rows, the replace confirm, Send or Receive) and the status line under it. The body scrolls natively, so
* a short screen (a phone held sideways) never draws one control over another. The scene mounts it, sets `model` and
* hears `mc-save-data`.
*
* Needs `@mc/ui` defined (`mc-top-bar`, `mc-hint-button`, `mc-stamp`, `mc-qr-code`, `mc-text-field`).
*
* @element mc-save-data-page
* @prop model - `SaveDataPageModel`.
* @attr phone - Set from the model.
* @fires mc-save-data - Any section's `SaveDataEventDetail`.
*/
var McSaveDataPage = class extends i$1 {
	static styles = [ThemeStyles, McSaveDataPageStyles];
	static properties = {
		model: { attribute: false },
		phone: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.model = null;
		this.phone = false;
	}
	willUpdate() {
		this.phone = this.model?.phone ?? false;
	}
	/** The code field on the Receive step, for the scene's caret rules. */
	get codeField() {
		return this.renderRoot.querySelector("mc-save-data-receive")?.field ?? null;
	}
	#step(m) {
		const step = m.step;
		switch (step.kind) {
			case "menu": return b`<mc-save-data-actions .input=${step.actions}></mc-save-data-actions>`;
			case "confirm": return b`<mc-save-data-confirm .input=${step.confirm}></mc-save-data-confirm>`;
			case "send": return b`<mc-save-data-send .input=${step.send}></mc-save-data-send>`;
			case "receive": return b`<mc-save-data-receive .input=${step.receive}></mc-save-data-receive>`;
			case "busy": return A;
		}
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-settings-shell
      .heading=${m.bar.title}
      .backLabel=${m.bar.backLabel}
      .backGlyph=${m.bar.backGlyph}
      ?compact=${m.phone}
      body-key="body"
      @mc-shell-back=${(event) => {
			event.stopPropagation();
			this.dispatchEvent(saveDataEvent({ type: "back" }));
		}}
    >
      ${this.#step(m)} ${m.status ? b`<mc-save-data-status .input=${m.status}></mc-save-data-status>` : A}
    </mc-settings-shell>`;
	}
};
// src/views/save-data/mc-save-data-page/mc-save-data-page.ts
if (!customElements.get("mc-save-data-page")) customElements.define("mc-save-data-page", McSaveDataPage);
// src/scenes/save-data/save-data-compose.ts
/** A link as a QR code's modules, one string of "1" (dark) and "0" per row (`mc-qr-code`). */
var qrRowsOf = (link) => encode(link, {
	ecc: "M",
	border: 0
}).data.map((row) => row.map((dark) => dark ? "1" : "0").join(""));
/** The six action rows, worded now so a language switch shows at once. */
function actionRowsOf() {
	const consent = readConsent();
	const row = (id, title, detail, label) => ({
		id,
		title,
		detail,
		label,
		beta: id === "sync"
	});
	return [
		row("export", exportRowTitle(), exportRowDetail(), t("saveData.button.export")),
		row("import", importRowTitle(), importRowDetail(), t("saveData.button.import")),
		row("send", sendRowTitle(), sendRowDetail(), t("saveData.button.send")),
		row("receive", receiveRowTitle(), receiveRowDetail(), t("saveData.button.receive")),
		row("sync", syncRowTitle(), t("sync.statusLine", { status: syncStatusDisplay(syncService().isOn(), syncService().status.get(), Date.now()) }), t("saveData.button.sync")),
		row("global", globalRowTitle(), globalRowDetail(consent), globalRowButton(consent))
	];
}
function composeStep(step, context) {
	const { cancelGlyph } = context;
	if (step.kind === "confirm") return {
		input: {
			kind: "confirm",
			confirm: {
				...replaceConfirmOf(step.file, syncService().isOn()),
				cancelGlyph
			}
		},
		order: ["cancel", "replace"],
		qr: context.qr
	};
	if (step.kind === "send") {
		const title = sendRowTitle();
		if (step.phase.kind === "uploading") return {
			input: {
				kind: "send",
				send: {
					phase: "uploading",
					title
				}
			},
			order: [],
			qr: context.qr
		};
		const phase = step.phase;
		const link = receiveLinkOf(phase.code, location);
		const qr = context.qr?.link === link ? context.qr : {
			link,
			rows: qrRowsOf(link)
		};
		const left = countdownOf(phase.expiresAt, Date.now());
		return {
			input: {
				kind: "send",
				send: {
					phase: "showing",
					title,
					help: context.short ? t("saveData.send.helpShort") : t("saveData.send.help"),
					code: codeTextOf(phase.code),
					qr: qr.rows,
					link,
					countdown: left.text,
					expired: left.expired,
					copyLabel: t("saveData.copyCode"),
					newCodeLabel: t("saveData.newCode"),
					backLabel: t("saveData.back"),
					backGlyph: cancelGlyph
				}
			},
			order: [left.expired ? "new-code" : "copy", "back-menu"],
			qr
		};
	}
	if (step.kind === "receive") {
		const fetching = step.phase === "fetching";
		return {
			input: {
				kind: "receive",
				receive: {
					title: receiveRowTitle(),
					fetching,
					help: t("saveData.receive.help"),
					value: step.input,
					placeholder: "ABCD-EFGH-JKMN",
					receiveLabel: t("saveData.button.receive"),
					backLabel: t("saveData.back"),
					backGlyph: cancelGlyph
				}
			},
			order: fetching ? [] : [
				"code",
				"receive",
				"back-menu"
			],
			qr: context.qr
		};
	}
	if (step.kind === "busy") return {
		input: { kind: "busy" },
		order: [],
		qr: context.qr
	};
	return {
		input: {
			kind: "menu",
			actions: {
				rows: actionRowsOf(),
				disabled: false
			}
		},
		order: [
			"export",
			"import",
			"send",
			"receive",
			"sync",
			"global"
		].map((id) => `row:${id}`),
		qr: context.qr
	};
}
/** The line under the step: that a file is in flight, or what the last action said. */
function statusInputOf(status, working) {
	if (working) return {
		text: t("saveData.working"),
		tone: "ok",
		exportLabel: null
	};
	if (status.tone === "none") return null;
	const error = status.tone === "error";
	return {
		text: error ? t("saveData.problem", { text: status.text }) : status.text,
		tone: error ? "error" : "ok",
		exportLabel: status.offerExport ? t("saveData.button.export") : null
	};
}
// src/scenes/save-data.ts
/**
* Settings ▸ Save data: export everything this device has saved (games, decks, campaigns, unlocks) to a file, or
* import such a file back. Launched over Settings (`scenes/settings.ts`); Back or Escape stops only this overlay.
*
* Importing replaces what's on the device, so a good file first lands on a confirm step inside this overlay
* (wording from `view/save-data-model.ts`); only "Replace" writes anything, then reloads so every store re-reads
* what it was just given. The I/O lives in `save-data/`; this scene only hands the page its model and calls it.
*
* Send to / Receive from another device (issue #276) move the same file through the sync Worker with a short code:
* Send shows the code, a QR code of the receive link and a countdown; Receive takes a typed code (or one filled in
* from a `#receive=` link, `save-data/receive-link.ts`) and lands on the same replace confirm as Import. Wording
* and the countdown are in `view/save-transfer-model.ts`.
*
* **The screen is one custom element**, `mc-save-data-page` (`views/save-data/`), composing the sections in
* `components/save-data/` (the six action rows, the replace confirm, Send, Receive, the status line) under an
* `mc-top-bar`. The scene keeps the press shield, the entrance and exit motion, the focus route, the steps and the I/O.
*/
var SaveDataOverlay = class extends __webpack_exports__default.Scene {
	#render = new SceneRender(() => sceneOpen(this));
	#route = null;
	#mounted = null;
	#glyphs;
	#motion = new OverlayMotion();
	#anchor = null;
	#step = { kind: "menu" };
	#status = NO_STATUS;
	/** Once a second while a code is showing: the screen is drawn again for the countdown, until the code runs out. */
	#ticker = null;
	/** The stop Start presses on the step now showing, or null (the menu and the replace confirm have none). */
	#primary = null;
	/** The caret is in the code field: the route stands aside. */
	#typing = false;
	/** The code field takes the caret when the Receive step is drawn next (a keyboard or mouse player types at once). */
	#focusCode = false;
	#stamp = 0;
	#qr = null;
	constructor() {
		super(SCENES.saveData);
	}
	create(data = {}) {
		this.#render.reopen();
		this.sys.settings.data = {};
		this.#motion = new OverlayMotion();
		this.#step = data.receive ? {
			kind: "receive",
			phase: "typing",
			input: codeTextOf(data.receive)
		} : { kind: "menu" };
		this.#status = NO_STATUS;
		this.#typing = false;
		this.#focusCode = false;
		const { width, height } = this.scale.gameSize;
		addPressShield(this, {
			x: 0,
			y: 0,
			width,
			height
		});
		this.#anchor = this.add.graphics();
		const mounted = mountElement(this, "mc-save-data-page", {
			x: 0,
			y: 0,
			width,
			height
		});
		this.#mounted = mounted;
		mounted.region.follow(this.#anchor);
		mounted.element.addEventListener("mc-save-data", (event) => this.#heard(event.detail));
		mounted.element.addEventListener("mc-field-focus", (event) => {
			this.#typing = event.detail.focused;
		});
		mounted.element.addEventListener("mc-input", (event) => {
			const step = this.#step;
			if (step.kind === "receive" && step.phase === "typing") this.#step = {
				...step,
				input: event.detail.value
			};
		});
		const unbind = bindStopFocus(mounted.element, (key) => this.#route?.focusKey(key));
		this.#glyphs = new ControlGlyphs(this, () => this.#draw());
		bindTextFieldEscape(this, () => {
			const field = this.#mounted?.element.codeField;
			return field ? {
				focused: field.isFocused,
				blur: () => field.blurInput()
			} : null;
		}, () => this.scene.isActive(SCENES.syncData));
		this.#route = new FocusRoute(this, {
			ring: domFocusRing,
			blocked: () => this.#typing || this.scene.isActive(SCENES.syncData),
			onCancel: () => this.#cancel(),
			onPause: () => this.#primary?.()
		});
		const onResize = () => this.#draw();
		this.scale.on("resize", onResize, this);
		let subscribed = false;
		const unsubscribe = syncService().status.subscribe(() => {
			if (subscribed && this.sys.isActive() && this.#step.kind === "menu" && !this.scene.isActive(SCENES.syncData)) this.#draw();
		});
		subscribed = true;
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.#render.close();
			unsubscribe();
			unbind();
			this.#glyphs.dispose();
			this.scale.off("resize", onResize, this);
			this.#clearTicker();
			this.#mounted = null;
		});
		this.#focusCode = this.#step.kind === "receive" && !this.sys.game.device.input.touch && this.#step.input === "";
		this.#draw(() => {
			if (data.row !== void 0) this.#route?.focusKey(`row:${data.row}`);
		});
		if (data.syncLink) this.#openSync(data.syncLink);
	}
	#heard(detail) {
		if (this.#motion.leaving) return;
		switch (detail.type) {
			case "back": return this.#working ? void 0 : this.#close();
			case "action":
				if (this.#working) return;
				return this.#act(detail.id);
			case "menu": return this.#set({ kind: "menu" }, NO_STATUS);
			case "replace":
				if (this.#step.kind === "confirm") this.#replace(this.#step.file);
				return;
			case "copy":
				if (this.#step.kind === "send" && this.#step.phase.kind === "showing") this.#copy(this.#step.phase.code);
				return;
			case "new-code":
				this.#send();
				return;
			case "receive":
				this.#receive();
				return;
			case "status-export":
				this.#export();
				return;
		}
	}
	#act(id) {
		if (id === "export") this.#export();
		else if (id === "import") this.#import();
		else if (id === "send") this.#send();
		else if (id === "receive") {
			this.#focusCode = !this.sys.game.device.input.touch;
			this.#set({
				kind: "receive",
				phase: "typing",
				input: ""
			}, NO_STATUS);
		} else if (id === "sync") this.#openSync();
		else this.#toggleGlobal();
	}
	/** Sync across devices is its own overlay, over this one. */
	#openSync(link) {
		if (this.scene.isActive(SCENES.syncData) || this.#working) return;
		this.input.enabled = false;
		this.scene.launch(SCENES.syncData, link ? { link } : {});
		this.scene.get(SCENES.syncData).events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.input.enabled = true;
			if (this.sys.isActive()) this.#draw();
		});
	}
	/**
	* Share anonymous game results (global win rates): on or off, on this device only, with no network. Turning it on
	* hands the finished games so far to `turnOnGlobalStats`, which marks them sent so none of them ever is.
	*/
	async #toggleGlobal() {
		if (this.#step.kind !== "menu" || this.#working) return;
		let saved;
		if (readConsent() === "on") saved = turnOffGlobalStats();
		else try {
			saved = turnOnGlobalStats(finishedIdsOf(await appSession().store.listSaves()));
		} catch {
			saved = false;
		}
		if (!this.sys.isActive() || this.#step.kind !== "menu") return;
		this.#set({ kind: "menu" }, saved ? NO_STATUS : {
			tone: "error",
			text: globalRowFailed()
		});
	}
	#close() {
		this.#motion.exit(this, () => this.scene.stop());
	}
	/** Escape: backs out of the confirm, Send or Receive first, then closes; ignored while something is in flight. */
	#cancel() {
		if (this.#working) return;
		if (this.#step.kind === "menu") this.#close();
		else this.#set({ kind: "menu" }, NO_STATUS);
	}
	/** A file is being written, uploaded or fetched: nothing can be pressed until it answers. */
	get #working() {
		const step = this.#step;
		return step.kind === "busy" || step.kind === "send" && step.phase.kind === "uploading" || step.kind === "receive" && step.phase === "fetching";
	}
	#set(step, status) {
		this.#step = step;
		this.#status = status;
		this.#draw();
	}
	async #export() {
		if (this.#working) return;
		this.#set({ kind: "busy" }, NO_STATUS);
		let error;
		try {
			await deliverSaveFile(await exportSaveData());
		} catch (caught) {
			error = caught ?? /* @__PURE__ */ new Error("unknown error");
		}
		if (this.sys.isActive()) this.#set({ kind: "menu" }, exportStatusOf(error));
	}
	async #import() {
		if (this.#step.kind !== "menu") return;
		const picked = await pickSaveFile();
		if (!this.sys.isActive() || picked === null) return;
		if (!picked.ok) this.#set({ kind: "menu" }, badFileStatusOf(picked.error));
		else this.#set({
			kind: "confirm",
			file: picked.file
		}, NO_STATUS);
	}
	/** Uploads the save and shows its code. Also "New code" once a code has run out. */
	async #send() {
		const from = this.#step;
		if (from.kind === "send" ? from.phase.kind !== "showing" || Date.now() < from.phase.expiresAt : from.kind !== "menu") return;
		if (syncServiceUrl() === null) {
			this.#set({ kind: "menu" }, transferFailureStatusOf({ kind: "unavailable" }));
			return;
		}
		this.#set({
			kind: "send",
			phase: { kind: "uploading" }
		}, NO_STATUS);
		let sent;
		try {
			sent = await sendSaveFile(await exportSaveData());
		} catch (error) {
			if (this.sys.isActive()) this.#set({ kind: "menu" }, sendFailedStatusOf(error));
			return;
		}
		if (!this.sys.isActive()) return;
		if (sent.ok) this.#set({
			kind: "send",
			phase: {
				kind: "showing",
				code: sent.code,
				expiresAt: sent.expiresAt
			}
		}, NO_STATUS);
		else this.#set({ kind: "menu" }, transferFailureStatusOf(sent.failure));
	}
	#copy(code) {
		const clipboard = typeof navigator !== "undefined" ? navigator.clipboard : void 0;
		const done = (status) => {
			if (this.sys.isActive() && this.#step.kind === "send") this.#set(this.#step, status);
		};
		if (!clipboard?.writeText) {
			done(COPY_FAILED_STATUS);
			return;
		}
		clipboard.writeText(codeTextOf(code)).then(() => done(COPIED_STATUS), () => done(COPY_FAILED_STATUS));
	}
	/** Receive's button (and Enter in the field): check the typed code, ask the service, go to the replace confirm. */
	async #receive() {
		const step = this.#step;
		if (step.kind !== "receive" || step.phase !== "typing") return;
		const typed = typedCodeOf(step.input);
		if ("status" in typed) {
			this.#set(step, typed.status);
			return;
		}
		if (syncServiceUrl() === null) {
			this.#set(step, transferFailureStatusOf({ kind: "unavailable" }));
			return;
		}
		this.#set({
			kind: "receive",
			phase: "fetching",
			input: step.input
		}, NO_STATUS);
		let got;
		try {
			got = await receiveSaveFile(typed.code);
		} catch {
			got = {
				ok: false,
				failure: { kind: "unavailable" }
			};
		}
		if (!this.sys.isActive()) return;
		if (got.ok) this.#set({
			kind: "confirm",
			file: got.file
		}, NO_STATUS);
		else this.#set({
			kind: "receive",
			phase: "typing",
			input: step.input
		}, transferFailureStatusOf(got.failure));
	}
	async #replace(file) {
		this.#set({ kind: "busy" }, NO_STATUS);
		try {
			await importSaveData(file);
		} catch (error) {
			if (this.sys.isActive()) this.#set({ kind: "menu" }, importFailedStatusOf(error));
			return;
		}
		location.reload();
	}
	#clearTicker() {
		this.#ticker?.remove(false);
		this.#ticker = null;
	}
	/** The once-a-second tick: the countdown line, or a redraw into the expired state. */
	#tick() {
		const step = this.#step;
		if (step.kind !== "send" || step.phase.kind !== "showing") return;
		if (countdownOf(step.phase.expiresAt, Date.now()).expired) this.#status = NO_STATUS;
		this.#draw();
	}
	#stepInput() {
		this.#clearTicker();
		this.#primary = null;
		const composed = composeStep(this.#step, {
			cancelGlyph: hintGlyphOf(this.#glyphs.glyph("cancel", ["cancel"], "ink", 44)),
			short: this.scale.gameSize.height < 520,
			qr: this.#qr
		});
		this.#qr = composed.qr;
		const step = this.#step;
		if (step.kind === "send" && step.phase.kind === "showing") {
			const phase = step.phase;
			const expired = countdownOf(phase.expiresAt, Date.now()).expired;
			if (!expired) this.#ticker = this.time.addEvent({
				delay: 1e3,
				loop: true,
				callback: () => this.#tick()
			});
			this.#primary = expired ? () => void this.#send() : () => this.#copy(phase.code);
		} else if (step.kind === "receive" && step.phase === "typing") this.#primary = () => void this.#receive();
		return composed;
	}
	#draw(after) {
		const mounted = this.#mounted;
		if (this.#motion.leaving || !mounted) return;
		const { region, element } = mounted;
		const { width, height } = this.scale.gameSize;
		const stamp = ++this.#stamp;
		const form = formFactorFor(width, height);
		const phone = form === "phone" || form === "phoneLandscape";
		this.#glyphs.reset();
		const { input, order } = this.#stepInput();
		const status = statusInputOf(this.#status, this.#working);
		const backGlyph = this.#glyphs.glyph("back", ["cancel"], "ink", 44);
		this.#glyphs.settled();
		const model = {
			phone,
			bar: {
				title: t("settings.saveData.title"),
				backLabel: phone ? "◂" : "◂ " + t("guide.back"),
				backGlyph: this.#working ? null : hintGlyphOf(backGlyph)
			},
			step: input,
			status
		};
		region.setRect({
			x: 0,
			y: 0,
			width,
			height
		});
		element.model = model;
		this.#motion.enter(this, {
			scrim: [],
			panels: this.#anchor ? [this.#anchor] : []
		});
		this.#render.render(element, () => {
			if (stamp !== this.#stamp || !this.#mounted) return;
			const stops = focusStopsOf(element, (target) => region.rectOf(target));
			const keys = [
				"back",
				...order,
				...status?.exportLabel ? ["status-export"] : []
			];
			this.#route?.set(keys.filter((key) => stops.has(key)), stops);
			if (this.#focusCode && element.codeField) {
				this.#focusCode = false;
				element.codeField.focusInput();
			}
			after?.();
		});
	}
};
export { SaveDataOverlay };
