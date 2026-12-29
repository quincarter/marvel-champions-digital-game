import { css } from "lit";
import { BaseStyles, BlockStyles, PressSurfaceStyles, ScrollerStyles } from "@mc/ui";
import { PauseTypeStyles } from "../shared/pause-type.styles.js";
import { SearchLinkRowStyles } from "../../search-results/search-link-row.styles.js";

export const McPauseQuickStyles = [
  BaseStyles,
  BlockStyles,
  PressSurfaceStyles,
  ScrollerStyles,
  PauseTypeStyles,
  SearchLinkRowStyles,
  css`
    .line {
      display: flex;
      gap: 8px;
    }
    .line > * {
      flex: 1 1 0;
      min-width: 0;
    }
    .line.wraps {
      flex-wrap: wrap;
    }
    .line.wraps > * {
      flex-basis: 95px;
    }
    .toggle {
      flex-grow: 1.35;
      min-height: 44px;
      --mc-button-size: 12px;
    }
    .rows {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 8px;
      margin-top: 8px;
    }
  `,
];
