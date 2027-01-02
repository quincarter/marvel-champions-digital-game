import { css } from "lit";
import { BaseStyles } from "@mc/ui";
import { StatsTypeStyles } from "../shared/stats-type.styles.js";

export const McStatsHistoryStyles = [
  BaseStyles,
  StatsTypeStyles,
  css`
    :host {
      display: contents;
    }
    /* The theme toggle floats at the top centre: a full-height dialog starts below it (as mc-stats-assign's does). */
    mc-dialog {
      /* Over the key hints on the tabs (mc-glyph-hint). */
      z-index: 4;
      padding-top: 26px;
    }
    .content {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    p,
    h3,
    h4 {
      margin: 0;
      overflow-wrap: anywhere;
    }
    p {
      font-family: var(--mc-font-body);
      font-size: 13px;
      line-height: 1.35;
    }
    .result {
      font-size: 15px;
      font-weight: 700;
    }
    h3 {
      font-family: var(--mc-font-display);
      font-size: 20px;
      font-weight: 400;
      line-height: 1.1;
    }
    h4 {
      font-family: var(--mc-font-body);
      font-size: 12px;
      font-weight: 800;
      margin-top: 4px;
    }
    section {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding-top: 10px;
      border-top: 2.5px solid var(--mc-line-ink);
    }
    .head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 10px;
    }
    .head > div {
      min-width: 0;
    }
    .changes {
      display: flex;
      flex-wrap: wrap;
      gap: 10px 32px;
    }
    .strip {
      margin-top: 6px;
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
    }
    mc-stats-card {
      --card-width: 88px;
    }
    mc-button {
      flex: none;
      min-height: 44px;
      --mc-button-min-height: 44px;
    }
    .footer {
      display: flex;
      justify-content: flex-end;
    }
    @container mc-screen (min-width: 600px) {
      mc-dialog {
        padding-top: 42px;
      }
      mc-stats-card {
        --card-width: 92px;
      }
    }
  `,
];
