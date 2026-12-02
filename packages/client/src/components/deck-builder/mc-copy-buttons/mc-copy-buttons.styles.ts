import { css } from "lit";
import { BaseStyles, BlockStyles, PressSurfaceStyles } from "@mc/ui";
import { BuilderTypeStyles } from "../shared/builder-type.styles.js";

export const McCopyButtonsStyles = [
  BaseStyles,
  BlockStyles,
  PressSurfaceStyles,
  BuilderTypeStyles,
  css`
    :host {
      display: flex;
      align-items: center;
      justify-content: var(--copy-justify, space-between);
      gap: var(--copy-gap, 6px);
    }
    mc-button {
      flex: none;
      width: var(--copy-button, 44px);
      height: 44px;
      --mc-button-size: 18px;
    }
    /* A stepper that cannot press: faded with a dashed edge, so it reads as off without colour and has no press look. */
    mc-button[disabled] {
      opacity: var(--mc-disabled-alpha, 0.5);
      outline: 2px dashed var(--mc-line-ink);
      outline-offset: -3px;
    }
    .qty {
      flex: 1 1 auto;
      text-align: center;
      font-family: var(--mc-font-display);
      font-size: 15px;
      letter-spacing: 1px;
      min-width: 0;
    }
    /* A list row's count before its buttons: larger, and clear of the "-" (the row's cluster has no gap of its own). */
    :host([qty-first]) .qty {
      order: -1;
      flex: none;
      min-width: 1ch;
      margin-right: 12px;
      font-size: 20px;
      text-align: right;
    }
  `,
];
