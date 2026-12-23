import { css } from "lit";
import { BaseStyles, BlockStyles } from "@mc/ui";
import { BuilderTypeStyles } from "../shared/builder-type.styles.js";

export const McCameoPickerStyles = [
  BaseStyles,
  BlockStyles,
  BuilderTypeStyles,
  css`
    :host {
      display: block;
      position: absolute;
      inset: 0;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
      gap: 8px;
      padding: 2px 4px 2px 2px;
    }
    .empty {
      margin: 8px 2px;
      font-size: 13px;
    }
    .close {
      height: 48px;
    }
  `,
];
