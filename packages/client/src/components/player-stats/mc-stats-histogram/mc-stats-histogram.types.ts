import type { PictureSource } from "@mc/ui";
import type { OtherIdentityFace } from "../../../engine/identity-face-key.js";

/** One bar of the histogram: a card, how often it happened, and how long its bar is. */
export interface StatsHistogramEntry {
  readonly key: string;
  readonly cardId: string;
  /** The face shown and hovered when it is not the card's own. */
  readonly face?: OtherIdentityFace;
  /** The card's name. */
  readonly label: string;
  /** The figure as the strip words it ("12×", "71%", "never"). */
  readonly value: string;
  readonly detail: string;
  /** 0 to 1: the figure over the list's largest. The figure is always written beside the bar, so the bar is never the only signal. */
  readonly ratio: number;
  readonly picture: PictureSource | null;
}

/** A strip's whole list, for its "Show more" popup. */
export interface StatsMoreModel {
  readonly title: string;
  /** The button under the strip, already translated ("Show more (14)"). */
  readonly button: string;
  readonly close: string;
  /** The popup's accessible summary. */
  readonly summary: string;
  readonly entries: readonly StatsHistogramEntry[];
}

export interface McStatsHistogramProps {
  more: StatsMoreModel | null;
}
