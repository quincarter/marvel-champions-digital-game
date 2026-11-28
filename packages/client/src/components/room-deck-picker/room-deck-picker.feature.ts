import { defineFeature } from "../../dom/feature-schema.js";
import { ROOM_PICKER_EVENT, type RoomPickerEvent } from "./room-deck-picker.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against RoomPickerEvent). */
export const ROOM_PICKER_FEATURE = defineFeature<RoomPickerEvent>(ROOM_PICKER_EVENT, {
  back: {},
  view: {
    mode: ["string"],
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
    action: ["string"],
  },
});
