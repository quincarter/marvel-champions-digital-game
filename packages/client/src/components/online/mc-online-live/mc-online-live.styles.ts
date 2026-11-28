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
    .rows {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    mc-list-row {
      flex: none;
      height: 64px;
      --mc-badge-fill: var(--mc-fill-ink);
      --mc-badge-radius: 0;
    }
    mc-chip {
      width: 98px;
      --chip-height: 40px;
      --chip-size: 13px;
    }
  `,
];
