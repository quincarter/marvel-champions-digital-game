import type { HintGlyph, PictureSource } from "@mc/ui";

/**
 * What every Roster element says to the scene: one `mc-roster` event whose `detail` is a `RosterEvent`. A feature's own events
 * share one name (`packages/ui/ARCHITECTURE.md`), and that name is in `GUARDED_EVENTS` (`dom/dom-region.ts`) so the region holds
 * them back while its scene is not taking input.
 *
 * - `back`, `cta`: the top bar's Back and the one "Sign & open issue #1" button.
 * - `seat`: a seat card, which opens that seat's deck picker.
 * - `pick`: a deck row of the picker (by the deck's id); `close-picker` (the close button, or a tap on the scrim, never the lift
 *   of a drag), `remove-seat` and `search` (the field's text after its typing pause).
 * - `house-rule`: a house rule's switch on the roster (by the rule's pack id), which flips it for this campaign.
 * - `inspect`: a hold on a seat or a picker row (or the route's Inspect), which opens the hero's identity card.
 */
export const ROSTER_EVENT = "mc-roster";

export type RosterEvent =
  | { readonly type: "back" }
  | { readonly type: "cta" }
  | { readonly type: "seat"; readonly number: number }
  | { readonly type: "pick"; readonly deckId: string }
  | { readonly type: "close-picker" }
  | { readonly type: "remove-seat" }
  | { readonly type: "search"; readonly value: string }
  | { readonly type: "retry-decks" }
  | { readonly type: "inspect"; readonly cardId: string }
  | { readonly type: "house-rule"; readonly id: string };

declare global {
  interface FeatureEvents {
    [ROSTER_EVENT]: RosterEvent;
  }
}

/** One seat card: empty (a dashed "+ Seat #3") or a hero's picture over its footer. */
export interface RosterSeatModel {
  readonly number: number;
  /** The focus stop's key (`seat-2`). */
  readonly stop: string;
  readonly empty: boolean;
  /** "+ Seat #3". */
  readonly emptyLabel: string;
  /** The hero's identity card (hover and Inspect); empty for an empty seat. */
  readonly cardId: string;
  readonly picture: PictureSource | null;
  readonly name: string;
  /** The saved deck's own name (#658), which tells two decks of a hero apart; null for a precon. */
  readonly deckName: string | null;
  readonly aspects: string;
  /** "ILLEGAL" in words when the deck is not legal; null for a legal one. */
  readonly illegal: string | null;
  /** The phone's own Team-Up tag on a paired card (the strip above cannot reach a bottom-row card); null for none. */
  readonly teamUp: string | null;
}

/** One Team-Up pair the seated heroes form: a bracket from each partner up to a line with a pill on it. */
export interface RosterPairModel {
  readonly key: string;
  /** The pill's words ("Team-Up: Colossus and Shadowcat", with "· #1 + #3" on a phone). */
  readonly caption: string;
  /** The two partners' seat numbers (1-based). */
  readonly seats: readonly [number, number];
  /** Whether each partner's card is in the strip's reach (a phone's bottom row is not): its stem is drawn. */
  readonly reach: readonly [boolean, boolean];
  readonly picture: PictureSource | null;
}

/** One installed house rule's switch. */
export interface RosterHouseRuleModel {
  readonly id: string;
  /** The focus stop's key (`house-rule:<id>`). */
  readonly stop: string;
  readonly name: string;
  /** What the rule changes, in the pack's own words. */
  readonly description: string;
  /** "ON" / "OFF": the state in words. */
  readonly state: string;
  readonly on: boolean;
}

/** The campaign's house rules, picked as the roster is signed and locked for the whole run. */
export interface RosterHouseRulesModel {
  readonly heading: string;
  /** "Locked for the whole campaign once you sign." */
  readonly note: string;
  readonly rules: readonly RosterHouseRuleModel[];
}

export interface RosterNoteModel {
  readonly locked: { readonly word: string; readonly detail: string };
  readonly free: { readonly word: string; readonly detail: string };
  /** The box's note about its cast (wide only); null for none. */
  readonly cast: string | null;
}

export interface RosterSignModel {
  readonly label: string;
  readonly enabled: boolean;
  /** Why signing waits (the button's tooltip), in the player's words. */
  readonly reason: string | null;
  readonly glyph: HintGlyph | null;
}

/** An aspect badge of a deck: its name, never colour alone. */
export interface RosterStampModel {
  readonly aspect: string;
  readonly label: string;
  /** The printed frame colour as a number: told apart by colour as well as by name. */
  readonly fill: number;
}

/** One deck of the picker. */
export interface RosterPickRowModel {
  readonly kind: "row";
  /** The focus stop's key (`pick-deck:<deck id>`: the same deck keeps the same stop whatever the search, the recommendations or the packs reorder). */
  readonly stop: string;
  readonly deckId: string;
  readonly cardId: string;
  readonly picture: PictureSource | null;
  readonly name: string;
  readonly deckName: string | null;
  readonly stamps: readonly RosterStampModel[];
  /** Where the deck came from, or why it cannot be seated. */
  readonly note: string;
  readonly blocked: boolean;
  /** The Team-Up tag of a recommended hero; null for none. */
  readonly teamUp: string | null;
  /** A recommended hero's reason; null for none. */
  readonly reason: string | null;
}

export interface RosterPickHeadingModel {
  readonly kind: "heading";
  readonly text: string;
}

export type RosterPickEntry = RosterPickHeadingModel | RosterPickRowModel;

export interface RosterPickerModel {
  /** The seat the picker is for (1-based): where the focus returns when it closes. */
  readonly seat: number;
  readonly title: string;
  readonly closeLabel: string;
  /** "Remove from this seat"; null for an empty seat. */
  readonly remove: string | null;
  /** The saved decks are still being read, or could not be: said above the list (the printed decks still show); null once read. */
  readonly decks: {
    readonly status: "loading" | "failed";
    readonly message: string;
    readonly retryLabel: string;
  } | null;
  /** The search field; null when there is nothing to search. */
  readonly search: { readonly value: string; readonly placeholder: string; readonly clearLabel: string } | null;
  /** What the list says when it has no row ("No hero matches this search"); null with rows. */
  readonly note: string | null;
  readonly entries: readonly RosterPickEntry[];
}
