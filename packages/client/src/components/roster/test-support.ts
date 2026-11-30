/** The Roster element tests' helpers: the campaign ones, and a picker row to draw. */
import type { RosterPickRowModel } from "./roster.types.js";

export * from "../campaign/test-support.js";

export const row: RosterPickRowModel = {
  kind: "row",
  stop: "pick-deck:deck-1",
  deckId: "deck-1",
  cardId: "01001a",
  picture: null,
  name: "Spider-Man",
  deckName: null,
  stamps: [{ aspect: "justice", label: "Justice", fill: 0xf2b01e }],
  note: "Precon",
  blocked: false,
  teamUp: null,
  reason: null,
};
