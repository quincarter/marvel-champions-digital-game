/** The Aftermath element tests' helpers: the campaign ones, and the samples the elements draw. */
import type {
  AftermathBarModel,
  AftermathColumnModel,
  AftermathComicModel,
  AftermathOptionModel,
  AftermathPickerCellModel,
  AftermathPickerModel,
  AftermathRecapModel,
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

export const recap: AftermathRecapModel = {
  heading: "What went in the log",
  why: "Why:",
  next: "Next:",
  groups: [
    {
      key: "units",
      rows: [
        {
          key: "units:1",
          text: "+3 units → Groot",
          count: { sign: "+", value: 3, rest: " units → Groot" },
          mark: { label: "Helps you", tone: "help" },
          next: null,
        },
        {
          key: "units:2",
          text: "+2 units → Rocket",
          count: { sign: "+", value: 2, rest: " units → Rocket" },
          mark: { label: "Helps you", tone: "help" },
          next: "Spend them at the Market.",
        },
      ],
      why: "Record units for each player.",
      citation: "MC16 p. 8",
    },
    {
      key: "collection",
      rows: [
        {
          key: "collection:1",
          text: "Vine Shield is in The Collection",
          count: null,
          mark: { label: "Against you", tone: "harm" },
          next: "Issue #3: it leaves the game.",
        },
      ],
      why: "Record each card left in The Collection.",
      citation: "MC16 p. 10",
    },
  ],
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
  hasCaption: true,
  stageLabel: "Later that night.",
  tags: [{ text: "LOGGED · 3 DELAY COUNTERS", each: false }],
  won: "Issue #1 · Won",
  dots: { total: 3, current: 1 },
  back: { label: "◂ Back" },
  next: { label: "Next ▸", glyph: null },
};
