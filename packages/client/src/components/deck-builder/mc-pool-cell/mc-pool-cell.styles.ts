import { css } from "lit";
import { BaseStyles, BlockStyles, PressSurfaceStyles } from "@mc/ui";
import { BuilderTypeStyles } from "../shared/builder-type.styles.js";

export const McPoolCellStyles = [
  BaseStyles,
  BlockStyles,
  PressSurfaceStyles,
  BuilderTypeStyles,
  css`
    :host {
      height: 100%;
      min-width: 0;
      padding: 2px 4px 4px;
    }
    /* The card is the shared mc-pool-card; its caption is one line, two for the dimmed card's aspect note. */
    mc-pool-card {
      --pool-line-clamp: 1;
    }
    :host([dimmed]) mc-pool-card {
      --pool-line-clamp: 2;
    }
    mc-copy-buttons {
      flex: none;
      padding: 4px;
      --copy-button: min(44px, 30%);
    }
  `,
];
