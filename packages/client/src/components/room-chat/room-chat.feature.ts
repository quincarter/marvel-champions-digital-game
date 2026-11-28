import { defineFeature, oneOfAt } from "../../dom/feature-schema.js";
import { ROOM_CHAT_EVENT, type RoomChatEvent } from "./room-chat.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against RoomChatEvent). */
export const ROOM_CHAT_FEATURE = defineFeature<RoomChatEvent>(ROOM_CHAT_EVENT, {
  send: {
    via: oneOfAt<RoomChatEvent, "send", "via">()(["button", "enter"]),
  },
});
