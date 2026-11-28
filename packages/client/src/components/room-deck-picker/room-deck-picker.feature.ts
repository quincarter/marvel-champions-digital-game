import { defineFeature, oneOfAt } from "../../dom/feature-schema.js";
import { ROOM_PICKER_EVENT, type RoomPickerEvent } from "./room-deck-picker.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against RoomPickerEvent). */
export const ROOM_PICKER_FEATURE = defineFeature<RoomPickerEvent>(ROOM_PICKER_EVENT, {
  back: {},
  view: {
    mode: oneOfAt<RoomPickerEvent, "view", "mode">()(["grid", "list"]),
  },
  build: {},
  "import-toggle": {},
  "import-go": {},
  open: {
    id: ["string"],
  },
  pick: {
    id: ["string"],
    disabled: ["boolean"],
  },
  panel: {
    action: oneOfAt<RoomPickerEvent, "panel", "action">()(["close", "edit", "use"]),
  },
});
