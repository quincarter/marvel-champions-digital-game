import { css } from "lit";
import { BaseStyles, BlockStyles, InkTextStyles, TextClipStyles } from "@mc/ui";
import { StatsTypeStyles } from "../shared/stats-type.styles.js";

/** The pair sits on the ink bar: the chosen segment is filled Hero Red, the other is an outline in paper. */
export const McStatsSourceSwitchStyles = [
  BaseStyles,
  BlockStyles,
  InkTextStyles,
  TextClipStyles,
  StatsTypeStyles,
  css`
    :host {
      display: flex;
      flex: none;
    }
    .segment {
      position: relative;
      min-width: var(--segment-width, 96px);
    }
    mc-chip {
      --chip-height: 44px;
      --chip-size: 17px;
      --chip-fill: transparent;
      --chip-color: var(--mc-text-paper);
      --chip-line: var(--mc-text-paper);
      --chip-pad: 6px;
    }
    .segment[data-chosen] mc-chip {
      --chip-fill: var(--mc-fill-red);
      --chip-on-fill: var(--mc-fill-red);
      --chip-line: var(--mc-fill-red);
    }
    :host([compact]) {
      /* Two of them end clear of the dark mode tab's press zone on the narrowest phone (320 wide). */
      --segment-width: 62px;
    }
    :host([compact]) mc-chip {
      --chip-size: 15px;
    }
  `,
];
