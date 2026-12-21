import { css } from "lit";
import { OnlineBaseStyles } from "../shared/online-base.styles.js";

export const McOnlineQuickStyles = [
  OnlineBaseStyles,
  css`
    :host {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    mc-chip {
      width: 100%;
    }
    .form {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .group {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .group-label,
    .summary {
      font-family: var(--mc-font-body);
      font-weight: 700;
      font-size: 12px;
      opacity: 0.8;
    }
    .group-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .group-chips mc-chip {
      width: auto;
      --chip-pad: 14px;
      --chip-height: 40px;
      --chip-size: 13px;
    }
    .looking {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .looking p {
      font-weight: 700;
      opacity: 1;
    }
  `,
];
