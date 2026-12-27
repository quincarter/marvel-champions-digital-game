import { PageRowStyles } from "@mc/ui";
import { css } from "lit";

export const McSettingsResolutionStyles = [
  css`
    :host {
      position: relative;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 16px;
    }
    .text {
      flex: 1 1 240px;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .controls {
      flex: 1 1 320px;
      display: flex;
      gap: 8px;
    }
    .field {
      flex: 1;
      height: 44px;
    }
    .apply {
      flex: none;
      width: 96px;
      height: 44px;
    }
    .backdrop {
      position: fixed;
      inset: 0;
      z-index: 4;
    }
    .list {
      position: absolute;
      z-index: 5;
      right: 0;
      top: 100%;
      width: min(100%, 320px);
      max-height: 292px;
      overflow-y: auto;
      overscroll-behavior: contain;
      margin-top: 2px;
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: 2px;
      background: var(--mc-fill-paper);
      outline: 2px solid var(--mc-line-ink);
    }
    .list mc-hint-button {
      flex: none;
      height: 36px;
    }
  `,
  PageRowStyles,
];
