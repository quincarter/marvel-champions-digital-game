/** The Dossier element tests' helpers: the campaign ones, and the samples the elements draw. */
import type {
  DossierHeroModel,
  DossierHiddenModel,
  DossierIssueRowModel,
  DossierLogModel,
  DossierPoolModel,
  DossierSeatCardModel,
  DossierSeatSwitchModel,
  DossierStillModel,
  DossierTableModel,
  DossierTrackModel,
  DossierWalletsModel,
  DossierWorldModel,
} from "./dossier.types.js";

export * from "../campaign/test-support.js";

export const seatCard: DossierSeatCardModel = {
  cardId: "01001a",
  picture: null,
  name: "Spider-Man",
  plate: "SEAT #1 · LOCKED",
  rows: [
    { label: "Aspect", value: "Justice", empty: false },
    { label: "Allies", value: "", empty: true },
  ],
};

export const wallets: DossierWalletsModel = {
  heading: "Wallets",
  wallets: [{ title: "GROOT · SEAT #1", balance: "6U", cards: ["I am Groot"] }],
};

export const pool: DossierPoolModel = {
  heading: "The campaign pool",
  caption: "Everything you carried out of an issue.",
  counts: [
    { text: "1 ON YOUR SIDE", tone: "heal" },
    { text: "1 AGAINST YOU", tone: "red" },
  ],
  rows: [
    {
      fieldId: "a",
      cardId: "",
      picture: null,
      name: "Cosmo",
      destination: "Into play.",
      source: "#1 · Cosmo joins.",
      helps: true,
      badge: "ON YOUR SIDE",
    },
    {
      fieldId: "b",
      cardId: "",
      picture: null,
      name: "System Shock",
      destination: "Into the encounter deck.",
      source: "#3 · System Shock joins.",
      helps: false,
      badge: "AGAINST YOU",
    },
  ],
  slots: [],
  legend: "Green stripe helps you, red stripe hurts you.",
};

export const hidden: DossierHiddenModel = {
  stamp: "A.I.M.",
  state: "SEALED · 3 CARDS",
  caption: "Not stored anywhere you can open.",
  citation: "MC50 p. 5",
};

export const still: DossierStillModel = {
  heading: "Still in play for",
  rows: [{ name: "Gamora", citation: "p. 12", note: "#3 · If it was defeated, add Gamora." }],
  legend: "",
};

export const ladder: DossierTrackModel = {
  heading: "The bounty ladder",
  title: "Bounty",
  marks: "2 marks",
  rows: [
    { mark: "1", name: "Rung one", lines: ["Joins from issue #2."], badge: "ACTIVE", on: true },
    { mark: "2", name: "Rung two", lines: ["Joins from issue #4."], badge: "NOT YET", on: false },
  ],
  caption: "Each rung joins the encounter deck.",
};

export const table: DossierTableModel = {
  heading: "Side schemes",
  rows: [
    {
      name: "Mission Prep",
      state: "✓ EARNED",
      tone: "heal",
      struck: false,
      muted: false,
      detail: "Hold the line · card added",
    },
    { name: "Lost Cause", state: "✕ REMOVED", tone: "red", struck: true, muted: true, detail: "" },
  ],
  second: null,
  tallies: { heading: "So far", rows: [{ label: "Marauders defeated", value: "3 of 4" }] },
};

export const world: DossierWorldModel = {
  heading: "The world",
  rows: [{ big: "3", label: "Delay counters", when: "Placed on the main scheme at setup." }],
  note: "Each line says when it matters.",
};

export const log: DossierLogModel = {
  sections: [
    {
      nodeId: "n1",
      headline: "Issue #1 · Crossbones",
      outcome: "WON",
      won: true,
      entries: [{ key: "e1", headline: "3 delay counters", detail: "Logged at the end.", citation: "p. 7" }],
    },
  ],
  next: { headline: "Next: issue #2", promise: "The log promises a hard fight." },
  inForce: {
    heading: "In force now",
    rows: [{ label: "Delay", value: "3", note: "at setup" }],
    footer: "Written by the game, never by hand.",
  },
};

export const seatSwitch: DossierSeatSwitchModel = {
  number: 2,
  stop: "seat:2",
  selected: true,
  name: "Hawkeye",
  label: "Seat #2",
  cardId: "01001a",
  picture: null,
};

export const hero: DossierHeroModel = {
  cardId: "01001a",
  picture: null,
  quote: "Bullseye.",
  name: "Hawkeye",
  subtitle: "CLINT BARTON · SEAT #1 · LOCKED FOR THE CAMPAIGN",
  boxes: [
    { number: "#1", label: "WON", state: "won" },
    { number: "#2", label: "NEXT", state: "next" },
    { number: "#3", label: "SEALED", state: "sealed" },
  ],
  cardsHeading: "Campaign cards",
  cards: [{ typeLabel: "Upgrade", name: "Bow", text: "Attach to Hawkeye.", improves: "ISSUE #3" }],
  statsHeading: "Stats as of issue #1",
  stats: [{ label: "Damage dealt", value: "12", note: "all issues" }],
};

export const issueRow: DossierIssueRowModel = {
  nodeId: "n1",
  stop: "issue:n1",
  status: "finished",
  kicker: "#1 · CROSSBONES",
  title: "Crossbones",
  result: "Won · 3 delay",
  picture: null,
  grey: true,
};
