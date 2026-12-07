import { css } from "lit";
import { BaseStyles, BlockStyles, PressSurfaceStyles } from "@mc/ui";
import { BuilderTypeStyles } from "../shared/builder-type.styles.js";

export const McShowTogglesStyles = [
  BaseStyles,
  BlockStyles,
  PressSurfaceStyles,
  BuilderTypeStyles,
  css`
    .chips {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(0, 1fr));
      gap: 6px;
    }
    mc-button {
      height: 44px;
      min-width: 0;
    }
    /* Inline (the desktop's pool column): a "show" word, two chips and the card count share one row. */
    :host([inline]) .row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }
    :host([inline]) .label {
      margin: 0;
      width: 48px;
      flex: none;
    }
    :host([inline]) .chips {
      display: flex;
    }
    :host([inline]) mc-button {
      width: 130px;
    }
    /* Why a chip is dimmed: visible text, so a touch player (no tooltip) can read it. */
    .reason {
      margin-top: 6px;
      font-size: var(--mc-small-10, 10px);
      line-height: 1.3;
      opacity: 0.6;
      overflow-wrap: anywhere;
    }
    .count {
      margin-left: auto;
      font-size: var(--mc-small-10, 10px);
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      opacity: 0.5;
    }
  `,
];
