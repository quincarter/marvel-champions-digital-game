import type { PictureSource } from "../../shared/picture.types.js";

/**
 * `plain`: a text block, no frame (a table of the pod: a bold status, a line of info, buttons stacked full width).
 * `boxed`: a framed card (a clash: a bold line, an answer status in words, its answers side by side).
 * `card`: a card picture beside the words (a card in another table), the buttons stacked under.
 */
export type McAnswerRowLook = "plain" | "boxed" | "card";

/** Whether the detail line reports an answer given: the words say it, the colour only agrees. */
export type McAnswerRowTone = "pending" | "done";

/** One answer: a chip with its focus stop and the typed action its press raises. */
export interface McAnswerChip {
  readonly stop: string;
  readonly label: string;
  /** What a tap raises (`mc-pressed`'s `action`); the screen relay turns it into its own event. */
  readonly action: unknown;
  /** Dimmed; a press does nothing. */
  readonly disabled?: boolean;
  /** The chosen answer (ink fill, or the red one in the card look): the state is the fill and the words. */
  readonly selected?: boolean;
  /** `alert`: a red fill with paper words (a destructive or replacing answer). */
  readonly tone?: "alert";
}

export interface McAnswerRowProps {
  readonly heading: string;
  readonly detail: string;
  readonly tone: McAnswerRowTone;
  readonly note: string;
  readonly look: McAnswerRowLook;
  readonly picture: PictureSource | null;
  readonly cardId: string;
  readonly answers: readonly McAnswerChip[];
}
