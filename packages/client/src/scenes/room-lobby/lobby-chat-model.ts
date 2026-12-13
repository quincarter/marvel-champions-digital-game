/** The chat panel's and the Chat pill's models, and what has been read of the chat. */
import { chatLineModels } from "../../view/room-chat-lines.js";
import type {
  LobbyChatModel,
  LobbyChatPillModel,
  LobbyLayoutMode,
} from "../../components/room-lobby/room-lobby.types.js";
import { LOBBY_STOP } from "../../components/room-lobby/room-lobby.stops.js";
import { t } from "../../i18n/translate.js";
import { chatPopoutAvailable } from "../../platform/chat-popout.js";
import { ChatSeen, unreadChatCount } from "../../view/room-notices.js";
import { chatOn } from "../../view/room-lobby-model.js";
import { button, type ModelCtx } from "./lobby-buttons.js";

/** What the player has read of the chat, kept across the lobby's visits (the badge on the Chat tab counts the rest). */
export const chatSeen = new ChatSeen();

/** Desktop only: a phone or a tablet has no window to put the chat in. */
const canPopOut = chatPopoutAvailable();

/** How many lines of chat the player has not seen (zero while the chat is on screen or in its own window). */
export function unreadOf(ctx: ModelCtx, shown: boolean): number {
  const room = ctx.st.room;
  if (shown) {
    chatSeen.markSeen(room.roomId, room.chatLive);
    return 0;
  }
  return unreadChatCount(room, chatSeen.seenFor(room.roomId));
}

export function chatModel(ctx: ModelCtx, mode: LobbyLayoutMode, titled: boolean): LobbyChatModel {
  const { st } = ctx;
  const room = st.room;
  const floating = mode === "float";
  const enabled = chatOn(room);
  const popped = st.popped && enabled;
  return {
    title: titled ? t("room.tab.chat") : null,
    floating,
    enabled,
    off: t("room.chat.off"),
    popped,
    poppedText: t("room.chat.popped"),
    bringBack: button(LOBBY_STOP.chatBringBack, t("room.chat.bringBack"), "primary", {
      type: "chat",
      what: "bring-back",
    }),
    popBlocked: st.popBlocked && titled && !popped ? t("room.chat.popoutBlocked") : null,
    notice: room.adminReadsChat ? t("room.chat.adminReads") : null,
    // Only the floating panel and the ultrawide column pop out; the tablet-landscape and stacked layouts do not.
    popout:
      canPopOut && enabled && (floating || mode === "triple")
        ? button(LOBBY_STOP.chatPopout, t("room.chat.popout"), "secondary", { type: "chat", what: "popout" })
        : null,
    close: floating
      ? button(LOBBY_STOP.chatClose, t("room.chat.close"), "secondary", { type: "chat", what: "close" })
      : null,
    lines: {
      lines: chatLineModels(room.chat),
      empty: t("room.chat.empty"),
      toEnd: st.chatToEnd,
      label: t("room.tab.chat"),
      copy: t("chat.copy"),
      cancel: t("chat.cancel"),
      copied: t("chat.copied"),
      copyFailed: t("chat.copyFailed"),
    },
    compose: {
      value: st.draft,
      placeholder: t("room.chat.placeholder"),
      sendLabel: t("room.chat.send"),
      disabled: room.connection === "ended",
    },
  };
}

/** The closed floating chat's pill (or, while the chat is in its own window, a small card in its place). */
export function pillModel(ctx: ModelCtx, unread: number): LobbyChatPillModel {
  return {
    open: button(LOBBY_STOP.chatPill, t("room.tab.chat"), "primary", { type: "chat", what: "open" }),
    unread,
    popped: ctx.st.popped,
    poppedText: t("room.chat.popped"),
    bringBack: button(LOBBY_STOP.chatBringBack, t("room.chat.bringBack"), "primary", {
      type: "chat",
      what: "bring-back",
    }),
  };
}
