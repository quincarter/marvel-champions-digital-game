import { ThemeStyles } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import "../../room-chat/mc-chat-compose/mc-chat-compose.js";
import "../../room-chat/mc-chat-lines/mc-chat-lines.js";
import type { McChatCompose } from "../../room-chat/mc-chat-compose/McChatCompose.js";
import type { McChatLines } from "../../room-chat/mc-chat-lines/McChatLines.js";
import { dialogButton, dialogKeys, ownedDialogKey } from "../../../dom/dialog-actions.js";
import { roomDialogEvent, type RoomChatDialogModel } from "../room-dialogs.types.js";
import { McRoomChatDialogStyles } from "./mc-room-chat-dialog.styles.js";

/**
 * # Room chat (dialog)
 * The in-game chat over the board: the newest lines in a native scroll column, the compose row (a real text field and
 * Send, `mc-chat-compose`) and Close. The field is one element for the dialog's life, so a line arriving or the keyboard
 * resizing the page keeps its caret, selection and IME composition. Close raises `mc-room-dialog`
 * `{ type: "press", key: "close" }`; Send and Enter raise `mc-room-chat`.
 *
 * With `movable` (a desktop) the box is a draggable window: Pop out and Close sit on its title bar, a move raises
 * `mc-dialog-move`, and Escape in the field closes the chat rather than only leaving the field. While `popped`, the chat
 * is in its own window: words, the line waiting to be sent (`value`) and Bring back (`bring-back`) stand in for the lines
 * and the field.
 *
 * Focus stops: `move` (movable), `popout`, `field`, `send`, `close`, `bring-back`.
 *
 * @element mc-room-chat-dialog
 * @prop model - The dialog (`RoomChatDialogModel`).
 * @fires mc-room-dialog - `RoomDialogEvent`.
 * @fires mc-room-chat - `RoomChatEvent`.
 * @fires mc-dialog-move - `DialogPlace`.
 */
export class McRoomChatDialog extends LitElement {
  static override styles = [ThemeStyles, McRoomChatDialogStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: RoomChatDialogModel | null;

  constructor() {
    super();
    this.model = null;
  }

  get compose(): McChatCompose | null {
    return this.renderRoot.querySelector<McChatCompose>("mc-chat-compose");
  }

  /** The lines' scrolling column, for the pad's stick and paging. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<McChatLines>("mc-chat-lines")?.scroller ?? null;
  }

  #press = (event: Event): void => {
    const m = this.model;
    const key = m ? ownedDialogKey(event, dialogKeys([m.close, m.popout, m.popped?.bringBack])) : null;
    if (key) this.dispatchEvent(roomDialogEvent({ type: "press", key }));
  };

  /**
   * Escape in the field would only leave it (`mc-text-field`): in a window it closes the chat, and goes no further. From
   * anywhere else (the lines' Copy menu, the move handle) the key is left to whoever has it.
   */
  #escape = {
    capture: true,
    handleEvent: (event: KeyboardEvent): void => {
      const m = this.model;
      if (!m?.movable || event.key !== "Escape" || event.isComposing) return;
      const inCompose = (node: EventTarget): boolean => node instanceof Element && node.localName === "mc-chat-compose";
      if (!event.composedPath().some(inCompose)) return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) this.dispatchEvent(roomDialogEvent({ type: "press", key: m.close.key }));
    },
  };

  /** The lines' Copy menu closes on its own Escape: in a window the key stops there, or the route would close the chat. */
  #menuEscape = (event: KeyboardEvent): void => {
    const inMenu = (node: EventTarget): boolean => node instanceof Element && node.localName === "mc-context-menu";
    if (this.model?.movable && event.key === "Escape" && event.composedPath().some(inMenu)) event.stopPropagation();
  };

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const movable = m.movable ?? null;
    const bar = (button: typeof m.popout, className: string) =>
      dialogButton(button, m.glyphs, { slot: "heading-end", className });
    return html`<mc-dialog
      .heading=${m.heading}
      .width=${movable ? 360 : 520}
      ?tall=${!movable}
      ?movable=${movable !== null}
      .moveLabel=${movable?.moveLabel ?? ""}
      .place=${movable?.place ?? null}
      @mc-activate=${this.#press}
      @keydown=${this.#escape}
    >
      ${movable && !m.popped ? bar(m.popout, "popout") : nothing} ${movable ? bar(m.close, "window-close") : nothing}
      ${m.notice ? html`<p slot="intro" class="notice">${m.notice}</p>` : nothing}
      ${m.blocked && !m.popped ? html`<p slot="intro" class="notice" role="status">${m.blocked}</p>` : nothing}
      ${
        m.popped
          ? html`<div class="popped">
              <p>${m.popped.text}</p>
              ${m.value ? html`<p class="waiting">${m.value}</p>` : nothing}
              ${dialogButton(m.popped.bringBack, m.glyphs, { className: "bring-back" })}
            </div>`
          : html`<mc-chat-lines
                class="lines"
                .model=${m.lines}
                list-key="chat-list"
                @keydown=${this.#menuEscape}
              ></mc-chat-lines>
              <mc-chat-compose
                slot="footer"
                .value=${m.value}
                .placeholder=${m.placeholder}
                .sendLabel=${m.sendLabel}
                field-stop="field"
                send-stop="send"
              ></mc-chat-compose>`
      }
      ${movable ? nothing : dialogButton(m.close, m.glyphs, { slot: "footer", className: "close" })}
    </mc-dialog>`;
  }
}
