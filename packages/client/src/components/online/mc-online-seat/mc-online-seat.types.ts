/** What the "You have a seat in room ABC123" card is given. */
export interface McOnlineSeatProps {
  /** "You have a seat in room ABC123", already translated. */
  readonly heading: string;
  /** What Continue here does, already translated. */
  readonly detail: string;
  /** The button's words. */
  readonly label: string;
  /** The room's plain 6-character code, handed back in the event. */
  readonly target: string;
  /** A room is opening: the button does nothing. */
  readonly disabled: boolean;
}

/** The page model's part for the card (`null` there: the card is not drawn). */
export interface OnlineSeatModel {
  readonly heading: string;
  readonly detail: string;
  readonly label: string;
  readonly target: string;
}
