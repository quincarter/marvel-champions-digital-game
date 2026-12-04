import { css } from "lit";
import { BaseStyles, BlockStyles } from "@mc/ui";
import { BuilderTypeStyles } from "../shared/builder-type.styles.js";

export const McPrintingPickerStyles = [
  BaseStyles,
  BlockStyles,
  BuilderTypeStyles,
  css`
    .options {
      display: grid;
      gap: 6px;
      grid-template-columns: 1fr;
    }
    .note {
      margin: 6px 0 0;
    }
  `,
];
