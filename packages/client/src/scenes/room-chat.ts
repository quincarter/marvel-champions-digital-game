/**
 * In-game room chat (issue #881): a compact dialog over the board of a room game, opened from the whose-turn row's Chat
 * control, Pause, or the host's "Message them" prompt (which opens it with "Are you still there?" ready to send). It
 * shows the newest lines that fit, a text field and Send, through `say()` and the room's chat lines. Never drawn over
 * the table: the board has the keyboard and the pad back when it closes.
 *
 * Over a table of loose cards on a desktop (`view/room-chat-window.ts`) the box is a window the player drags or steps
 * with the arrows (its place kept for the session), with Pop out where a window can take the chat: the lobby's own
 * pop-out. While it is out, the dialog shows Bring back instead. There the unsent line is also kept for the session
 * (`view/room-chat-draft.ts`) and goes into the pop-out window and back.
 *
 * The box is one custom element, `mc-room-chat-dialog` (`components/room-dialogs/`), mounted as an overlay region. Its text
 * field is one element for the dialog's life, so a line arriving or a resize keeps the caret and selection.
 */
import "../components/room-dialogs/mc-room-chat-dialog/mc-room-chat-dialog.js";
import { boardLayout } from "../table-layouts/board-layout.js";
import { keepChatDraft, keptChatDraft, onChatDraft } from "../view/room-chat-draft.js";
import { chatInWindow, chatOpeningPlace } from "../view/room-chat-window.js";
import type { DialogPlace } from "@mc/ui";
import type { BoardLayout } from "../view/layout.js";
import { chatPopoutAvailable } from "../platform/chat-popout.js";
import { popOutRoomChat } from "./chat-popout-open.js";
import { chatSendBlock } from "../view/room-chat-send.js";
import { acceptSend, type RoomChatEvent } from "../components/room-chat/room-chat.types.js";
import type { RoomChatDialogModel } from "../components/room-dialogs/room-dialogs.types.js";
import { t } from "../i18n/translate.js";
import { onChatPopout, onRoomState, recallChatPopout, roomState, say, type RoomState } from "../platform/room.js";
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
/** How long the blocked pop-up line stays, as in the lobby. */
const BLOCKED_MS = 6000;

/** Where the player last put the window, for the session. */
let chatPlace: DialogPlace | null = null;

export class RoomChatOverlay extends OverlayScene<"mc-room-chat-dialog"> {
  #value = "";
  #state: RoomState = roomState();
  #off: (() => void) | null = null;
  #transcript = new ChatTranscript();
  #toEnd = 0;
  #popped = false;
  /** This visit pressed Pop out and waits for the window: once it is up, the dialog leaves the table to the player. */
  #popping = false;
  #blocked = false;
  #blockedTimer: Phaser.Time.TimerEvent | null = null;
  /** A ready-made line came with this visit, so the kept draft does not take its place. */
  #ready = false;
  /** Bring back was pressed: the caret goes to the field once it is there again. */
  #refocus = false;

  constructor() {
    super(SCENES.roomChat);
  }

  init(data: RoomChatData = {}): void {
    this.#value = data.draft ?? "";
    this.#ready = this.#value !== "";
    this.#refocus = false;
    this.#blockedTimer = null;
    this.#transcript = new ChatTranscript();
    this.#toEnd = 0;
    this.#popping = false;
    this.#blocked = false;
  }

  create(): void {
    const { element } = this.openOverlay({
      tag: "mc-room-chat-dialog",
      glyphs: true,
      pressEvent: "mc-room-dialog",
      onPress: (key) => {
        if (key === "close") this.#close();
        else if (key === "popout") this.#popOut();
        else if (key === "bring-back") {
          this.#refocus = true;
          recallChatPopout();
        }
      },
      field: () => this.overlay?.element.compose?.field ?? null,
      route: { primary: () => "send" },
      redraw: () => this.#draw(),
    })!;
    element.addEventListener("mc-input", (event) => {
      // `mc-chat-compose` has already refused a line past the limit; what reaches here is accepted.
      this.#value = event.detail.value;
      // A ready-made line, edited or not, leaves the player's own kept line alone.
      if (this.#inWindow() && !this.#ready) keepChatDraft(this.#state.roomId, this.#value);
    });
    element.addEventListener("mc-room-chat", (event) => {
      // A submission is an answer like a button: once a frame, never while the pop-up is closing or covered.
      if (this.takePress() && this.#send(event.detail)) acceptSend(event);
    });
    element.addEventListener("mc-dialog-move", (event) => {
      chatPlace = (event as CustomEvent<DialogPlace>).detail;
      this.#draw();
    });
    this.#popped = false;
    const offPopout = onChatPopout((open) => {
      if (open === this.#popped) return;
      this.#popped = open;
      if (open && this.#popping) return this.#close();
      // Back from the window: what was typed there is the draft now.
      if (!open && !this.#ready && this.#inWindow()) this.#value = keptChatDraft(this.#state.roomId);
      if (this.sys.isActive()) this.#draw();
    });
    // Typed in the window while this is up: the line shown beside Bring back follows it.
    const offDraft = onChatDraft(() => {
      if (!this.#popped || this.#ready || !this.#inWindow()) return;
      this.#value = keptChatDraft(this.#state.roomId);
      if (this.sys.isActive()) this.#draw();
    });
    this.#off = onRoomState((state) => {
      const changed = this.#transcript.changed(state.chat);
      this.#state = state;
      if (changed && this.sys.isActive()) this.#draw();
    });
    this.events.once("shutdown", () => {
      this.#off?.();
      this.#off = null;
      offPopout();
      offDraft();
      markChatRead(roomState().chat);
    });
    if (!this.#ready && this.#inWindow()) this.#value = keptChatDraft(this.#state.roomId);
    this.#draw();
  }

  #table(): BoardLayout {
    const { width, height } = this.scale.gameSize;
    return boardLayout({ x: 0, y: 0, width, height }, { playerCount: 1 });
  }

  #inWindow(): boolean {
    return chatInWindow(this.#table());
  }

  #close(): void {
    markChatRead(this.#state.chat);
    this.close();
  }

  /** The lobby's pop-out; a blocked one says so for a few seconds and the chat stays. */
  #popOut(): void {
    const roomId = this.#state.roomId;
    if (!roomId) return;
    this.#blocked = false;
    this.#popping = true;
    this.#blockedTimer?.remove();
    const visit = this.#off;
    // A ready-made line stays here: in the window, sending it would clear the player's own kept line.
    const draft = this.#ready ? keptChatDraft(roomId) : this.#value;
    void popOutRoomChat(roomId, draft).then((opened) => {
      if (opened || visit !== this.#off) return;
      this.#popping = false;
      this.#blocked = true;
      this.#draw();
      this.#blockedTimer?.remove();
      this.#blockedTimer = this.time.delayedCall(BLOCKED_MS, () => {
        this.#blocked = false;
        this.#draw();
      });
    });
  }

  /** Says the line; false when nothing was sent (an empty line), so the compose row keeps its draft. */
  #send(event: RoomChatEvent): boolean {
    const text = event.text.trim();
    // The same guard as the lobby's chat: not while the link is down (the socket would drop it), the draft stays.
    if (text === "" || chatSendBlock(this.#state.connection) !== null) return false;
    if (!say(text)) return false;
    // Cleared before the redraw: a second press must not send it again.
    this.#value = "";
    if (!this.#ready) keepChatDraft(this.#state.roomId, "");
    this.#ready = false;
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
    const inWindow = this.#inWindow();
    const model: RoomChatDialogModel = {
      movable: inWindow
        ? { place: chatPlace ?? chatOpeningPlace(this.#table()), moveLabel: t("room.chat.move") }
        : null,
      popout:
        inWindow && !this.#popped && chatPopoutAvailable()
          ? { key: "popout", label: t("room.chat.popout"), kind: "secondary" }
          : null,
      blocked: inWindow && this.#blocked ? t("room.chat.popoutBlocked") : null,
      popped:
        inWindow && this.#popped
          ? {
              text: t("room.chat.popped"),
              bringBack: { key: "bring-back", label: t("room.chat.bringBack"), kind: "primary" },
            }
          : null,
      heading: inWindow ? t("room.tab.chat") : t("chat.title"),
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
      {
        focus: (element) => element.compose?.field,
        then: () => {
          if (!this.#refocus || this.#popped) return;
          this.#refocus = false;
          this.overlay?.element.compose?.field?.focusInput();
        },
      },
    );
    glyphs.settled();
  }
}
