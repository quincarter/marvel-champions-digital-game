import { css } from "lit";
import { BaseStyles, BlockStyles, InkTextStyles, TextClipStyles } from "@mc/ui";
import { StatsTypeStyles } from "../shared/stats-type.styles.js";

export const McStatsNoteStyles = [
  BaseStyles,
  BlockStyles,
  InkTextStyles,
  TextClipStyles,
  StatsTypeStyles,
  css`
    :host {
      padding: 8px 4px;
      font-size: var(--mc-small-11, 11px);
      font-weight: 700;
      letter-spacing: 0.06em;
      opacity: 0.7;
      line-height: 1.35;
    }
  `,
];
