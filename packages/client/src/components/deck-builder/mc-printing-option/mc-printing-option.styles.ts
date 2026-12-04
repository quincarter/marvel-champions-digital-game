import { css } from "lit";
import { BaseStyles, BlockStyles, PressSurfaceStyles } from "@mc/ui";
import { BuilderTypeStyles } from "../shared/builder-type.styles.js";

export const McPrintingOptionStyles = [
  BaseStyles,
  BlockStyles,
  PressSurfaceStyles,
  BuilderTypeStyles,
  css`
    :host {
      display: flex;
      align-items: center;
      gap: 10px;
      min-height: 64px;
      padding: 4px 8px 4px 4px;
      background: var(--mc-fill-card);
      outline: 2px solid var(--mc-line-ink);
      outline-offset: -1px;
    }
    :host([selected]) {
      outline-width: 4px;
      outline-offset: -2px;
    }
    :host([disabled]) {
      opacity: 0.55;
    }
    mc-card-art {
      flex: none;
      width: 84px;
      aspect-ratio: 1.5;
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
      letter-spacing: 2px;
      text-transform: uppercase;
      font-size: 16px;
      line-height: 1.1;
      overflow-wrap: anywhere;
    }
    .stats,
    .traits {
      font-size: var(--mc-small-11, 11px);
      line-height: 1.3;
    }
    .traits {
      opacity: 0.75;
    }
    .tick {
      flex: none;
      font-weight: 700;
      font-size: 18px;
      color: var(--mc-text-red);
    }
  `,
];
