import { css } from "lit";
import { OnlineBaseStyles } from "../shared/online-base.styles.js";

export const McOnlineNameRowStyles = [
  OnlineBaseStyles,
  css`
    :host {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .who {
      flex: 1 1 auto;
      min-width: 0;
      font-size: 17px;
      font-weight: 700;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    mc-chip {
      flex: none;
      min-width: 130px;
    }
  `,
];
