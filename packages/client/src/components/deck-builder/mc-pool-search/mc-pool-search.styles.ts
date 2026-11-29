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
      display: block;
      height: 44px;
    }
    mc-search-bar {
      height: 100%;
      --search-bar-gap: 6px;
      --search-bar-field-basis: 160px;
    }
    /* The field keeps its floor so the ? and the toggle never squeeze it away. */
    mc-search-bar::part(search) {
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
  `,
];
