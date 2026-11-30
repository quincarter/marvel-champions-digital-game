import { G as i$1, J as b, K as A, V as ThemeStyles, X as i } from "./dom-ring-DIjOu6gq.js";
import { i as acceptSend, n as chatLineModels, r as chatSendBlock, t as ChatTranscript } from "./room-chat-lines-CChXgBSW.js";
import { i as ownedDialogKey, n as dialogKeys, t as dialogButton } from "./dialog-actions-DQ7EsVWV.js";
import { t as roomDialogEvent } from "./room-dialogs.types-BnYYY8uh.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { N as roomState, P as say, y as onRoomState } from "./room-Dz31bzXh.js";
import { n as markChatRead, t as lastChatLines } from "./room-chat-unread-5Ru9srNi.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { t as OverlayScene } from "./overlay-scene-B39esnhS.js";
// src/components/room-dialogs/mc-room-chat-dialog/mc-room-chat-dialog.styles.ts
var McRoomChatDialogStyles = i`
  :host {
    display: contents;
  }
  .lines {
    height: 100%;
  }
  .close {
    position: relative;
    display: block;
    height: var(--mc-target-height, 44px);
    --mc-button-size: 13px;
  }
`;
// src/components/room-dialogs/mc-room-chat-dialog/McRoomChatDialog.ts
/**
* # Room chat (dialog)
* The in-game chat over the board: the newest lines in a native scroll column, the compose row (a real text field and
* Send, `mc-chat-compose`) and Close. The field is one element for the dialog's life, so a line arriving or the keyboard
* resizing the page keeps its caret, selection and IME composition. Close raises `mc-room-dialog`
* `{ type: "press", key: "close" }`; Send and Enter raise `mc-room-chat`.
*
* Focus stops: `field`, `send`, `close`.
*
* @element mc-room-chat-dialog
* @prop model - The dialog (`RoomChatDialogModel`).
* @fires mc-room-dialog - `RoomDialogEvent`.
* @fires mc-room-chat - `RoomChatEvent`.
*/
var McRoomChatDialog = class extends i$1 {
	static styles = [ThemeStyles, McRoomChatDialogStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	get compose() {
		return this.renderRoot.querySelector("mc-chat-compose");
	}
	/** The lines' scrolling column, for the pad's stick and paging. */
	get scroller() {
		return this.renderRoot.querySelector("mc-chat-lines")?.scroller ?? null;
	}
	#press = (event) => {
		const m = this.model;
		const key = m ? ownedDialogKey(event, dialogKeys([m.close])) : null;
		if (key) this.dispatchEvent(roomDialogEvent({
			type: "press",
			key
		}));
	};
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-dialog .heading=${m.heading} .width=${520} tall @mc-activate=${this.#press}>
      <mc-chat-lines class="lines" .model=${m.lines} list-key="chat-list"></mc-chat-lines>
      <mc-chat-compose
        slot="footer"
        .value=${m.value}
        .placeholder=${m.placeholder}
        .sendLabel=${m.sendLabel}
        field-stop="field"
        send-stop="send"
      ></mc-chat-compose>
      ${dialogButton(m.close, m.glyphs, {
			slot: "footer",
			className: "close"
		})}
    </mc-dialog>`;
	}
};
// src/components/room-dialogs/mc-room-chat-dialog/mc-room-chat-dialog.ts
if (!customElements.get("mc-room-chat-dialog")) customElements.define("mc-room-chat-dialog", McRoomChatDialog);
// src/scenes/room-chat.ts
/** How many of the newest lines the list keeps. */
var CHAT_LINES_SHOWN = 60;
var RoomChatOverlay = class extends OverlayScene {
	#value = "";
	#state = roomState();
	#off = null;
	#transcript = new ChatTranscript();
	#toEnd = 0;
	constructor() {
		super(SCENES.roomChat);
	}
	init(data = {}) {
		this.#value = data.draft ?? "";
		this.#transcript = new ChatTranscript();
		this.#toEnd = 0;
	}
	create() {
		const { element } = this.openOverlay({
			tag: "mc-room-chat-dialog",
			glyphs: true,
			pressEvent: "mc-room-dialog",
			onPress: (key) => {
				if (key === "close") this.#close();
			},
			field: () => this.overlay?.element.compose?.field ?? null,
			route: { primary: () => "send" },
			redraw: () => this.#draw()
		});
		element.addEventListener("mc-input", (event) => {
			this.#value = event.detail.value;
		});
		element.addEventListener("mc-room-chat", (event) => {
			if (this.takePress() && this.#send(event.detail)) acceptSend(event);
		});
		this.#off = onRoomState((state) => {
			const changed = this.#transcript.changed(state.chat);
			this.#state = state;
			if (changed && this.sys.isActive()) this.#draw();
		});
		this.events.once("shutdown", () => {
			this.#off?.();
			this.#off = null;
			markChatRead(roomState().chat);
		});
		this.#draw();
	}
	#close() {
		markChatRead(this.#state.chat);
		this.close();
	}
	/** Says the line; false when nothing was sent (an empty line), so the compose row keeps its draft. */
	#send(event) {
		const text = event.text.trim();
		if (text === "" || chatSendBlock(this.#state.connection) !== null) return false;
		if (!say(text)) return false;
		this.#value = "";
		this.#draw();
		if (event.via === "enter") this.overlay?.element.compose?.field?.focusInput();
		return true;
	}
	#draw() {
		const glyphs = this.glyphs;
		if (!glyphs) return;
		glyphs.reset();
		if (this.#transcript.update(this.#state.chat).toEnd) this.#toEnd += 1;
		const close = glyphs.glyph("close", ["cancel"], "paper", 44);
		const model = {
			heading: t("chat.title"),
			lines: {
				lines: chatLineModels(lastChatLines(this.#state.chat, CHAT_LINES_SHOWN)),
				empty: t("chat.empty"),
				toEnd: this.#toEnd,
				label: t("chat.title")
			},
			value: this.#value,
			placeholder: t("chat.placeholder"),
			sendLabel: t("chat.send"),
			close: {
				key: "close",
				label: t("chat.close"),
				kind: "secondary"
			},
			glyphs: close ? { close } : {}
		};
		this.present((element) => {
			element.model = model;
		}, { focus: (element) => element.compose?.field });
		glyphs.settled();
	}
};
export { RoomChatOverlay };
