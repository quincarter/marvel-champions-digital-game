import type { PictureSource } from "../../shared/picture.types.js";
import type { McMediaRowModel } from "../mc-media-row/mc-media-row.types.js";

/** An aspect stamp on a deck: the aspect's name on its printed frame colour (CSS colours). */
export interface DeckRowStamp {
  readonly label: string;
  readonly fill: string;
  readonly ink: string;
}

/** `row`: a deck with a button. `seat`: the deck part of a seat of a room (frameless, with slots for the owner's words and buttons). */
export type DeckRowLook = "row" | "seat";

/** What a deck's verdict is: a leading mark says which, so it is never colour alone. */
export type DeckRowStatus = "ok" | "warning" | "blocked" | "locked";

/** One deck, as a row. Every word arrives translated. */
export interface McDeckRowModel {
  readonly deckId: string;
  readonly name: string;
  /** "Precon · 40 cards", "Tested · by X · MarvelCDB". */
  readonly source: string;
  readonly stamps: readonly DeckRowStamp[];
  /** "✓ Legal", or the verdict's problem. A leading ✓, ! or ✕ is kept; otherwise the status's mark is put in front. */
  readonly verdict: string;
  readonly legal: boolean;
  readonly picture: PictureSource | null;
  /** The action button's word ("Seat"). */
  readonly seatLabel: string;
  /** Why the action cannot be used now, or null. The button is dimmed with this as its tooltip and does nothing. */
  readonly disabled: string | null;
  /** The verdict's kind; left out, `ok` when `legal`, else `blocked`. */
  readonly status?: DeckRowStatus;
  /** The mark in front of the verdict, already translated ("Locked ·" for `locked`); left out, the status's own. */
  readonly mark?: string;
  /** The card the picture stands for: a hover popover and Inspect on the picture. Left out, none. */
  readonly cardId?: string | null;
  /** The identity printing the picture shows (a hero's alternate face): the hover and Inspect open that printing. */
  readonly identityPrinting?: string | null;
  /**
   * The deck as an entry of a list the player browses (Decks & Collection) rather than a row with a button: the whole row is
   * the press (`mc-deck-pick`, never the lift that ends a swipe), a hold or the route's Inspect raises `mc-deck-inspect`, and
   * it is drawn as the `deck` look of `mc-media-row` (group label, chosen ink fill, problem outline, record badge). With it
   * the button row's own button, verdict and stamps are not drawn (the media row carries its own).
   */
  readonly listing?: McMediaRowModel;
  /** The row wears the heavier frame: the deck is chosen, or in use. */
  readonly heavy?: boolean;
  /**
   * The row is itself a press (it opens the deck's details): the key of its focus stop. A tap anywhere on it but the
   * button raises `mc-deck-open`; the picture still opens the card popover and a hold on it inspects.
   */
  readonly openStop?: string;
  /** A small capitals line over the name (a seat's "SEAT 2 · PRESET"). */
  readonly eyebrow?: string;
  /** More lines under `source` (a seat's mods). */
  readonly lines?: readonly string[];
  /** Draws a framed mark ("?") in place of the picture (a seat with no deck yet). */
  readonly blank?: string;
  /** The name is a placeholder ("No deck yet"): drawn quieter. */
  readonly dim?: boolean;
  /** The action button's focus stop key; left out, `deck:<deck id>`. */
  readonly pickStop?: string;
  /** A dimmed button still raises `mc-deck-pick` (with `disabled`), so the screen can say why it does nothing. */
  readonly pickWhenDisabled?: boolean;
}

/** `mc-deck-inspect`: a hold on a listed row, or Inspect on its stop. */
export interface DeckInspectDetail {
  readonly deckId: string;
}

/** `mc-deck-pick`: the row's action button was pressed (and was not disabled). */
export interface DeckPickDetail {
  readonly deckId: string;
  /** The button was dimmed (`pickWhenDisabled`): nothing was chosen. */
  readonly disabled?: boolean;
}

/** `mc-deck-open`: a tap on the row (not its button) of a row with `openStop`. */
export interface DeckOpenDetail {
  readonly deckId: string;
}
