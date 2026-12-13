import { css } from "lit";
import { OnlineBaseStyles } from "../shared/online-base.styles.js";

export const McOnlineHostStyles = [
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
    /* The LAN host is the quieter way: a smaller chip under its own line. */
    p.lan {
      margin-top: 6px;
    }
    mc-chip.lan {
      --chip-height: 36px;
      --chip-size: 13px;
    }
  `,
];
