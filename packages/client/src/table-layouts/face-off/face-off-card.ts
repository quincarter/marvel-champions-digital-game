/**
 * The heroes' and the villain's own cards on Face-off, the player's choice (`Settings.layoutOptions`): shown on their
 * sides with their text, tucked under them with an edge showing, or hidden.
 */

import type { LayoutOptionValues } from "../../settings.js";
import type { TableSideCard } from "../../view/layout.js";

export const CHARACTER_CARDS = ["shown", "tucked", "hidden"] as const;
export type CharacterCards = (typeof CHARACTER_CARDS)[number];

export const characterCardsOf = (stored: LayoutOptionValues | undefined): CharacterCards => {
  const value = stored?.["characterCard"];
  return CHARACTER_CARDS.find((choice) => choice === value) ?? "shown";
};

/** How much of a card tucked under a side's slanted edge shows, and under a phone's face. */
export const EDGE_PEEK = 28;
export const FOOT_PEEK = 26;

/** For a side's `card`: left out when the player hides it. */
export function sideCard(stored: LayoutOptionValues | undefined): { readonly card?: TableSideCard } {
  const mode = characterCardsOf(stored);
  return mode === "hidden" ? {} : { card: { mode, under: "edge", peek: EDGE_PEEK } };
}
