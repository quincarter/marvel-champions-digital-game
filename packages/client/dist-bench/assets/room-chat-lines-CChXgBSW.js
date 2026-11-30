import { C as c, G as i$1, J as b, V as ThemeStyles, X as i, k as o } from "./dom-ring-DIjOu6gq.js";
// src/components/room-chat/room-chat.types.ts
/**
* The room chat's contract, shared by the lobby's Chat panel and the in-game chat dialog: the one `mc-room-chat` event
* the compose row raises (composed, bubbling; it is in `GUARDED_EVENTS`). The text itself travels in the text field's own
* `mc-input`, which the scene keeps as the draft.
*/
var ROOM_CHAT_EVENT = "mc-room-chat";
/** Tells the compose row that raised `event` its send was taken: it empties its draft, once. Call it only when the line was said. */
function acceptSend(event) {
	event.composedPath()[0]?.accepted?.();
}
var roomChatEvent = (detail) => new CustomEvent(ROOM_CHAT_EVENT, {
	detail,
	bubbles: true,
	composed: true
});
// src/components/room-chat/mc-chat-compose/mc-chat-compose.styles.ts
var McChatComposeStyles = i`
  :host {
    display: flex;
    gap: 8px;
    align-items: stretch;
  }
  .field {
    flex: 1;
    min-width: 0;
    height: var(--mc-primary-height, 52px);
  }
  .send {
    flex: none;
    width: 96px;
    height: var(--mc-primary-height, 52px);
  }
  @media (max-width: 600px) {
    .send {
      width: 84px;
    }
  }
`;
// src/components/room-chat/mc-chat-compose/McChatCompose.ts
/**
* # Chat compose
* The text field and Send: the field is a real input (`mc-text-field`, one line, IME-safe), so a phone's keyboard, caret and
* selection are the browser's and survive a redraw. The text travels in the field's own `mc-input` (the scene keeps the draft
* and hands it back as `value`); Send and Enter raise `mc-room-chat` `{ type: "send" }`. Stops: `chat-field`, `chat-send`
* (the keys are properties, as the in-game dialog names them differently).
*
* @element mc-chat-compose
* @attr value - The draft.
* @attr placeholder - The field's words.
* @attr send-label - Send's word.
* @attr max - The longest line (280; 0: no limit). A longer edit is refused here, never reported: the field is put back to the
*   draft (`value`) the scene last handed in.
* @attr disabled - Send is off (the room has ended): Enter does nothing either.
* @attr field-stop - The field's `data-stop` ("chat-field").
* @attr send-stop - Send's `data-stop` ("chat-send").
* @fires mc-room-chat - `RoomChatEvent`.
*/
var McChatCompose = class extends i$1 {
	static styles = [ThemeStyles, McChatComposeStyles];
	static properties = {
		value: { type: String },
		placeholder: { type: String },
		sendLabel: {
			type: String,
			attribute: "send-label"
		},
		disabled: {
			type: Boolean,
			reflect: true
		},
		fieldStop: {
			type: String,
			attribute: "field-stop"
		},
		sendStop: {
			type: String,
			attribute: "send-stop"
		},
		max: { type: Number }
	};
	constructor() {
		super();
		this.value = "";
		this.placeholder = "";
		this.sendLabel = "";
		this.disabled = false;
		this.fieldStop = "chat-field";
		this.sendStop = "chat-send";
		this.max = 280;
	}
	/** The text field, for the scene's `restoreValue`, focus and blur. */
	get field() {
		return this.renderRoot.querySelector("mc-text-field");
	}
	/** The one send: Enter and the button both come here, and both are refused the moment `disabled` is set (before a redraw). */
	send(via) {
		if (this.disabled) return false;
		const text = this.#accepted;
		this.#sending = text.trim() !== "" ? text : null;
		this.dispatchEvent(roomChatEvent({
			type: "send",
			via,
			text
		}));
		return true;
	}
	/** The line a send asked for and nobody has accepted yet. */
	#sending = null;
	/**
	* The consumer took the send (`acceptSend`): the row empties its field and held draft now, once, with no parent redraw
	* needed. A send nobody accepts (the activation gate, a room that ended) leaves the draft; the next send replaces the ask. A
	* draft edited since the ask is not cleared.
	*/
	accepted() {
		const sent = this.#sending;
		this.#sending = null;
		if (sent !== null && sent === this.#accepted) this.clear();
	}
	/** The draft as the field holds it (the last accepted text). */
	get draft() {
		return this.#accepted;
	}
	/** Empties the field and the held draft now. */
	clear() {
		this.#accepted = "";
		this.field?.restoreValue("");
	}
	#accepted = "";
	willUpdate(changed) {
		if (changed.has("value")) this.#accepted = this.value;
	}
	#typed = (event) => {
		if (this.max > 0 && event.detail.value.length > this.max) {
			event.stopPropagation();
			this.field?.restoreValue(this.#accepted);
			return;
		}
		this.#accepted = event.detail.value;
	};
	#submitted = (event) => {
		event.stopPropagation();
		this.send("enter");
	};
	#pressed = (event) => {
		event.stopPropagation();
		this.send("button");
	};
	render() {
		return b`<mc-text-field
        class="field"
        data-stop=${this.fieldStop}
        data-key=${this.fieldStop}
        submits
        .value=${this.value}
        .placeholder=${this.placeholder}
        @mc-input=${this.#typed}
        @mc-submit=${this.#submitted}
      ></mc-text-field>
      <mc-button
        class="send"
        kind="primary"
        data-stop=${this.sendStop}
        data-key=${this.sendStop}
        .label=${this.sendLabel}
        ?disabled=${this.disabled}
        @mc-press=${this.#pressed}
      ></mc-button>`;
	}
};
// src/components/room-chat/mc-chat-compose/mc-chat-compose.ts
if (!customElements.get("mc-chat-compose")) customElements.define("mc-chat-compose", McChatCompose);
// src/components/room-chat/mc-chat-lines/mc-chat-lines.styles.ts
var McChatLinesStyles = i`
  :host {
    display: block;
    min-height: 0;
  }
  .list {
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding-right: 4px;
  }
  .line {
    padding: 4px 8px;
    border: 1px solid color-mix(in srgb, var(--mc-line-ink) 35%, transparent);
    font-size: 13px;
    line-height: 1.3;
    overflow-wrap: anywhere;
  }
  .line[data-mine] {
    border: 2px solid var(--mc-line-ink);
    font-weight: 700;
  }
  .empty {
    padding: 4px 2px;
    font-size: 13px;
    opacity: 0.75;
  }
`;
// src/components/room-chat/mc-chat-lines/McChatLines.ts
/**
* # Chat lines
* The room's chat lines in one natively scrolling column, mine in a heavier frame. A change of `model.toEnd` scrolls it to
* the newest line. The column is a labelled `role="log"` (polite, additions only: a line that arrives is announced, the
* history already there when the column is drawn is not), shared by the lobby and the dialog. The column is the `data-key` it is given (`list:chat`), which the pad's stick scrolls.
*
* @element mc-chat-lines
* @prop model - The lines (`ChatLinesModel`).
* @attr list-key - The scroller's `data-key` ("list:chat").
*/
var McChatLines = class extends i$1 {
	static styles = [ThemeStyles, McChatLinesStyles];
	static properties = {
		model: { attribute: false },
		listKey: {
			type: String,
			attribute: "list-key"
		}
	};
	constructor() {
		super();
		this.model = {
			lines: [],
			empty: "",
			toEnd: 0
		};
		this.listKey = "list:chat";
	}
	/** The scrolling column. */
	get scroller() {
		return this.renderRoot.querySelector(".list");
	}
	updated(changed) {
		const list = this.scroller;
		if (!list || !changed.has("model")) return;
		const before = changed.get("model")?.toEnd;
		if (before === void 0 || before !== this.model.toEnd) list.scrollTop = list.scrollHeight;
	}
	render() {
		const { lines, empty } = this.model;
		return b`<div
      class="list scroller"
      role="log"
      aria-live="polite"
      aria-relevant="additions"
      aria-label=${o(this.model.label)}
      tabindex="-1"
      data-key=${this.listKey}
    >
      ${lines.length === 0 ? b`<span class="empty">${empty}</span>` : c(lines, (line) => line.id, (line) => b`<div class="line" ?data-mine=${line.mine}><span>${line.who}: ${line.text}</span></div>`)}
    </div>`;
	}
};
// src/components/room-chat/mc-chat-lines/mc-chat-lines.ts
if (!customElements.get("mc-chat-lines")) customElements.define("mc-chat-lines", McChatLines);
// src/view/room-chat-send.ts
/** Why a line cannot be sent on `connection`, or null when it can. */
function chatSendBlock(connection) {
	if (connection === "connected") return null;
	return connection === "ended" ? "ended" : "offline";
}
// src/view/room-chat-lines.ts
function chatLineModels(lines) {
	return lines.map((line) => ({
		id: String(line.seq),
		who: line.name ?? "?",
		text: line.text,
		mine: line.mine === true
	}));
}
/**
* The one transcript update policy the lobby's Chat panel and the in-game chat dialog share, driven by each line's `seq`
* (never the count, which stops moving once the room keeps its newest 200): the transcript has changed when its lines' seqs
* or any displayed field differ from what was last drawn (a new or evicted line, a corrected name, a change anywhere in the
* history), and, separately, it scrolls to the end when the newest seq is a different one.
*/
var ChatTranscript = class ChatTranscript {
	#drawn = null;
	#last = null;
	/** What the transcript shows, line by line: each line's seq and every displayed field (sender, text, time, mine). */
	static #fingerprint(chat) {
		return JSON.stringify(chat.map((line) => [
			line.seq,
			line.name ?? null,
			line.text,
			line.at,
			line.mine
		]));
	}
	/** Takes `chat` as already drawn, without asking for a scroll (a screen that opens on the history as it stands). */
	prime(chat) {
		this.#drawn = ChatTranscript.#fingerprint(chat);
		this.#last = chat.at(-1)?.seq ?? -1;
	}
	/** Whether `chat` differs from what was last drawn, in ids or in any displayed field (nothing drawn yet: yes). Does not record it. */
	changed(chat) {
		return this.#drawn === null || ChatTranscript.#fingerprint(chat) !== this.#drawn;
	}
	/** Records `chat` as drawn: whether it changed, and (separately, by the newest seq alone) whether to go to the newest line. */
	update(chat) {
		const changed = this.changed(chat);
		const toEnd = this.#last === null || (chat.at(-1)?.seq ?? -1) !== this.#last;
		this.prime(chat);
		return {
			changed,
			toEnd
		};
	}
};
export { acceptSend as i, chatLineModels as n, chatSendBlock as r, ChatTranscript as t };
