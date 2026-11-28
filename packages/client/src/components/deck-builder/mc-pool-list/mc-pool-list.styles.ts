import { css } from "lit";
import { BaseStyles, BlockStyles, PressSurfaceStyles } from "@mc/ui";
import { BuilderTypeStyles } from "../shared/builder-type.styles.js";

export const McPoolListStyles = [
  BaseStyles,
  BlockStyles,
  PressSurfaceStyles,
  BuilderTypeStyles,
  css`
    :host {
      display: flex;
      flex-direction: column;
      min-height: 0;
    }
    mc-windowed-list {
      flex: 1 1 auto;
      min-height: 0;
    }
    :host([view="list"]) mc-windowed-list {
      outline: 2px solid var(--mc-line-ink);
      outline-offset: -1px;
    }
    .empty {
      padding: 10px;
      font-size: 14px;
      opacity: 0.5;
    }
    mc-pool-cell {
      --caption-height: var(--caption, 46px);
    }
    /* A phone's two columns have the room for a bigger name and type line. */
    :host([phone]) mc-pool-cell {
      --pool-title-size: 14px;
      --pool-line-size: 11px;
    }
  `,
];
