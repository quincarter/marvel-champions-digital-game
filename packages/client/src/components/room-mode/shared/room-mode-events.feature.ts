import { defineFeature, oneOfAt } from "../../../dom/feature-schema.js";
import { ROOM_MODE_EVENT, type RoomModeEventDetail } from "./room-mode-events.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against RoomModeEventDetail). */
export const ROOM_MODE_FEATURE = defineFeature<RoomModeEventDetail>(ROOM_MODE_EVENT, {
  pick: {
    mode: oneOfAt<RoomModeEventDetail, "pick", "mode">()(["epic", "competitive", "standard"]),
  },
  over: {
    mode: ["string", "null"],
  },
  play: {},
  cancel: {},
});
