import { css } from "lit";
import { BaseStyles, BlockStyles, PressSurfaceStyles } from "@mc/ui";

export const McDeckOptionsStyles = [
  BaseStyles,
  BlockStyles,
  PressSurfaceStyles,
  css`
    :host {
      display: block;
      position: absolute;
      inset: 0;
    }
    .head {
      display: flex;
      gap: 12px;
      align-items: flex-start;
    }
    .thumb {
      flex: none;
      width: 72px;
      height: 80px;
    }
    mc-card-art {
      width: 100%;
      height: 100%;
    }
    .words {
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .meta {
      font-size: 13px;
      line-height: 1.35;
      opacity: 0.75;
    }
    .status {
      font-size: var(--mc-small-11, 11px);
      font-weight: 800;
      letter-spacing: 0.1em;
      text-transform: uppercase;
    }
    .status[data-problem] {
      color: var(--mc-fill-red);
    }
    mc-button {
      height: 52px;
      --mc-button-size: 14px;
    }
    .primary {
      margin-bottom: 8px;
    }
    .grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }
    .grid mc-button {
      height: 52px;
    }
    /* A last button alone in its row takes the row, so no hole is left beside it. */
    .grid mc-button:last-child:nth-child(odd) {
      grid-column: 1 / -1;
    }
    .note {
      margin: 10px 0 0;
      font-size: 13px;
      line-height: 1.4;
      color: var(--mc-fill-red);
    }
    .back {
      height: 52px;
    }
    /* A phone held sideways (about 375 high): the whole sheet, Back included, has to fit without scrolling, so the picture
       goes, the buttons keep the 44px touch height, the other actions sit three to a row and the pad and notes tighten. */
    @container mc-screen (max-height: 480px) {
      mc-dialog {
        --dialog-inset: 6px;
        --dialog-pad: 8px;
      }
      .thumb {
        display: none;
      }
      mc-button,
      .grid mc-button,
      .back {
        height: 44px;
      }
      .primary {
        margin-bottom: 0;
      }
      .grid {
        grid-template-columns: repeat(3, 1fr);
        gap: 4px;
      }
      .grid mc-button:last-child:nth-child(odd) {
        grid-column: auto;
      }
      .note {
        margin: 6px 0 0;
        font-size: 12px;
        line-height: 1.3;
      }
    }
  `,
];
