import { css } from "lit";
import { BaseStyles, BlockStyles, InkTextStyles, TextClipStyles } from "@mc/ui";
import { StatsTypeStyles } from "../shared/stats-type.styles.js";

export const McStatsAspectStampsStyles = [
  BaseStyles,
  BlockStyles,
  InkTextStyles,
  TextClipStyles,
  StatsTypeStyles,
  css`
    :host {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 18px;
      padding: 6px 0;
    }
    .caption {
      margin-right: 4px;
    }
    .entry {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }
    .stamp {
      padding: 5px 8px;
      background: var(--stamp-fill);
      color: var(--stamp-ink);
      border: 2px solid var(--mc-line-ink);
      font-size: var(--mc-small-11, 11px);
      font-weight: 800;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      white-space: nowrap;
    }
    .detail {
      font-size: 12px;
      opacity: 0.85;
    }
    /* One aspect to a line on a narrow screen. */
    @container stats (max-width: 600px) {
      :host {
        flex-direction: column;
        align-items: flex-start;
      }
    }
  `,
];
