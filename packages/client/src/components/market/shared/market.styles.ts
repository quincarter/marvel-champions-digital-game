import { css } from "lit";

/** The type every Market element shares, from the panel layer's design tokens: tracked capitals, the body face, the row title and Bangers. */
export const MarketTextStyles = css`
  :host {
    display: block;
    min-width: 0;
    box-sizing: border-box;
    font-family: var(--mc-font-body);
    color: var(--mc-text-ink);
  }
  *,
  *::before,
  *::after {
    box-sizing: inherit;
  }
  .display {
    font-family: var(--mc-font-display);
    font-weight: 400;
    letter-spacing: 1px;
    line-height: 0.95;
    text-transform: uppercase;
  }
  .label {
    font-weight: 800;
    font-size: var(--mc-small-10);
    letter-spacing: 1.2px;
    line-height: 1.2;
    text-transform: uppercase;
    opacity: 0.7;
  }
  .row-title {
    font-weight: 800;
    font-size: 15px;
    line-height: 1.15;
  }
  .body {
    font-size: var(--mc-small-12);
    line-height: 1.35;
    opacity: 0.7;
  }
`;

/** A framed paper box: the 2px ink frame the design draws round a card, a prompt or a receipt. */
export const MarketBoxStyles = css`
  .box {
    background: var(--mc-fill-card);
    border: 2px solid var(--mc-line-ink);
  }
`;
