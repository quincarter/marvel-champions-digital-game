import { defineFeature } from "../../../dom/feature-schema.js";
import { SETUP_EVENT, type SetupEventDetail } from "./setup-events.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against SetupEventDetail). */
export const SETUP_FEATURE = defineFeature<SetupEventDetail>(SETUP_EVENT, {
  back: {},
  difficulty: {
    id: ["string"],
  },
  option: {
    action: ["string"],
  },
  "sets-sheet": {},
  "tower-defense": {},
  "modular-toggle": {
    id: ["string"],
  },
  "modular-random": {},
  "modular-cards": {
    id: ["string"],
  },
  "hood-toggle": {
    id: ["string"],
  },
  "edit-scenario": {},
  "group-toggle": {
    id: ["string"],
    open: ["boolean"],
  },
  "seat-pick": {
    index: ["number"],
  },
  "seat-roll": {},
  reroll: {},
  watch: {},
  deal: {},
  "seed-input": {
    value: ["string"],
  },
  "seed-focus": {
    focused: ["boolean"],
  },
});
