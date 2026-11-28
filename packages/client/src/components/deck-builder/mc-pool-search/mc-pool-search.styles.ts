import { css } from "lit";
import { BaseStyles, BlockStyles, PressSurfaceStyles } from "@mc/ui";
import { BuilderTypeStyles } from "../shared/builder-type.styles.js";

export const McPoolSearchStyles = [
  BaseStyles,
  BlockStyles,
  PressSurfaceStyles,
  BuilderTypeStyles,
  css`
    :host {
      display: flex;
      gap: 6px;
      height: 44px;
    }
    mc-search-field {
      flex: 1 1 160px;
      min-width: 160px;
    }
    .help {
      flex: none;
      width: 44px;
      --mc-button-size: 16px;
    }
    .view {
      flex: none;
      width: 92px;
    }
    mc-button {
      height: 100%;
    }
  `,
];
