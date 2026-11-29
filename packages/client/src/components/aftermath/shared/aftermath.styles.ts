import { css } from "lit";

/** The type every Aftermath element shares: paper words on the ink ground, tracked capitals, the body face and Bangers. */
export const AftermathTextStyles = css`
  :host {
    display: block;
    min-width: 0;
    box-sizing: border-box;
    font-family: var(--mc-font-body);
    color: var(--mc-text-paper);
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
    font-size: var(--mc-small-11);
    letter-spacing: 1.2px;
    line-height: 1.25;
    text-transform: uppercase;
    opacity: 0.7;
  }
  .body {
    font-size: var(--mc-small-12);
    line-height: 1.35;
  }
`;
