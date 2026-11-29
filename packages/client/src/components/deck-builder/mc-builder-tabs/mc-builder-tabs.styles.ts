import { css } from "lit";
import { BaseStyles, BlockStyles, PressSurfaceStyles } from "@mc/ui";
import { BuilderTypeStyles } from "../shared/builder-type.styles.js";

export const McBuilderTabsStyles = [
  BaseStyles,
  BlockStyles,
  PressSurfaceStyles,
  BuilderTypeStyles,
  css`
    .hint {
      position: relative;
      height: 14px;
      margin-bottom: 2px;
    }
    mc-tab-rail {
      height: 44px;
    }
  `,
];
