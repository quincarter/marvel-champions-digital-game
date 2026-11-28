import { defineFeature } from "../../dom/feature-schema.js";
import { ROOM_DIALOG_EVENT, type RoomDialogEvent } from "./room-dialogs.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against RoomDialogEvent). */
export const ROOM_DIALOG_FEATURE = defineFeature<RoomDialogEvent>(ROOM_DIALOG_EVENT, {
  press: {
    key: ["string"],
  },
});
