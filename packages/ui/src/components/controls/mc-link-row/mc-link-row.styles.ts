import { css } from "lit";
import { PageRowStyles } from "../../../shared/styles/page-row.styles.js";
import { PressBaseStyles } from "../../../shared/press/press.styles.js";

export const McLinkRowStyles = [
  PressBaseStyles,
  css`
    :host {
      min-width: 0;
    }
    .row {
      display: flex;
      align-items: center;
      gap: 14px;
      min-height: var(--row-height, 64px);
      padding: 10px 14px 10px 16px;
      background: var(--mc-fill-card);
      border: 1.5px solid var(--mc-line-ink);
    }
    :host([emphasis]) .row {
      border: 2.5px solid var(--mc-fill-caution);
    }
    :host([tone="ink"]) {
      color: var(--mc-text-paper);
    }
    :host([tone="ink"]) .row {
      background: var(--mc-fill-ink);
      border: 0;
      outline: 2.5px solid var(--mc-line-paper);
      outline-offset: -1.25px;
      gap: 8px;
      padding: 6px 12px;
      min-height: var(--row-height, 52px);
    }
    :host([tone="ink"]) .heading {
      font-size: var(--heading-size, 12px);
    }
    :host([tone="ink"]) .detail {
      margin-top: 0;
      font-size: 10px;
      line-height: 1.3;
    }
    :host([tone="flat"]) {
      color: var(--mc-text-paper);
    }
    :host([tone="flat"]) .row {
      background: none;
      border: 0;
      border-bottom: 1px solid color-mix(in srgb, var(--mc-line-paper) 25%, transparent);
      min-height: var(--row-height, 52px);
      padding: 6px 4px 6px 0;
      gap: 8px;
    }
    /* The page layer (PageRowStyles) draws the hairline and the room round the row. */
    :host([page]) .row {
      min-height: var(--row-height, 28px);
      padding: 0 4px 0 0;
      background: none;
      border: 0;
      outline: 0;
    }
    :host([compact]) .row {
      justify-content: center;
      min-height: var(--row-height, 44px);
      padding: 4px 3px;
      text-align: center;
    }
    :host([compact]) .heading {
      font-size: var(--heading-size, 11px);
      line-height: 1.15;
      overflow-wrap: anywhere;
    }
    :host([disabled]) {
      cursor: default;
    }
    :host([disabled]) .row {
      opacity: var(--mc-disabled-alpha, 0.5);
      border-style: dashed;
      outline-style: dashed;
    }
    .text {
      flex: 1;
      min-width: 0;
    }
    .heading {
      font-size: var(--heading-size, 15px);
      font-weight: 800;
      line-height: 1.25;
    }
    .detail {
      margin-top: 3px;
      font-size: 13px;
      line-height: 1.35;
      opacity: 0.75;
    }
    .chev {
      flex: none;
      font-family: var(--mc-font-display);
      font-size: 18px;
    }
    ::slotted([slot="trail"]) {
      flex: none;
    }
  `,
  PageRowStyles,
];
