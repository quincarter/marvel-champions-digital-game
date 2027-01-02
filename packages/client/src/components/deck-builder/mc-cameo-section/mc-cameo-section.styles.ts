import { css } from "lit";
import { BaseStyles, BlockStyles, PressSurfaceStyles } from "@mc/ui";
import { BuilderTypeStyles } from "../shared/builder-type.styles.js";
import { OnDarkTextStyles } from "../shared/on-dark.styles.js";

export const McCameoSectionStyles = [
  BaseStyles,
  BlockStyles,
  PressSurfaceStyles,
  BuilderTypeStyles,
  OnDarkTextStyles,
  css`
    :host {
      display: block;
      margin-bottom: 4px;
    }
    .label {
      margin-bottom: 4px;
    }
    .row {
      display: flex;
      align-items: flex-start;
      gap: 8px;
    }
    .art {
      flex: none;
      width: 48px;
      aspect-ratio: 5 / 7;
      cursor: pointer;
    }
    mc-card-art {
      width: 100%;
      height: 100%;
    }
    .words {
      flex: 1 1 auto;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .name {
      font-family: var(--mc-font-display);
      letter-spacing: 1.5px;
      text-transform: uppercase;
      font-size: 15px;
      line-height: 1.1;
      overflow-wrap: anywhere;
    }
    .hero,
    .none {
      font-size: var(--mc-small-11, 11px);
      line-height: 1.3;
    }
    /* Said in words, so it never rests on colour; italic sets it apart from the hero's name. */
    .need {
      font-size: var(--mc-small-11, 11px);
      line-height: 1.3;
      font-style: italic;
      overflow-wrap: anywhere;
    }
    .buttons {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 4px;
    }
    mc-button {
      height: 36px;
      --mc-button-size: 12px;
    }
    .choose {
      flex: 1 1 96px;
      min-width: 0;
    }
    .clear {
      flex: 0 1 64px;
      min-width: 0;
    }
    .note {
      margin: 4px 0 0;
    }
  `,
];
