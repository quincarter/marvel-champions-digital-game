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
