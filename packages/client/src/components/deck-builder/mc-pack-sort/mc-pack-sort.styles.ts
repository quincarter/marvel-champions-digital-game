import { css } from "lit";
import { BaseStyles, BlockStyles, PressSurfaceStyles } from "@mc/ui";
import { BuilderTypeStyles } from "../shared/builder-type.styles.js";

export const McPackSortStyles = [
  BaseStyles,
  BlockStyles,
  PressSurfaceStyles,
  BuilderTypeStyles,
  css`
    .stack {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .pair {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
    }
    .pair.single {
      grid-template-columns: 1fr;
    }
    mc-button {
      height: 44px;
      min-width: 0;
    }
    mc-stepper {
      width: 100%;
    }
  `,
];
