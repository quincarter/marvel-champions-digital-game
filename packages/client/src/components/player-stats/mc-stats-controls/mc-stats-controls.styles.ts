import { css } from "lit";
import { BaseStyles, BlockStyles, InkTextStyles, TextClipStyles } from "@mc/ui";
import { StatsTypeStyles } from "../shared/stats-type.styles.js";

export const McStatsControlsStyles = [
  BaseStyles,
  BlockStyles,
  InkTextStyles,
  TextClipStyles,
  StatsTypeStyles,
  css`
    :host {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    mc-stepper {
      --chip-on-fill: var(--mc-fill-red);
      --arrow-width: 78px;
    }
    :host([mode="phone"]) mc-stepper {
      --arrow-width: 64px;
    }
  `,
];
