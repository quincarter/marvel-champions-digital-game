import { css } from "lit";
import { ThemeStyles } from "@mc/ui";
import { InspectHouseRuleStyles } from "../shared/inspect-house-rule.styles.js";
import { InspectPipsStyles } from "../shared/inspect-pips.styles.js";

export const McInspectSheetStyles = [
  ThemeStyles,
  InspectPipsStyles,
  InspectHouseRuleStyles,
  css`
    :host {
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
      height: 100%;
      min-height: 0;
      pointer-events: none;
      color: var(--mc-text-paper);
    }
    .sheet {
      display: flex;
      flex-direction: column;
      min-height: 0;
      /* A strip of the table stays in view over it, as a way out. */
      max-height: calc(100% - 26px);
      background: var(--mc-fill-ink);
      border-radius: 14px 14px 0 0;
      overflow: hidden;
      pointer-events: auto;
    }
    .back {
      position: relative;
      flex: none;
      height: 44px;
      padding: 6px 10px;
      background: var(--mc-fill-paper);
      --mc-button-size: 12px;
    }
    .back mc-button {
      width: 100%;
      height: 100%;
    }
    .head {
      display: flex;
      flex: none;
      align-items: stretch;
      min-height: 54px;
      background: var(--mc-fill-paper);
      color: var(--mc-text-ink);
    }
    .cost {
      display: flex;
      flex: none;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      width: 46px;
      background: var(--mc-fill-red);
      color: var(--mc-text-paper);
      font-family: var(--mc-font-display);
    }
    .value {
      font-size: 34px;
      line-height: 1;
    }
    .cost[data-per-player="true"] .value {
      font-size: 26px;
    }
    .caption {
      font-family: var(--mc-font-body);
      font-size: 8px;
      font-weight: 800;
      line-height: 1.1;
      text-align: center;
      text-transform: uppercase;
      white-space: pre-line;
    }
    .who {
      flex: 1 1 auto;
      min-width: 0;
      padding: 7px 4px 6px 14px;
    }
    .name {
      margin: 0;
      font-family: var(--mc-font-display);
      font-weight: 400;
      font-size: 24px;
      line-height: 1.05;
      letter-spacing: 0.4px;
      text-transform: uppercase;
      overflow-wrap: anywhere;
    }
    .name span {
      display: block;
    }
    .type {
      margin: 1px 0 0;
      font-size: var(--mc-small-11, 11px);
      font-weight: 800;
      text-transform: lowercase;
    }
    .type::first-letter {
      text-transform: uppercase;
    }
    .house-rule {
      --house-rule-gap: 3px;
    }
    .position {
      display: flex;
      flex-wrap: wrap;
      gap: 0 8px;
      margin: 3px 0 0;
      font-size: var(--mc-small-10, 10px);
      font-weight: 700;
      opacity: 0.65;
    }
    .close-wrap {
      position: relative;
      flex: none;
      align-self: center;
      width: 48px;
      height: 44px;
      margin-right: 6px;
      --mc-button-size: 20px;
    }
    .close-wrap mc-button {
      width: 100%;
      height: 100%;
      color: var(--mc-text-ink);
    }
    .body {
      flex: 1 1 auto;
      min-height: 0;
      /* A scroller sets its own panning: up and down only, so a sideways finger reaches the page's swipe (#1498). */
      /* Older WebKit drops a pan-y pinch-zoom it cannot read; pan-y alone still leaves the sideways move to the swipe. */
      touch-action: pan-y;
      touch-action: pan-y pinch-zoom;
      padding: 14px 14px 16px;
      display: flex;
      flex-direction: column;
      gap: 14px;
      --mc-scrollbar-width: 4px;
    }
    .body > * {
      flex: none;
    }
    .top {
      display: flex;
      gap: 12px;
      align-items: flex-start;
    }
    :host([stacked]) .top {
      flex-direction: column;
      align-items: stretch;
    }
    .art {
      position: relative;
      flex: none;
      display: grid;
      place-items: center;
      width: clamp(108px, 37%, 190px);
      aspect-ratio: 1 / var(--art-aspect, 1.414);
      max-height: 290px;
    }
    .art[role="button"] {
      cursor: pointer;
    }
    :host([stacked]) .art {
      width: 100%;
      max-height: none;
    }
    .art mc-picture-tile {
      position: absolute;
      inset: 0;
      pointer-events: none;
      background: none;
    }
    .missing {
      font-size: var(--mc-small-10, 10px);
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      opacity: 0.6;
    }
    .col {
      flex: 1 1 auto;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .stats {
      margin: 0;
      font-family: var(--mc-font-display);
      font-size: 18px;
      letter-spacing: 1px;
    }
    .rules {
      margin: 0;
      font-size: var(--sheet-body, 14px);
      line-height: 1.4;
      white-space: pre-line;
      overflow-wrap: anywhere;
    }
    .errata {
      margin: 4px 0 0;
      font-size: var(--mc-small-9, 9px);
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      opacity: 0.6;
    }
    .printed {
      margin: 0;
      font-size: 12px;
      line-height: 1.4;
      white-space: pre-line;
      opacity: 0.8;
    }
    .flavor {
      margin: 0;
      font-size: 11px;
      font-style: italic;
      opacity: 0.7;
      white-space: pre-line;
    }
    .set {
      margin: 0;
      font-size: var(--mc-small-10, 10px);
      font-weight: 600;
      opacity: 0.65;
    }
    .foot {
      flex: none;
      display: flex;
      flex-direction: column;
      gap: 7px;
      padding: 9px 12px 13px;
      border-top: 2px solid color-mix(in srgb, var(--mc-line-paper) 25%, transparent);
      --inspect-button: 52px;
    }
    .side {
      position: relative;
      height: 44px;
      --mc-button-size: 12px;
    }
    .side mc-button {
      width: 100%;
      height: 100%;
    }
    .row {
      display: flex;
      align-items: stretch;
      gap: 8px;
    }
    .row mc-inspect-actions {
      flex: 1 1 auto;
      min-width: 0;
    }
    .arrow {
      flex: none;
      width: 50px;
      min-height: var(--inspect-button);
      --mc-button-size: 24px;
    }
    @container mc-screen (max-height: 460px) {
      .sheet {
        max-height: 100%;
        border-radius: 0;
      }
      .head {
        min-height: 44px;
      }
      .foot {
        padding: 6px 10px 8px;
        --inspect-button: 44px;
      }
    }
  `,
];
