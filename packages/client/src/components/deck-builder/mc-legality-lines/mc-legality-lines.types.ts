/**
 * What the engine's own legality verdict says of the deck (`legalityOf`, or a campaign's own), as lines of words: a legal
 * count in green or the problems in red, a campaign's frozen reason, "unsaved changes", and the last status. A line never
 * rests on its colour: a problem reads "N problems: ..." and legal reads "Legal".
 */
export interface LegalityModel {
  /** "Legal: 40 cards" or "2 problems: ...". */
  readonly text: string;
  readonly ok: boolean;
  /** The verdict is on its way (just after an edit): the last words dimmed, no legal or illegal look, until it lands or "Checking" takes over. */
  readonly neutral?: boolean;
  /**
   * Non-blocking notes, in this order: the allies that can't be played in this deck, then those that look for something
   * it lacks (`view/ally-need-words.ts`: for each, one line naming several allies, or a single ally's own sentences, one
   * for each thing; read from the deck as it stands, so they show while the verdict is on its way), then the engine's
   * own (`DeckValidation.warnings`, issue #1443 §1). The deck stays playable. Each is a full sentence, so it never rests
   * on colour. Absent or empty: none.
   */
  readonly warnings?: readonly string[];
  /** A campaign's reason the deck cannot be edited; null otherwise. */
  readonly frozen: string | null;
  /** "Unsaved changes" / "Not saved yet"; null when saved or when a status shows. */
  readonly dirty: string | null;
  /** The last status line (a save, a refusal, the leave warning); null for none. */
  readonly status: string | null;
}
