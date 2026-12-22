import { css } from "lit";
import { BaseStyles, BlockStyles, InkTextStyles, TextClipStyles } from "@mc/ui";
import { StatsTypeStyles } from "../shared/stats-type.styles.js";

export const McStatsHistogramStyles = [
  BaseStyles,
  BlockStyles,
  InkTextStyles,
  TextClipStyles,
  StatsTypeStyles,
  css`
    :host {
      display: contents;
    }
    /* The theme toggle floats at the top centre (a 20px tab on a phone, a 30px button from 600px,
       \`floatingThemeSlot\`): the popup starts below it instead of under it. */
    mc-dialog {
      padding-top: 26px;
    }
    @container mc-screen (min-width: 600px) {
      mc-dialog {
        padding-top: 42px;
      }
    }
    .rows {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin: 0;
      padding: 0;
      list-style: none;
      /* Room under the last row for the scroll fade, so the end of the list shows whole rows. */
      padding-bottom: 22px;
    }
    /* A fade over the foot of the scrolling body: a row it cuts reads as "scroll for more", never as a clipped row. */
    .fade {
      position: sticky;
      bottom: 0;
      height: 22px;
      margin-top: -22px;
      pointer-events: none;
      background: linear-gradient(to bottom, transparent, var(--mc-fill-paper));
    }
    .row {
      display: grid;
      grid-template-columns: 34px minmax(0, 1fr);
      gap: 10px;
      align-items: center;
    }
    .thumb {
      aspect-ratio: 63 / 88;
    }
    .main {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      column-gap: 10px;
      row-gap: 3px;
      min-width: 0;
    }
    .label {
      font-size: 14px;
      font-weight: 800;
      line-height: 1.2;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .value {
      font-size: 14px;
      font-weight: 800;
      line-height: 1.2;
      white-space: nowrap;
    }
    .track {
      grid-column: 1 / -1;
      height: 10px;
      border: 2px solid var(--mc-line-ink);
      background: var(--mc-fill-parchment);
    }
    .bar {
      height: 100%;
      min-width: 2px;
      width: calc(var(--ratio) * 100%);
      background: var(--mc-fill-ink);
    }
    .detail {
      grid-column: 1 / -1;
      font-size: 11px;
      line-height: 1.3;
      opacity: 0.75;
    }
    .footer {
      display: flex;
      justify-content: flex-end;
    }
  `,
];
