import { BaseStyles } from "@mc/ui";
import { css } from "lit";

export const McPlaymatOptionsStyles = [
  BaseStyles,
  css`
    :host {
      display: block;
      color: var(--mc-text-ink);
      font-family: var(--mc-font-body);
    }
    section {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding-top: 14px;
    }
    h3 {
      margin: 0 4px;
      font-family: var(--mc-font-display);
      font-weight: 400;
      font-size: 25px;
      line-height: 1.1;
    }
    .switch {
      padding: 0 4px;
    }
    /* Under its shelf, and held at the foot of the screen while that is further down than the tile pressed. */
    .lock {
      position: sticky;
      bottom: 0;
      z-index: 1;
      margin: -6px 4px 0;
      padding: 8px 10px;
      border: 3px solid var(--mc-line-ink);
      background: var(--mc-fill-card);
      font-size: 14px;
      font-weight: 700;
      line-height: 1.35;
    }
    .lock:empty {
      position: static;
      margin-top: -12px;
      padding: 0;
      border: 0;
    }
    mc-volume-slider {
      padding: 0 4px;
      color: var(--mc-text-ink);
      --mc-volume-step-width: 44px;
    }
  `,
];
