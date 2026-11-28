import { css } from "lit";
import { BaseStyles, BlockStyles, PressSurfaceStyles } from "@mc/ui";
import { BuilderTypeStyles } from "../shared/builder-type.styles.js";

export const McBuilderSaveBarStyles = [
  BaseStyles,
  BlockStyles,
  PressSurfaceStyles,
  BuilderTypeStyles,
  css`
    :host {
      display: flex;
      gap: 8px;
    }
    mc-button {
      height: 52px;
      --mc-button-size: 14px;
    }
    .save {
      flex: 1 1 auto;
      min-width: 0;
    }
    .review {
      flex: 0 0 36%;
    }
  `,
];
