import { css } from "lit";
import { BaseStyles, BlockStyles, PressSurfaceStyles } from "@mc/ui";

export const McCameoOptionStyles = [
  BaseStyles,
  BlockStyles,
  PressSurfaceStyles,
  css`
    :host {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 3px;
      padding: 4px 4px 6px;
      background: var(--mc-fill-card);
      color: var(--mc-text-ink);
      outline: 2px solid var(--mc-line-ink);
      outline-offset: -1px;
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
    }
    :host([selected]) {
      outline: 4px solid var(--mc-line-red);
      outline-offset: -2px;
    }
    mc-card-art {
      width: 100%;
      aspect-ratio: 5 / 7;
    }
    .name {
      font-family: var(--mc-font-display);
      letter-spacing: 1px;
      text-transform: uppercase;
      font-size: 13px;
      line-height: 1.1;
      overflow-wrap: anywhere;
    }
    .hero {
      font-size: var(--mc-small-11, 11px);
      line-height: 1.25;
      overflow-wrap: anywhere;
    }
    /* Said in words, so it never rests on colour. The ally stays pickable. */
    .need {
      font-size: var(--mc-small-11, 11px);
      line-height: 1.25;
      font-style: italic;
      font-weight: 700;
      overflow-wrap: anywhere;
    }
    .tick {
      position: absolute;
      top: 6px;
      right: 6px;
      width: 24px;
      height: 24px;
      display: grid;
      place-items: center;
      background: var(--mc-fill-paper);
      border: 2px solid var(--mc-line-ink);
      color: var(--mc-text-red);
      font-weight: 700;
    }
  `,
];
