import { css } from "lit";
import { BaseStyles } from "@mc/ui";
import { StatsTypeStyles } from "../shared/stats-type.styles.js";

export const McStatsAssignStyles = [
  BaseStyles,
  StatsTypeStyles,
  css`
    :host {
      display: contents;
    }
    /* The theme toggle floats at the top centre: a full-height dialog starts below it (as the histogram's does). */
    mc-dialog {
      /* Over the key hints on the tabs (mc-glyph-hint). */
      z-index: 4;
      padding-top: 26px;
    }
    @container mc-screen (min-width: 600px) {
      mc-dialog {
        padding-top: 42px;
      }
    }
    .content {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    p {
      margin: 0;
      font-family: var(--mc-font-body);
      overflow-wrap: anywhere;
    }
    .note {
      font-weight: 700;
    }
    mc-button {
      min-height: 44px;
      --mc-button-min-height: 44px;
    }
    .footer {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 8px;
    }
  `,
];
