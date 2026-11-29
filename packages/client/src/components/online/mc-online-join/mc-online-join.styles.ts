import { css } from "lit";
import { OnlineBaseStyles } from "../shared/online-base.styles.js";

export const McOnlineJoinStyles = [
  OnlineBaseStyles,
  css`
    :host {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .row {
      display: flex;
      gap: 10px;
      align-items: stretch;
    }
    mc-text-field {
      flex: 1 1 auto;
      min-width: 0;
      height: 52px;
    }
    mc-chip {
      flex: none;
      width: 110px;
      --chip-height: 52px;
    }
  `,
];
