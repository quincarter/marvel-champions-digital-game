import { css } from "lit";
import { BaseStyles, BlockStyles, PressSurfaceStyles } from "@mc/ui";
import { BuilderTypeStyles } from "../shared/builder-type.styles.js";

export const McStartFromStyles = [
  BaseStyles,
  BlockStyles,
  PressSurfaceStyles,
  BuilderTypeStyles,
  css`
    :host {
      display: flex;
      flex-direction: column;
      gap: 10px;
      max-width: 560px;
    }
    mc-card-art {
      aspect-ratio: 2.4;
      width: 100%;
      margin-bottom: 6px;
    }
    mc-button {
      height: 52px;
      --mc-button-size: 14px;
    }
    .gap {
      height: 6px;
    }
  `,
];
