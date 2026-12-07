import { css } from "lit";
import { BaseStyles, BlockStyles, PressSurfaceStyles } from "@mc/ui";
import { BuilderTypeStyles } from "../shared/builder-type.styles.js";

export const McIdentityPickerStyles = [
  BaseStyles,
  BlockStyles,
  PressSurfaceStyles,
  BuilderTypeStyles,
  css`
    :host {
      display: flex;
      flex-direction: column;
      min-height: 0;
      gap: 0;
    }
    .finder {
      flex: none;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
      margin-bottom: 12px;
    }
    .finder:has(+ .reason) {
      margin-bottom: 4px;
    }
    mc-search-field {
      flex: 1 1 200px;
      min-width: 0;
      height: 44px;
    }
    .finder mc-button {
      flex: none;
      height: 44px;
    }
    .reason {
      flex: none;
      margin-bottom: 12px;
      font-size: var(--mc-small-10, 10px);
      line-height: 1.3;
      opacity: 0.6;
    }
    .grid {
      flex: 1 1 auto;
      min-height: 0;
      overflow-y: auto;
      overflow-x: clip;
      overscroll-behavior: contain;
      scrollbar-width: thin;
      scrollbar-gutter: stable;
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(var(--tile-min, 170px), 1fr));
      gap: 12px;
      align-content: start;
    }
    .empty {
      opacity: 0.5;
      font-size: 14px;
    }
  `,
];
