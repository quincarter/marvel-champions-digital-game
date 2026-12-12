import { css } from "lit";
import { OnlineBaseStyles } from "../shared/online-base.styles.js";

export const McOnlineSeatStyles = [
  OnlineBaseStyles,
  css`
    :host {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    h2 {
      margin: 0;
      font-size: 17px;
      font-weight: 700;
      line-height: 1.2;
      overflow-wrap: anywhere;
    }
    mc-chip {
      width: 100%;
    }
  `,
];
