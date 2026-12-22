import { css } from "lit";
import { BaseStyles, BlockStyles, InkTextStyles, TextClipStyles } from "@mc/ui";
import { StatsTypeStyles } from "../shared/stats-type.styles.js";

export const McStatsListStyles = [
  BaseStyles,
  BlockStyles,
  InkTextStyles,
  TextClipStyles,
  StatsTypeStyles,
  css`
    :host {
      display: block;
      min-height: 0;
      min-width: 0;
      container: stats / inline-size;
    }
    /* The list scrolls natively; each tab keeps its own place. */
    .scroller {
      height: 100%;
      overflow-y: auto;
      overflow-x: clip;
      overscroll-behavior: contain;
      -webkit-overflow-scrolling: touch;
      padding: 0 8px 12px 0;
      outline: none;
      scrollbar-width: thin;
      scrollbar-color: color-mix(in srgb, var(--mc-fill-ink) 60%, transparent)
        color-mix(in srgb, var(--mc-fill-ink) 12%, transparent);
    }
    .blocks {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    mc-section-heading {
      margin-top: 8px;
    }
    .strip {
      display: flex;
      flex-wrap: wrap;
      gap: 14px 12px;
      padding-bottom: 6px;
    }
    .strip.tiles {
      gap: 8px;
    }
    mc-stats-card {
      --card-width: 118px;
    }
    /* A tap target of 44px, not the hugging chip's 12px. */
    .more {
      align-self: flex-start;
      min-height: 44px;
      --mc-button-min-height: 44px;
    }
    mc-stats-matchup-tile {
      --tile-width: 112px;
    }
    @container (max-width: 520px) {
      mc-stats-card {
        --card-width: 100px;
      }
      mc-stats-matchup-tile {
        --tile-width: 82px;
      }
    }
  `,
];
