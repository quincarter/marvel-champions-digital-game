import { css } from "lit";
import { BaseStyles, BlockStyles, PressSurfaceStyles, ScrollerStyles } from "@mc/ui";
import { PauseTypeStyles } from "../shared/pause-type.styles.js";

export const McPauseTableStyles = [
  BaseStyles,
  BlockStyles,
  PressSurfaceStyles,
  ScrollerStyles,
  PauseTypeStyles,
  css`
    :host {
      color: var(--mc-text-paper);
    }
    mc-settings-list {
      --settings-choice-margin: 4px 0 8px;
    }
    .run {
      height: 44px;
      margin-bottom: 8px;
      --mc-button-size: 12px;
    }
    .run mc-button {
      width: 100%;
      height: 100%;
    }
  `,
];
