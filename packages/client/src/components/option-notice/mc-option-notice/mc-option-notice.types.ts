import type { ControlGlyphs, PopupButton } from "@mc/ui";

/** One option on the card: the one taken is solid, the others faded with why they were not offered. */
export interface OptionNoticeRowModel {
  readonly kind: "taken" | "unavailable";
  /** The sentence, already translated ("✓ Remove (taken)", or the label, a line break and why). */
  readonly text: string;
}

/** What the notice shows for the notice at the head of the queue. */
export interface OptionNoticeModel {
  /** This notice's identity: a new one draws its box anew (the text opens at its top, no press carries over). */
  readonly id: number;
  readonly heading: string;
  readonly lead: string;
  readonly rows: readonly OptionNoticeRowModel[];
  /** "Don't show again" or the notice's own action (`never`), then OK (`ok`), as they read left to right. */
  readonly buttons: readonly PopupButton[];
  /** The side button stacks above OK, full width (its label is long: "Continue in single player"). */
  readonly stacked: boolean;
  readonly glyphs: ControlGlyphs;
}
