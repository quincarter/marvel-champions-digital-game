import { css } from "lit";
import { BaseStyles, BlockStyles, InkTextStyles, TextClipStyles } from "@mc/ui";
import { StatsTypeStyles } from "../shared/stats-type.styles.js";

export const McStatsCardStyles = [
  BaseStyles,
  BlockStyles,
  InkTextStyles,
  TextClipStyles,
  StatsTypeStyles,
  css`
    /* The picture listens for the mouse (the card hover popover): its host is pointer-events: none by default. */
    mc-picture-tile {
      pointer-events: auto;
    }
    :host {
      display: block;
      width: var(--card-width, 118px);
      cursor: pointer;
      outline: none;
      user-select: none;
      -webkit-user-select: none;
      -webkit-touch-callout: none;
      -webkit-tap-highlight-color: transparent;
    }
    mc-picture-tile {
      display: block;
      aspect-ratio: 63 / 88;
    }
    .value {
      margin-top: 6px;
      font-size: 14px;
      font-weight: 800;
      line-height: 1.2;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .detail {
      font-size: 11px;
      line-height: 1.3;
      opacity: 0.75;
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      line-clamp: 2;
      overflow: hidden;
    }
  `,
];
