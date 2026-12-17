import { css } from "lit";

/** The flow covers the whole window over the Title, above Phaser's canvas and the page outlet. */
export const McMediaSetupPageStyles = css`
  :host {
    position: fixed;
    inset: 0;
    z-index: 1000;
    display: block;
    background: var(--mc-fill-paper);
  }
`;
