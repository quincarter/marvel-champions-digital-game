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
      color: var(--mc-text-ink);
    }
    .sheet {
      display: flex;
      flex-direction: column;
      min-height: 0;
      max-height: 78%;
      background: var(--mc-fill-paper);
      border: 4px solid var(--mc-line-paper);
      pointer-events: auto;
    }
    :host([stacked]) .sheet {
      max-height: 92%;
    }
    :host([expanded]) .sheet {
      height: 100%;
      max-height: 100%;
    }
    .handle {
      display: grid;
      place-items: center;
      flex: none;
      height: 18px;
    }
    .back {
      position: relative;
      flex: none;
      height: 44px;
      margin: 6px 10px 6px;
      --mc-button-size: 12px;
    }
    .back mc-button {
      width: 100%;
      height: 100%;
    }
    .steps {
      flex: none;
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 2px;
      padding: 6px 10px 8px;
    }
    .steps mc-stepper {
      --arrow-width: 56px;
    }
    .swipe {
      margin: 0;
      text-align: center;
      font-size: var(--mc-small-10, 10px);
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      opacity: 0.6;
    }
    .pill {
      width: 44px;
      height: 4px;
      background: color-mix(in srgb, var(--mc-fill-ink) 35%, transparent);
    }
    .body {
      flex: 1 1 auto;
      min-height: 0;
      /* A scroller sets its own panning: up and down only, so a sideways finger reaches the page's swipe (#1498). */
      /* Older WebKit drops a pan-y pinch-zoom it cannot read; pan-y alone still leaves the sideways move to the swipe. */
      touch-action: pan-y;
      touch-action: pan-y pinch-zoom;
      padding: 0 14px 12px;
      display: flex;
      flex-direction: column;
      gap: 11px;
    }
    .top {
      display: flex;
      gap: 11px;
    }
    :host([stacked]) .top {
      flex-direction: column;
    }
    .art {
      position: relative;
      flex: none;
      display: grid;
      place-items: center;
      width: 116px;
      aspect-ratio: 1 / var(--art-aspect, 1.414);
      max-height: 164px;
      background: var(--mc-fill-parchment);
      border: 4px solid var(--mc-line-ink);
    }
    :host([stacked]) .art {
      width: 100%;
      max-height: none;
    }
    .art mc-picture-tile {
      position: absolute;
      inset: 0;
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
      gap: 7px;
    }
    .name {
      margin: 0;
      font-family: var(--mc-font-display);
      font-weight: 400;
      font-size: 26px;
      line-height: 1.05;
      letter-spacing: 0.4px;
      text-transform: uppercase;
      overflow-wrap: anywhere;
    }
    .name span {
      display: block;
    }
    .type {
      margin: -4px 0 0;
      font-size: var(--mc-small-10, 10px);
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      opacity: 0.7;
    }
    .stats {
      margin: 0;
      font-family: var(--mc-font-display);
      font-size: 18px;
      letter-spacing: 1px;
    }
    .rules {
      margin: 0;
      font-size: var(--sheet-body, 13px);
      line-height: 1.4;
      white-space: pre-line;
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
      font-size: 11px;
      line-height: 1.4;
      white-space: pre-line;
      opacity: 0.8;
    }
    .flavor {
      margin: 0;
      font-size: 11px;
      font-style: italic;
      opacity: 0.65;
      white-space: pre-line;
    }
    .foot {
      flex: none;
      display: flex;
      flex-direction: column;
      gap: 7px;
      padding: 9px 12px 13px;
      background: var(--mc-fill-ink);
      color: var(--mc-text-paper);
      --inspect-button: 48px;
    }
    .quiet {
      display: grid;
      grid-auto-flow: column;
      grid-auto-columns: minmax(0, 1fr);
      gap: 6px;
      height: 44px;
      --mc-button-size: 11px;
    }
    .glyphed {
      position: relative;
      min-width: 0;
    }
    .glyphed mc-button,
    .quiet > mc-button {
      width: 100%;
      height: 100%;
    }
  `,
];
