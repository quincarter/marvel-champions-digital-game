import { css } from "lit";

export const McReplayMenuStyles = css`
  :host {
    display: block;
    position: absolute;
    inset: 0;
  }
  .group {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    /* The buttons' borders stand half outside them. */
    padding: 2px;
  }
  .group + .group {
    margin-top: 10px;
    padding-top: 12px;
    border-top: 2px solid color-mix(in srgb, var(--mc-line-ink) 35%, transparent);
  }
  mc-button {
    height: 48px;
    --mc-button-size: 12px;
  }
  /* An odd one out takes the whole last row. */
  .group mc-button:last-child:nth-child(odd) {
    grid-column: 1 / -1;
  }
`;
