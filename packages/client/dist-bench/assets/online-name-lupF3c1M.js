import { G as i$1, J as b, K as A, V as ThemeStyles, X as i, i as collectStops } from "./dom-ring-DIjOu6gq.js";
import { i as ownedDialogKey, r as ownedDialogDismiss, t as dialogButton } from "./dialog-actions-DQ7EsVWV.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { B as setOnlineName, b as onlineName } from "./room-Dz31bzXh.js";
import { B as cleanOnlineName } from "./input-shortcuts-BDd0Axu9.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { t as OverlayScene } from "./overlay-scene-B39esnhS.js";
// src/views/online/mc-online-name-dialog/mc-online-name-dialog.styles.ts
var McOnlineNameDialogStyles = i`
  :host {
    display: block;
    position: absolute;
    inset: 0;
  }
  .body {
    margin: 0 0 12px;
    font-size: 15px;
    line-height: 1.4;
    opacity: 0.9;
  }
  mc-text-field {
    height: 52px;
  }
  .problem {
    margin: 10px 0 0;
    font-size: 15px;
    font-weight: 700;
  }
  .buttons {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    height: 48px;
  }
`;
// src/views/online/mc-online-name-dialog/mc-online-name-dialog.types.ts
/** The one event the name prompt raises (composed, bubbling); it is in `GUARDED_EVENTS`. */
var ONLINE_NAME_EVENT = "mc-online-name";
function onlineNameEvent(detail) {
	return new CustomEvent(ONLINE_NAME_EVENT, {
		detail,
		bubbles: true,
		composed: true
	});
}
// src/views/online/mc-online-name-dialog/McOnlineNameDialog.ts
/**
* # Online name (dialog)
* "Your name" for online play: a dialog with the explanation, one name field (the focus stop `field`) and Cancel /
* Continue (`cancel`, `continue`). The field says what was typed and, on Enter, continues; the scene keeps the accepted
* text and puts the field back to it (`field`'s `restoreValue`). A tap on the scrim cancels. The body scrolls natively on
* a short screen while the field and the buttons stay put.
*
* Needs `@mc/ui` defined (`mc-dialog`, `mc-text-field`, `mc-popup-button`).
*
* @element mc-online-name-dialog
* @prop model - `OnlineNameDialogModel`.
* @fires mc-online-name - `input`, `continue` or `cancel`.
*/
var McOnlineNameDialog = class extends i$1 {
	static styles = [ThemeStyles, McOnlineNameDialogStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	/** The name field, for the scene's `restoreValue`, its caret and the pad's way out of it. */
	get field() {
		return this.renderRoot.querySelector("mc-text-field");
	}
	/** The dialog's native scroller, for the pad's stick. */
	get scroller() {
		return this.renderRoot.querySelector("mc-dialog")?.scroller ?? null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-dialog
      .heading=${m.title}
      .width=${520}
      @mc-dialog-dismiss=${(event) => {
			if (ownedDialogDismiss(event)) this.dispatchEvent(onlineNameEvent({ type: "cancel" }));
		}}
      @mc-activate=${(event) => {
			const key = ownedDialogKey(event, ["cancel", "continue"]);
			if (key) this.dispatchEvent(onlineNameEvent({ type: key === "cancel" ? "cancel" : "continue" }));
		}}
    >
      <p class="body">${m.body}</p>
      <mc-text-field
        data-stop="field"
        submits
        .maxLength=${m.maxLength}
        .value=${m.value}
        .placeholder=${m.placeholder}
        @mc-input=${(event) => {
			event.stopPropagation();
			this.dispatchEvent(onlineNameEvent({
				type: "input",
				text: event.detail.value
			}));
		}}
        @mc-submit=${(event) => {
			event.stopPropagation();
			this.dispatchEvent(onlineNameEvent({ type: "continue" }));
		}}
      ></mc-text-field>
      ${m.problem ? b`<p class="problem" role="alert">${m.problem}</p>` : A}
      <div slot="footer" class="buttons">
        ${dialogButton({
			key: "cancel",
			label: m.cancelLabel,
			kind: "secondary"
		}, m.cancelGlyph ? { cancel: m.cancelGlyph } : {})}
        ${dialogButton({
			key: "continue",
			label: m.continueLabel,
			kind: "primary"
		}, {})}
      </div>
    </mc-dialog>`;
	}
};
// src/views/online/mc-online-name-dialog/mc-online-name-dialog.ts
if (!customElements.get("mc-online-name-dialog")) customElements.define("mc-online-name-dialog", McOnlineNameDialog);
// src/scenes/online-name.ts
var ORDER = [
	"field",
	"cancel",
	"continue"
];
/** The height a pop-up button's glyph is drawn for. */
var BUTTON_HEIGHT = 48;
var OnlineNameOverlay = class extends OverlayScene {
	#data = null;
	/** The name as typed and taken (the field is put back to it, never to a draft). */
	#value = "";
	#problem = false;
	#done = false;
	constructor() {
		super(SCENES.onlineName);
	}
	init(data) {
		this.#data = data;
		this.#value = onlineName();
		this.#problem = false;
		this.#done = false;
	}
	create() {
		const { element } = this.openOverlay({
			tag: "mc-online-name-dialog",
			glyphs: true,
			redraw: () => this.#draw(),
			field: () => this.#field(),
			route: {
				onCancel: () => this.#cancel(),
				primary: () => "continue"
			}
		});
		element.addEventListener("mc-online-name", (event) => {
			if (event.detail.type !== "input" && !this.takePress()) return;
			this.#heard(event.detail);
		});
		this.#draw();
	}
	/** The name field, through the collected stops. */
	#field() {
		const element = this.overlay?.element;
		return (element ? collectStops(element).find((stop) => stop.key === "field")?.element : void 0) ?? null;
	}
	#heard(detail) {
		if (detail.type === "input") this.#value = detail.text;
		else if (detail.type === "continue") this.#continue();
		else this.#cancel();
	}
	#cancel() {
		if (this.#done) return;
		this.#done = true;
		const data = this.#data;
		this.scene.stop();
		data?.onCancel?.();
	}
	#continue() {
		if (this.#done) return;
		const name = cleanOnlineName(this.#value);
		if (name === "") {
			this.#problem = true;
			this.#draw();
			return;
		}
		this.#done = true;
		const kept = setOnlineName(name);
		const data = this.#data;
		this.scene.stop();
		data?.onDone(kept);
	}
	/** Sets the dialog's model and gives the route its stops once it has drawn; the base puts the caret in the field once. */
	#draw() {
		const glyphs = this.glyphs;
		if (!glyphs) return;
		glyphs.reset();
		this.present((element) => {
			element.model = {
				title: t("online.nameTitle"),
				body: t("online.nameBody"),
				placeholder: t("online.namePlaceholder"),
				value: this.#value,
				maxLength: 24,
				problem: this.#problem ? t("online.nameEmpty") : null,
				cancelLabel: t("online.nameCancel"),
				continueLabel: t("online.nameContinue"),
				cancelGlyph: glyphs.glyph("cancel", ["cancel"], "paper", BUTTON_HEIGHT) ?? null
			};
			glyphs.settled();
		}, {
			order: ORDER,
			focus: () => this.#field()
		});
	}
};
export { OnlineNameOverlay };
