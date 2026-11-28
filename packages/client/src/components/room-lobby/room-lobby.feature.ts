import { defineFeature } from "../../dom/feature-schema.js";
import { LOBBY_EVENT, type LobbyEvent } from "./room-lobby.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against LobbyEvent). */
export const LOBBY_FEATURE = defineFeature<LobbyEvent>(LOBBY_EVENT, {
  blocked: {
    reason: ["string"],
  },
  leave: {},
  "copy-link": {},
  tab: {
    tab: ["string"],
  },
  setup: {},
  "seat-count": {
    to: ["number"],
  },
  "dismiss-result": {},
  seat: {
    seat: ["string"],
    action: ["string"],
    participant: ["string", "undefined"],
  },
  "seat-play": {
    seat: ["string"],
    kind: ["string"],
  },
  "seat-give": {
    seat: ["string"],
    participant: ["string", "undefined"],
  },
  "seat-answer": {
    seat: ["string"],
    participant: ["string"],
    answer: ["string"],
  },
  "seat-deck": {
    seat: ["string"],
    kind: ["string"],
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
    what: ["string"],
  },
  footer: {
    action: ["string"],
  },
});
