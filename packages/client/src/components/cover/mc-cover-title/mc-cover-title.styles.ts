import { css } from "lit";

export const McCoverTitleStyles = css`
  :host {
    display: block;
    min-width: 0;
    --size: 96px;
    color: var(--mc-text-paper);
  }
  h1 {
    margin: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: var(--size);
    line-height: 0.86;
  }
  .line {
    display: block;
    white-space: nowrap;
    width: max-content;
  }
`;
