/**
 * The heroes' and the villain's own cards on Face-off, the player's choice (`Settings.layoutOptions`): shown on their
 * sides with their text, tucked under them with an edge showing, or hidden.
 */

import { withLayoutOptions, type LayoutOptionValues, type Settings } from "../../settings.js";
import type { TableSideCard } from "../../view/layout.js";

export const CHARACTER_CARDS = ["shown", "tucked", "hidden"] as const;
export type CharacterCards = (typeof CHARACTER_CARDS)[number];

export const characterCardsOf = (stored: LayoutOptionValues | undefined): CharacterCards => {
  const value = stored?.["characterCard"];
  return CHARACTER_CARDS.find((choice) => choice === value) ?? "shown";
};

/** This layout's folder name and its key in the list. */
export const LAYOUT_ID = "face-off";

/** `settings` with this choice; assign it to `appSession().settings` to save it and redraw the table. */
export const withCharacterCards = (settings: Settings, characterCard: CharacterCards): Settings =>
  withLayoutOptions(settings, LAYOUT_ID, { characterCard });

/** How much of a card tucked under a side's slanted edge shows, and under a phone's face. */
const EDGE_PEEK = 28;
const FOOT_PEEK = 26;

/** How far down a side a tucked card's middle lies: its edge leans by this share of the whole there. */
const MIDDLE = 0.45;

/** What the rows beside two leaning sides give up at each end, so no pile goes under a tucked card's edge. */
export const edgeRoom = (stored: LayoutOptionValues | undefined, lean: number): number =>
  characterCardsOf(stored) === "hidden" ? 0 : Math.max(0, Math.ceil(EDGE_PEEK - lean * MIDDLE));

/** An upright table this tall under its title bar has the room for that under its faces. */
const PEEK_FROM = 560;

/** The strip under both faces of an upright table: no such table has the height to stand a card up to read. */
export const footPeek = (stored: LayoutOptionValues | undefined, height: number): number =>
  characterCardsOf(stored) !== "hidden" && height >= PEEK_FROM ? FOOT_PEEK : 0;

/** A face's `card` for that strip, or none without one. */
export const faceCard = (peek: number): { readonly card?: TableSideCard } =>
  peek > 0 ? { card: { mode: "tucked", under: "foot", peek } } : {};

/** For a side's `card`: left out when the player hides it. */
export function sideCard(stored: LayoutOptionValues | undefined): { readonly card?: TableSideCard } {
  const mode = characterCardsOf(stored);
  return mode === "hidden" ? {} : { card: { mode, under: "edge", peek: EDGE_PEEK } };
}
