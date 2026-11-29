/** The Aftermath element tests' helpers: the campaign ones, and the samples the elements draw. */
import type {
  AftermathBarModel,
  AftermathColumnModel,
  AftermathComicModel,
  AftermathOptionModel,
  AftermathPickerCellModel,
  AftermathPickerModel,
  AftermathStoryModel,
} from "./aftermath.types.js";

export * from "../campaign/test-support.js";

export const option: AftermathOptionModel = {
  seat: 1,
  cardId: "27040",
  stop: "pick:1:27040",
  picture: null,
  name: "Shield Gear",
  effect: "Cost 1 · Attach to a hero.",
  yours: null,
  taken: null,
  pickable: true,
};

export const column: AftermathColumnModel = {
  seat: 1,
  name: "Groot",
  heading: "Choosing now",
  waiting: null,
  options: [
    option,
    { ...option, cardId: "27041", stop: "pick:1:27041", name: "Taken Gear", taken: "With Rocket", pickable: false },
  ],
  decline: { stop: "decline:1", label: "Keep none", chosen: false, pressable: true },
};

export const cell: AftermathPickerCellModel = {
  cardId: "01010",
  stop: "picker-card:01010",
  picture: null,
  name: "Backflip",
  selected: false,
};

export const picker: AftermathPickerModel = {
  label: "Seats",
  seats: [
    { seat: 1, tone: "current", text: "Groot: choosing now" },
    { seat: 2, tone: "waiting", text: "Rocket: waiting" },
  ],
  search: { value: "", placeholder: "Search your collection…", clearLabel: "Clear" },
  chips: [
    { aspect: "all", label: "All", stop: "picker-aspect:all", selected: true },
    { aspect: "justice", label: "JUS", stop: "picker-aspect:justice", selected: false },
  ],
  cells: [cell, { ...cell, cardId: "01011", stop: "picker-card:01011", name: "Swinging Web Kick", selected: true }],
  none: null,
};

export const story: AftermathStoryModel = {
  picture: null,
  note: "Panel art: Crossbones",
  bubble: { speaker: "Nick Fury", text: "Good work, team." },
};

export const bar: AftermathBarModel = {
  note: "One player at a time.",
  label: "Confirm picks",
  stop: "commit",
  enabled: true,
  reason: null,
  glyph: null,
  action: "commit",
};

export const comic: AftermathComicModel = {
  kicker: "After issue #1",
  title: "Crossbones",
  counter: "PAGE 1 · PANEL 2 · BEAT 2 OF 3",
  credit: null,
  page: { picture: null, width: 1000, height: 1400, region: { x: 100, y: 200, w: 400, h: 300 } },
  caption: "Later that night.",
  lines: [{ speaker: "Nick Fury", text: "Good work." }],
  tags: [{ text: "LOGGED · 3 DELAY COUNTERS", each: false }],
  won: "Issue #1 · Won",
  dots: { total: 3, current: 1 },
  back: { label: "◂ Back" },
  next: { label: "Next ▸", glyph: null },
};
