import { css } from "lit";
import { OnlineBaseStyles } from "../shared/online-base.styles.js";

export const McOnlineLiveStyles = [
  OnlineBaseStyles,
  css`
    :host {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .ping {
      margin-top: -4px;
      font-family: var(--mc-font-body);
      font-weight: 700;
      font-size: 12px;
      opacity: 0.8;
    }
    .rows {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    mc-list-row {
      flex: none;
      min-height: 64px;
      --mc-badge-size: 48px;
      --mc-badge-fill: var(--mc-fill-ink);
      --mc-badge-radius: 0;
      --mc-row-detail-wrap: normal;
    }
    mc-chip {
      flex: none;
      width: 98px;
      --chip-height: 40px;
      --chip-size: 13px;
    }
    .search {
      --search-bar-below-gap: 0;
      /* A phone gives the field its own line, with Filters and Clear under it (#1598). */
      --search-bar-field-basis: 240px;
    }
    .control {
      width: auto;
      --chip-pad: 14px;
    }
    .groups {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .group {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px 10px;
    }
    .group-label,
    .note {
      font-family: var(--mc-font-body);
      font-weight: 700;
      font-size: 12px;
      opacity: 0.8;
    }
    .group-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .entry {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .entry[data-hidden] mc-list-row {
      opacity: 0.55;
    }
    .more {
      width: 44px;
      --chip-pad: 0;
    }
    .menu {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      padding-left: 12px;
    }
    .both {
      align-self: flex-start;
      width: auto;
      --chip-pad: 16px;
    }
  `,
];
