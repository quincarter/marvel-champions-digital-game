import type { ControlGlyph } from "../../../shared/popup.types.js";

/** Which part of a stepper was pressed (the `action` a button-variant stepper raises unless the owner gave its own). */
export type StepperPart = "prev" | "name" | "next";

/** `chip`: two fixed-width arrow chips either side of a chosen chip. `button`: three equal-height buttons (a value). */
export type McStepperVariant = "chip" | "button";

export interface McStepperProps {
  /** What is chosen, already translated: the middle's words. */
  label: string;
  variant: McStepperVariant;
  /** The previous and next arrows' focus stops (`data-stop`). */
  prevStop: string;
  nextStop: string;
  /** The middle's focus stop; empty for none (it takes no press). */
  nameStop: string;
  /** What a tap raises as `mc-pressed`'s `action`: the part's name ("prev", "name", "next") when not set. */
  prevAction: unknown;
  nextAction: unknown;
  nameAction: unknown;
  /** The key or pad glyph on an arrow (LT, RT), while a keyboard or pad is in use (chip variant). */
  prevGlyph: ControlGlyph | undefined;
  nextGlyph: ControlGlyph | undefined;
  /** Chip variant: whether there is anywhere to step to; with one choice the arrows go and the chip stands alone. */
  several: boolean;
  /** Chip variant: the middle is words, not a chip. */
  plain: boolean;
  /** What a screen reader says for each arrow, already translated (empty: the visible words). */
  prevAria: string;
  nextAria: string;
  /** The middle is chosen: always in the chip variant unless set false, only when set in the button variant. */
  selected: boolean | undefined;
  /** Button variant: the arrows' words ("<" and ">" by default). */
  prevLabel: string;
  nextLabel: string;
  /** Button variant: a dimmed part that stays in place and does nothing. */
  prevDisabled: boolean;
  nameDisabled: boolean;
  nextDisabled: boolean;
}
