import { css } from "lit";
import { ThemeStyles } from "@mc/ui";
import { InspectHouseRuleStyles } from "../shared/inspect-house-rule.styles.js";
import { InspectPipsStyles } from "../shared/inspect-pips.styles.js";

export const McInspectCardStyles = [
  ThemeStyles,
  InspectPipsStyles,
  InspectHouseRuleStyles,
  css`
    :host {
      display: block;
      min-height: 0;
      color: var(--mc-text-ink);
    }
    .card {
      display: flex;
      flex-direction: column;
      height: 100%;
      min-height: 0;
      background: var(--mc-fill-paper);
      border: 5px solid var(--mc-line-ink);
      box-shadow: 14px 14px 0 rgb(0 0 0 / 0.5);
    }
    .head {
      display: flex;
      flex: none;
      min-height: 68px;
      border-bottom: 4px solid var(--mc-line-ink);
    }
    .cost {
      display: flex;
      flex: none;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      width: 62px;
      background: var(--mc-fill-red);
      color: var(--mc-text-paper);
      font-family: var(--mc-font-display);
    }
    .value {
      font-size: 44px;
      line-height: 1;
    }
    .cost[data-per-player="true"] .value {
      font-size: 30px;
    }
    .caption {
      font-family: var(--mc-font-body);
      font-size: 9px;
      font-weight: 800;
      letter-spacing: 0.1em;
      line-height: 1.1;
      text-align: center;
      text-transform: uppercase;
      white-space: pre-line;
    }
    .who {
      flex: 1 1 auto;
      min-width: 0;
      padding: 10px 14px 6px;
    }
    .name {
      margin: 0;
      font-family: var(--mc-font-display);
      font-weight: 400;
      font-size: 36px;
      line-height: 1.05;
      letter-spacing: 0.5px;
      text-transform: uppercase;
      overflow-wrap: anywhere;
    }
    .name span {
      display: block;
    }
    .type {
      margin: 2px 0 0;
      font-size: var(--mc-small-10, 10px);
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      opacity: 0.7;
    }
    .house-rule {
      --house-rule-gap: 4px;
    }
    .art {
      position: relative;
      flex: 1 1 0;
      min-height: 120px;
      padding: 0;
      margin: 0;
      display: grid;
      place-items: center;
      background: var(--mc-fill-parchment);
      border-bottom: 4px solid var(--mc-line-ink);
    }
    /* A scheme's landscape scan keeps its own shape (#1148); its words take the height it leaves. */
    :host([landscape]) .art {
      flex: none;
      min-height: 0;
      aspect-ratio: 1 / var(--art-aspect);
    }
    :host([landscape]) .text {
      flex: 1 1 auto;
      max-height: none;
    }
    .art mc-picture-tile {
      position: absolute;
      inset: 10px;
    }
    .missing {
      font-size: var(--mc-small-10, 10px);
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      opacity: 0.6;
    }
    .stats {
      flex: none;
      margin: 10px 14px 0;
      font-family: var(--mc-font-display);
      font-size: 18px;
      letter-spacing: 1px;
    }
    .text {
      flex: 0 1 auto;
      min-height: 0;
      max-height: 34%;
      /* A scroller sets its own panning: up and down only, so a sideways finger reaches the page's swipe (#1498). */
      /* Older WebKit drops a pan-y pinch-zoom it cannot read; pan-y alone still leaves the sideways move to the swipe. */
      touch-action: pan-y;
      touch-action: pan-y pinch-zoom;
      padding: 12px 14px 4px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .rules {
      margin: 0;
      font-size: var(--card-body, 14px);
      line-height: 1.45;
      white-space: pre-line;
    }
    .printed h4 {
      margin: 0 0 2px;
      font-size: var(--mc-small-9, 9px);
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      opacity: 0.6;
    }
    .printed p {
      margin: 0;
      font-size: 11px;
      line-height: 1.45;
      white-space: pre-line;
      opacity: 0.8;
    }
    .flavor {
      margin: 0;
      font-size: 11px;
      font-style: italic;
      line-height: 1.4;
      opacity: 0.65;
      white-space: pre-line;
    }
    .foot {
      flex: none;
      padding: 0 14px 10px;
      font-size: var(--mc-small-10, 10px);
      font-weight: 600;
      opacity: 0.7;
    }
    /* A short screen (a phone held sideways): the picture stands beside the words instead of over them. */
    @container mc-screen (max-height: 460px) {
      .card {
        display: grid;
        grid-template-columns: minmax(110px, 42%) minmax(0, 1fr);
        grid-template-rows: auto auto minmax(0, 1fr) auto;
      }
      .art {
        grid-column: 1;
        grid-row: 1 / -1;
        border-bottom: 0;
      }
      :host([landscape]) .art {
        aspect-ratio: auto;
      }
      .head,
      .stats,
      .text,
      .foot {
        grid-column: 2;
      }
      .head {
        grid-row: 1;
      }
      .stats {
        grid-row: 2;
      }
      .text {
        grid-row: 3;
        max-height: none;
      }
      .foot {
        grid-row: 4;
      }
      .name {
        font-size: 20px;
      }
    }
  `,
];
