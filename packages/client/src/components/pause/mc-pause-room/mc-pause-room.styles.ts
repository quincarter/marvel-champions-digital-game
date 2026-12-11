import { css } from "lit";
import { BaseStyles, BlockStyles, PressSurfaceStyles } from "@mc/ui";
import { PauseTypeStyles } from "../shared/pause-type.styles.js";

export const McPauseRoomStyles = [
  BaseStyles,
  BlockStyles,
  PressSurfaceStyles,
  PauseTypeStyles,
  css`
    :host {
      display: flex;
      flex-direction: column;
      gap: 16px;
      color: var(--mc-text-ink);
    }
    :host([tone="ink"]) {
      color: var(--mc-text-paper);
    }
    section {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .note {
      margin: 0;
      font-family: var(--mc-font-body);
      font-size: 14px;
    }
    .note.busy {
      font-weight: 800;
    }
    .rows {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 8px;
    }
    .rows mc-button {
      min-height: 52px;
      --mc-button-size: 13px;
    }
    .confirm {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 10px 12px;
      border: 3px solid var(--mc-line-red);
    }
    .confirm .title {
      margin: 0;
      font-family: var(--mc-font-body);
      font-size: 15px;
      font-weight: 800;
    }
    .confirm .body {
      margin: 0;
      font-family: var(--mc-font-body);
      font-size: 14px;
      overflow-wrap: anywhere;
    }
    .answers {
      display: flex;
      gap: 8px;
    }
    .answers mc-button {
      flex: 1 1 0;
      height: 44px;
      --mc-button-size: 12px;
    }
  `,
];
