import type { CardId } from "@mc/content";
import type { InstanceId } from "@mc/engine";
import type { ArtSource, CardFace } from "../../art/art-source.js";

/** What the caller hands over when it launches this overlay. */
export interface InspectData {
  /** A card in play or in hand. Omitted before a game exists. */
  readonly instanceId?: InstanceId;
  /** Opens `instanceId` on its other side: the side a decision quotes, when it is not the one in play (issue #1677). */
  readonly otherSide?: true;
  /**
   * A card with no game behind it: the Title screen's pickers. The face is explicit because a villain's picture and text
   * live on its stage and a hero's on its hero side.
   */
  readonly card?: {
    readonly cardId: CardId;
    readonly face: CardFace;
    /**
     * Opened from the game on the table (a card name in its log, issue #1340): the game's own protections apply, so a
     * scenario played blind masks the stages not yet reached. Absent for a card with no game behind it.
     */
    readonly fromGame?: true;
  };
  /** Copies of `card` in the deck being built, when the deck builder opened the sheet; shown as "In this deck". */
  readonly deckCopies?: number;
  /** Only the deck builder sets this: show "About this card" (search tags, often played with, copies in the deck). */
  readonly about?: boolean;
  /** A scenario's printed rules card (`Scenario.referenceCards`): no card record, no game behind the sheet. */
  readonly reference?: { readonly title: string; readonly text: string; readonly art: ArtSource | null };
  /** Cards the arrow keys step through: the hand, when inspect was opened from it. */
  readonly siblings?: readonly InstanceId[];
  /** The siblings are the board's hand row: the list follows that row as it changes while the sheet is open (#1498). */
  readonly handRow?: boolean;
  /**
   * Set when the sheet was opened from an open decision. The card is then an *answer*, not a card on the table, so the
   * sheet offers that answer directly: the whole point of blowing it up on a phone, where the option itself is a
   * thumbnail in a stack.
   */
  readonly choice?: {
    readonly optionId: string;
    /** "Select" or "Deselect": the caller knows which, this scene doesn't. */
    readonly label: string;
  };
  /** Shown where the choice buttons would be, when the card can be read but not chosen ("Captain Marvel is already at the table"). */
  readonly note?: string;
}
