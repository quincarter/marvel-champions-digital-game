import { G as i$1, J as b, K as A, V as ThemeStyles, X as i } from "./dom-ring-DIjOu6gq.js";
import { i as ownedDialogKey, n as dialogKeys, t as dialogButton } from "./dialog-actions-DQ7EsVWV.js";
import { t as roomDialogEvent } from "./room-dialogs.types-BnYYY8uh.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { r as askHost } from "./room-Dz31bzXh.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { t as OverlayScene } from "./overlay-scene-B39esnhS.js";
// src/components/room-dialogs/mc-room-ask-dialog/mc-room-ask-dialog.styles.ts
var McRoomAskDialogStyles = i`
  :host {
    display: contents;
  }
  .body {
    margin: 0 0 12px;
    font-size: 15px;
    line-height: 1.35;
    opacity: 0.9;
  }
  .field {
    display: block;
    height: var(--mc-primary-height, 52px);
  }
  .buttons {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  mc-popup-button {
    position: relative;
    display: block;
    height: var(--mc-primary-height, 52px);
    --mc-button-size: 13px;
  }
`;
// src/components/room-dialogs/mc-room-ask-dialog/McRoomAskDialog.ts
/**
* # Ask for a change (dialog)
* A seated guest's note to the host: a heading, a line of explanation, a one-line text field and Cancel / Send. The field is
* a real input, so the phone's keyboard and caret are the browser's. Presses raise `mc-room-dialog` `{ type: "press", key }`
* with `cancel` or `send`; a tap on the scrim raises `mc-dialog-dismiss`; the text is the field's own `mc-input`.
*
* Focus stops: `field`, `cancel`, `send`.
*
* @element mc-room-ask-dialog
* @prop model - The dialog (`RoomAskModel`).
* @fires mc-room-dialog - `RoomDialogEvent`.
*/
var McRoomAskDialog = class extends i$1 {
	static styles = [ThemeStyles, McRoomAskDialogStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	/** The note field, for the scene's caret, blur and `restoreValue`. */
	get field() {
		return this.renderRoot.querySelector("mc-text-field");
	}
	#press = (event) => {
		const m = this.model;
		const key = m ? ownedDialogKey(event, dialogKeys([m.cancel, m.send])) : null;
		if (key) this.dispatchEvent(roomDialogEvent({
			type: "press",
			key
		}));
	};
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-dialog .heading=${m.heading} .width=${520} @mc-activate=${this.#press}>
      <p class="body">${m.body}</p>
      <mc-text-field
        class="field"
        data-stop="field"
        data-key="field"
        .value=${m.value}
        .placeholder=${m.placeholder}
      ></mc-text-field>
      <div slot="footer" class="buttons">${dialogButton(m.cancel, m.glyphs)} ${dialogButton(m.send, m.glyphs)}</div>
    </mc-dialog>`;
	}
};
// src/components/room-dialogs/mc-room-ask-dialog/mc-room-ask-dialog.ts
if (!customElements.get("mc-room-ask-dialog")) customElements.define("mc-room-ask-dialog", McRoomAskDialog);
// src/scenes/room-ask.ts
var RoomAskOverlay = class extends OverlayScene {
	#value = "";
	constructor() {
		super(SCENES.roomAsk);
	}
	init() {
		this.#value = "";
	}
	create() {
		const { element } = this.openOverlay({
			tag: "mc-room-ask-dialog",
			glyphs: true,
			pressEvent: "mc-room-dialog",
			onPress: (key) => {
				if (key === "send") this.#send();
				else if (key === "cancel") this.close();
			},
			field: () => this.overlay?.element.field ?? null,
			route: { primary: () => "send" },
			redraw: () => this.#draw()
		});
		element.addEventListener("mc-input", (event) => {
			const { value } = event.detail;
			if (value.length > 140) element.field?.restoreValue(this.#value);
			else this.#value = value;
		});
		this.#draw();
	}
	#send() {
		askHost("adjust", this.#value.trim().slice(0, 140));
		this.close();
	}
	#draw() {
		const glyphs = this.glyphs;
		if (!glyphs) return;
		glyphs.reset();
		const cancel = glyphs.glyph("cancel", ["cancel"], "paper", 52);
		const send = glyphs.glyph("send", ["pause"], "ink", 52);
		this.present((element) => {
			element.model = {
				heading: t("ask.title"),
				body: t("ask.body"),
				placeholder: t("ask.placeholder"),
				value: this.#value,
				cancel: {
					key: "cancel",
					label: t("ask.cancel"),
					kind: "secondary"
				},
				send: {
					key: "send",
					label: t("ask.send"),
					kind: "primary"
				},
				glyphs: {
					...cancel ? { cancel } : {},
					...send ? { send } : {}
				}
			};
		}, { focus: (element) => element.field });
		glyphs.settled();
	}
};
export { RoomAskOverlay };
