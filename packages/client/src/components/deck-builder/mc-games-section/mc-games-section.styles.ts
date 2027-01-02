import { css } from "lit";
import { BaseStyles, BlockStyles, PressSurfaceStyles } from "@mc/ui";
import { BuilderTypeStyles } from "../shared/builder-type.styles.js";
import { OnDarkTextStyles } from "../shared/on-dark.styles.js";

export const McGamesSectionStyles = [
  BaseStyles,
  BlockStyles,
  PressSurfaceStyles,
  BuilderTypeStyles,
  OnDarkTextStyles,
  css`
    :host {
      margin-bottom: 8px;
    }
    .title {
      margin: 0 0 6px;
      padding-bottom: 2px;
      border-bottom: 2px solid currentColor;
      font-family: var(--mc-font-display);
      font-weight: 400;
      font-size: 17px;
      letter-spacing: 1.5px;
      text-transform: uppercase;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  `,
];
