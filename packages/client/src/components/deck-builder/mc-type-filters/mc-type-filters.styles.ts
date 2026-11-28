import { css } from "lit";
import { BaseStyles, BlockStyles, PressSurfaceStyles } from "@mc/ui";
import { BuilderTypeStyles } from "../shared/builder-type.styles.js";

export const McTypeFiltersStyles = [
  BaseStyles,
  BlockStyles,
  PressSurfaceStyles,
  BuilderTypeStyles,
  css`
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    mc-button {
      flex: 1 1 var(--chip-min, 64px);
      height: 44px;
      min-width: 0;
    }
  `,
];
