import { ThemeStyles, type McInputDetail, type McTextField, type McTextSubmitDetail } from "@mc/ui";
import { html, LitElement, type PropertyDeclarations, type PropertyValues } from "lit";
import { MAX_CHAT_LINE, roomChatEvent } from "../room-chat.types.js";
import { McChatComposeStyles } from "./mc-chat-compose.styles.js";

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
export class McChatCompose extends LitElement {
  static override styles = [ThemeStyles, McChatComposeStyles];

  static override properties: PropertyDeclarations = {
    value: { type: String },
    placeholder: { type: String },
    sendLabel: { type: String, attribute: "send-label" },
    disabled: { type: Boolean, reflect: true },
    fieldStop: { type: String, attribute: "field-stop" },
    sendStop: { type: String, attribute: "send-stop" },
    max: { type: Number },
  };

  declare value: string;
  declare placeholder: string;
  declare sendLabel: string;
  declare disabled: boolean;
  declare fieldStop: string;
  declare sendStop: string;
  declare max: number;

  constructor() {
    super();
    this.value = "";
    this.placeholder = "";
    this.sendLabel = "";
    this.disabled = false;
    this.fieldStop = "chat-field";
    this.sendStop = "chat-send";
    this.max = MAX_CHAT_LINE;
  }

  /** The text field, for the scene's `restoreValue`, focus and blur. */
  get field(): McTextField | null {
    return this.renderRoot.querySelector<McTextField>("mc-text-field");
  }

  /** The one send: Enter and the button both come here, and both are refused the moment `disabled` is set (before a redraw). */
  send(via: "enter" | "button"): boolean {
    if (this.disabled) return false;
    const text = this.#accepted;
    this.#sending = text.trim() !== "" ? text : null;
    this.dispatchEvent(roomChatEvent({ type: "send", via, text }));
    return true;
  }

  /** The line a send asked for and nobody has accepted yet. */
  #sending: string | null = null;

  /**
   * The consumer took the send (`acceptSend`): the row empties its field and held draft now, once, with no parent redraw
   * needed. A send nobody accepts (the activation gate, a room that ended) leaves the draft; the next send replaces the ask. A
   * draft edited since the ask is not cleared.
   */
  accepted(): void {
    const sent = this.#sending;
    this.#sending = null;
    if (sent !== null && sent === this.#accepted) this.clear();
  }

  /** The draft as the field holds it (the last accepted text). */
  get draft(): string {
    return this.#accepted;
  }

  /** Empties the field and the held draft now. */
  clear(): void {
    this.#accepted = "";
    this.field?.restoreValue("");
  }

  // The draft's one owner while the row is mounted: the last accepted text, held synchronously. An edit past `max` is stopped
  // and put back to it, and a send reads it, so Enter sends what the field shows. `value` only seeds or resets it (a scene
  // keeps its own copy, from `mc-input`, to seed a row it mounts again).
  #accepted = "";

  override willUpdate(changed: PropertyValues<this>): void {
    // An explicit reset from the parent (the draft cleared after a send, restored on return) is the new accepted text.
    if (changed.has("value")) this.#accepted = this.value;
  }

  #typed = (event: CustomEvent<McInputDetail>): void => {
    if (this.max > 0 && event.detail.value.length > this.max) {
      event.stopPropagation();
      this.field?.restoreValue(this.#accepted);
      return;
    }
    this.#accepted = event.detail.value;
  };

  // The field is a `submits` one: its IME-safe `mc-submit` is the one Enter contract (nothing mid-composition).
  #submitted = (event: CustomEvent<McTextSubmitDetail>): void => {
    event.stopPropagation();
    this.send("enter");
  };

  #pressed = (event: Event): void => {
    event.stopPropagation();
    this.send("button");
  };

  override render() {
    return html`<mc-text-field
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
}
