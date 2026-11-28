import { defineFeature } from "../../../dom/feature-schema.js";
import { MOD_STORE_EVENT, type ModStoreEventDetail } from "./mod-store-events.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against ModStoreEventDetail). */
export const MOD_STORE_FEATURE = defineFeature<ModStoreEventDetail>(MOD_STORE_EVENT, {
  back: {},
  about: {},
  tab: {
    tab: ["string"],
  },
  "toggle-finders": {},
  sort: {},
  chip: {
    id: ["string"],
  },
  clear: {},
  "update-all": {
    action: ["string"],
  },
  retry: {},
  "open-pack": {
    id: ["string"],
  },
  creator: {
    name: ["string"],
  },
  "pack-action": {
    action: ["string"],
  },
  card: {
    key: ["string"],
  },
  notice: {
    answer: ["string"],
  },
});
