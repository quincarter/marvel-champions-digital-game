import { css } from "lit";

export const McProgressBarStyles = css`
  :host {
    display: block;
    height: var(--mc-progress-height, 10px);
    color: inherit;
  }
  /* The track is outlined in the words' colour, so it reads on an ink card and on a paper one. */
  .track {
    position: relative;
    height: 100%;
    border: var(--mc-progress-border, 1.5px) solid var(--mc-progress-line, currentColor);
  }
  .fill {
    position: absolute;
    top: var(--mc-progress-inset, 2px);
    bottom: var(--mc-progress-inset, 2px);
    left: var(--mc-progress-inset, 2px);
    width: calc((100% - 2 * var(--mc-progress-inset, 2px)) * var(--mc-progress, 0));
    min-width: 2px;
    background: var(--mc-progress-fill, var(--mc-fill-red));
  }
  :host([empty]) .fill {
    display: none;
  }
`;
