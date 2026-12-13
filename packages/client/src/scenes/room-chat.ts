/**
 * In-game room chat (issue #881): a compact dialog over the board of a room game, opened from the whose-turn row's Chat
 * control, Pause, or the host's "Message them" prompt (which opens it with "Are you still there?" ready to send). It
 * shows the newest lines that fit, a text field and Send, through `say()` and the room's chat lines. Never drawn over
 * the table: the board has the keyboard and the pad back when it closes.
 *
 * The box is one custom element, `mc-room-chat-dialog` (`components/room-dialogs/`), mounted as an overlay region. Its text
 * field is one element for the dialog's life, so a line arriving or a resize keeps the caret and selection.
 */
import "../components/room-dialogs/mc-room-chat-dialog/mc-room-chat-dialog.js";
import { chatSendBlock } from "../view/room-chat-send.js";
import { acceptSend, type RoomChatEvent } from "../components/room-chat/room-chat.types.js";
import type { RoomChatDialogModel } from "../components/room-dialogs/room-dialogs.types.js";
import { t } from "../i18n/translate.js";
import { onRoomState, roomState, say, type RoomState } from "../platform/room.js";
import { ChatTranscript, chatLineModels } from "../view/room-chat-lines.js";
import { lastChatLines, markChatRead } from "../view/room-chat-unread.js";
import { SCENES } from "./keys.js";
import { OverlayScene } from "./overlay/overlay-scene.js";

export interface RoomChatData {
  /** Text put in the field to send, when the dialog opens (the "Are you still there?" nudge). */
  readonly draft?: string;
}

/** How many of the newest lines the list keeps. */
const CHAT_LINES_SHOWN = 60;

export class RoomChatOverlay extends OverlayScene<"mc-room-chat-dialog"> {
  #value = "";
  #state: RoomState = roomState();
  #off: (() => void) | null = null;
  #transcript = new ChatTranscript();
  #toEnd = 0;

  constructor() {
    super(SCENES.roomChat);
  }

  init(data: RoomChatData = {}): void {
    this.#value = data.draft ?? "";
    this.#transcript = new ChatTranscript();
    this.#toEnd = 0;
  }

  create(): void {
    const { element } = this.openOverlay({
      tag: "mc-room-chat-dialog",
      glyphs: true,
      pressEvent: "mc-room-dialog",
      onPress: (key) => {
        if (key === "close") this.#close();
      },
      field: () => this.overlay?.element.compose?.field ?? null,
      route: { primary: () => "send" },
      redraw: () => this.#draw(),
    })!;
    element.addEventListener("mc-input", (event) => {
      // `mc-chat-compose` has already refused a line past the limit; what reaches here is accepted.
      this.#value = event.detail.value;
    });
    element.addEventListener("mc-room-chat", (event) => {
      // A submission is an answer like a button: once a frame, never while the pop-up is closing or covered.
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

  #close(): void {
    markChatRead(this.#state.chat);
    this.close();
  }

  /** Says the line; false when nothing was sent (an empty line), so the compose row keeps its draft. */
  #send(event: RoomChatEvent): boolean {
    const text = event.text.trim();
    // The same guard as the lobby's chat: not while the link is down (the socket would drop it), the draft stays.
    if (text === "" || chatSendBlock(this.#state.connection) !== null) return false;
    if (!say(text)) return false;
    // Cleared before the redraw: a second press must not send it again.
    this.#value = "";
    this.#draw();
    // Enter keeps the caret for the next line; Send leaves it as it was.
    if (event.via === "enter") this.overlay?.element.compose?.field?.focusInput();
    return true;
  }

  #draw(): void {
    const glyphs = this.glyphs;
    if (!glyphs) return;
    glyphs.reset();
    if (this.#transcript.update(this.#state.chat).toEnd) this.#toEnd += 1;
    const close = glyphs.glyph("close", ["cancel"], "paper", 44);
    const model: RoomChatDialogModel = {
      heading: t("chat.title"),
      notice: this.#state.adminReadsChat ? t("room.chat.adminReads") : null,
      lines: {
        lines: chatLineModels(lastChatLines(this.#state.chat, CHAT_LINES_SHOWN)),
        empty: t("chat.empty"),
        toEnd: this.#toEnd,
        label: t("chat.title"),
        copy: t("chat.copy"),
        cancel: t("chat.cancel"),
        copied: t("chat.copied"),
        copyFailed: t("chat.copyFailed"),
      },
      value: this.#value,
      placeholder: t("chat.placeholder"),
      sendLabel: t("chat.send"),
      close: { key: "close", label: t("chat.close"), kind: "secondary" },
      glyphs: close ? { close } : {},
    };
    this.present(
      (element) => {
        element.model = model;
      },
      { focus: (element) => element.compose?.field },
    );
    glyphs.settled();
  }
}
