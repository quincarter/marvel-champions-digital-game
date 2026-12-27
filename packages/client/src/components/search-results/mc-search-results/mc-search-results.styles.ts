import { css } from "lit";
import { BaseStyles, BlockStyles, PressSurfaceStyles, ScrollerStyles } from "@mc/ui";
import { PauseTypeStyles } from "../../pause/shared/pause-type.styles.js";
import { SearchLinkRowStyles } from "../search-link-row.styles.js";

export const McSearchResultsStyles = [
  BaseStyles,
  BlockStyles,
  PressSurfaceStyles,
  ScrollerStyles,
  PauseTypeStyles,
  SearchLinkRowStyles,
  css`
    :host {
      color: var(--mc-text-paper);
    }
    .note {
      margin: 14px 0 6px;
      font-size: var(--mc-small-12, 12px);
      line-height: 1.4;
      opacity: 0.8;
    }
    .heading {
      margin: 12px 0 2px;
      font-size: var(--mc-small-11, 11px);
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      opacity: 0.75;
    }
    .choice {
      padding: 8px 0 10px;
    }
    .choice-title {
      font-size: var(--mc-small-12, 12px);
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      opacity: 0.75;
    }
    .choice-detail {
      margin: 3px 0 8px;
      font-size: var(--mc-small-10, 10px);
      line-height: 1.3;
      opacity: 0.8;
    }
    /* On a paper page: ink words at the page's sizes. */
    :host([page]) {
      color: var(--mc-text-ink);
    }
    :host([page]) .note {
      font-size: 16px;
    }
    :host([page]) .heading {
      font-size: 14px;
      letter-spacing: 0.08em;
    }
    :host([page]) :is(.choice-title, .result-title) {
      font-size: 16px;
      font-weight: 800;
      letter-spacing: 0;
      text-transform: none;
      opacity: 1;
    }
    :host([page]) :is(.choice-detail, .result-detail, .place) {
      font-size: 14px;
      opacity: 0.85;
    }
  `,
];
