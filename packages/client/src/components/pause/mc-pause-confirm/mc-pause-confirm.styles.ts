import { css } from "lit";
import { BaseStyles, BlockStyles, PressSurfaceStyles, ScrollerStyles } from "@mc/ui";
import { PauseTypeStyles } from "../shared/pause-type.styles.js";

export const McPauseConfirmStyles = [
  BaseStyles,
  BlockStyles,
  PressSurfaceStyles,
  ScrollerStyles,
  PauseTypeStyles,
  css`
    :host {
      position: absolute;
      inset: 0;
      z-index: 5;
      pointer-events: none;
    }
    mc-dialog {
      pointer-events: auto;
      --dialog-inset: 16px;
      --dialog-pad: 20px;
      --mc-button-size: 18px;
    }
    .sentence {
      margin: 0;
      font-size: 16px;
      font-weight: 700;
      line-height: 1.4;
    }
    .buttons {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }
    mc-button {
      height: 48px;
    }
    @media (max-width: 380px), (max-height: 480px) {
      mc-dialog {
        --dialog-pad: 14px;
      }
      .sentence {
        font-size: 14px;
      }
      mc-button {
        height: 44px;
      }
    }
  `,
];
