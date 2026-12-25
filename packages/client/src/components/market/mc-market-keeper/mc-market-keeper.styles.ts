import { css } from "lit";

export const McMarketKeeperStyles = css`
  :host {
    display: flex;
    align-items: flex-start;
    gap: 14px;
    min-width: 0;
    --face: 52px;
    --bubble-size: var(--mc-small-12);
    --bubble-pad: 8px 12px;
  }
  :host([compact]) {
    --face: 36px;
    gap: 12px;
    --bubble-pad: 5px 10px;
  }
  :host([pop]) {
    --mc-bubble-pop: mc-bubble-pop 300ms ease-out both;
  }
  .face {
    flex: none;
    width: var(--face);
    height: var(--face);
    box-sizing: border-box;
    border: 3px solid var(--mc-line-ink);
    border-radius: 50%;
    overflow: hidden;
    background: var(--mc-fill-caution);
    animation: var(--mc-enter-portrait, none);
  }
  mc-page-crop,
  svg {
    display: block;
    width: 100%;
    height: 100%;
  }
  .hood {
    fill: var(--mc-fill-cost);
    stroke: var(--mc-line-ink-on-hue);
    stroke-width: 2;
  }
  .shade {
    fill: var(--mc-line-ink-on-hue);
  }
  .scarf {
    fill: var(--mc-fill-caution);
    stroke: var(--mc-line-ink-on-hue);
    stroke-width: 2;
  }
  .lens {
    fill: var(--mc-text-paper);
    stroke: var(--mc-fill-caution);
    stroke-width: 2;
  }
  /* The margin keeps the bubble's offset shadow inside a scroller. */
  .says {
    flex: 1 1 0;
    min-width: 0;
    margin: 0 6px 6px 0;
  }
  /*
   * A phone's row keeps room for two lines, or for the greeting where that runs longer (an unseen copy of it holds the
   * place), so a new line never moves the shelf under a finger.
   */
  :host([compact]) .says {
    display: grid;
    align-content: start;
    justify-items: start;
    min-height: calc(var(--bubble-size) * 2.8 + 16px);
  }
  :host([compact]) .says > * {
    grid-area: 1 / 1;
  }
  .sizer {
    visibility: hidden;
  }
  /* The man's head is 58% of the way across the picture below. */
  :host([at-picture]) {
    --bubble-tail-at: 58%;
  }
  :host([at-picture]) .says {
    margin-bottom: 0;
  }
  @media (prefers-reduced-motion: reduce) {
    :host([pop]) {
      --mc-bubble-pop: none;
    }
  }
`;
