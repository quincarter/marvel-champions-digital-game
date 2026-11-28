import { defineFeature, oneOfAt } from "../../dom/feature-schema.js";
import { LOBBY_EVENT, type LobbyEvent } from "./room-lobby.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against LobbyEvent). */
export const LOBBY_FEATURE = defineFeature<LobbyEvent>(LOBBY_EVENT, {
  blocked: {
    reason: ["string"],
  },
  leave: {},
  "copy-link": {},
  tab: {
    tab: oneOfAt<LobbyEvent, "tab", "tab">()(["seats", "settings", "chat"]),
  },
  setup: {},
  "seat-count": {
    to: ["number"],
  },
  "dismiss-result": {},
  seat: {
    seat: ["string"],
    action: oneOfAt<LobbyEvent, "seat", "action">()(["remove", "leave", "ask", "take", "withdraw"]),
    participant: ["string", "undefined"],
  },
  "seat-play": {
    seat: ["string"],
    kind: oneOfAt<LobbyEvent, "seat-play", "kind">()(["takeOver", "giveBack"]),
  },
  "seat-give": {
    seat: ["string"],
    participant: ["string", "undefined"],
  },
  "seat-answer": {
    seat: ["string"],
    participant: ["string"],
    answer: oneOfAt<LobbyEvent, "seat-answer", "answer">()(["approve", "deny"]),
  },
  "seat-deck": {
    seat: ["string"],
    kind: oneOfAt<LobbyEvent, "seat-deck", "kind">()(["choose", "preset"]),
  },
  "mod-store": {
    mod: ["string"],
    seat: ["string", "undefined"],
  },
  setting: {
    key: ["string"],
  },
  epic: {
    key: ["string"],
  },
  competitive: {
    key: ["string"],
  },
  chat: {
    what: oneOfAt<LobbyEvent, "chat", "what">()(["close", "open", "popout", "bring-back"]),
  },
  footer: {
    action: oneOfAt<LobbyEvent, "footer", "action">()(["start", "stay", "close-room", "back-title"]),
  },
});
