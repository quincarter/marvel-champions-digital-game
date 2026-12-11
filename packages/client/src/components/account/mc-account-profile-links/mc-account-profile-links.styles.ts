import { css } from "lit";

export const McAccountProfileLinksStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
    max-width: 640px;
  }
  h2 {
    margin: 0;
    font-family: var(--mc-font-display);
    font-size: 24px;
    letter-spacing: 0.04em;
  }
  .links {
    display: flex;
    flex-direction: column;
    gap: 8px;
    max-width: 440px;
  }
  mc-button {
    --mc-button-min-height: 44px;
    --mc-button-size: 14px;
  }
`;
