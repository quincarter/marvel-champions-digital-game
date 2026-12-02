import { css } from "lit";
import { BaseStyles, BlockStyles, PressSurfaceStyles } from "@mc/ui";
import { BuilderTypeStyles } from "../shared/builder-type.styles.js";
import { OnDarkTextStyles } from "../shared/on-dark.styles.js";

export const McBuilderActionsStyles = [
  BaseStyles,
  BlockStyles,
  PressSurfaceStyles,
  BuilderTypeStyles,
  OnDarkTextStyles,
  css`
    :host {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .row {
      display: flex;
      gap: 8px;
    }
    mc-button {
      flex: 1 1 0;
      min-width: 0;
      height: 44px;
    }
    :host([on-dark]) mc-button {
      --mc-tint-fill: var(--mc-fill-ink);
      --mc-tint-ink: var(--mc-text-paper);
    }
  `,
];
