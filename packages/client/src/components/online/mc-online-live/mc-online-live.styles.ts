import { css } from "lit";
import { OnlineBaseStyles } from "../shared/online-base.styles.js";

export const McOnlineLiveStyles = [
  OnlineBaseStyles,
  css`
    :host {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .ping {
      margin-top: -4px;
      font-family: var(--mc-font-body);
      font-weight: 700;
      font-size: 12px;
      opacity: 0.8;
    }
    .rows {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    mc-list-row {
      flex: none;
      min-height: 64px;
      --mc-badge-size: 48px;
      --mc-badge-fill: var(--mc-fill-ink);
      --mc-badge-radius: 0;
      --mc-row-detail-wrap: normal;
    }
    mc-chip {
      flex: none;
      width: 98px;
      --chip-height: 40px;
      --chip-size: 13px;
    }
    .both {
      align-self: flex-start;
      width: auto;
      --chip-pad: 16px;
    }
  `,
];
