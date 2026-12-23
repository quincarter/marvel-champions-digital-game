import { css } from "lit";

export const McAccountMovePanelStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
    max-width: 440px;
  }
  h2 {
    margin: 0;
    font-family: var(--mc-font-display);
    font-size: 20px;
    letter-spacing: 0.04em;
  }
  p {
    margin: 0;
    font-size: 14px;
    line-height: 1.4;
    overflow-wrap: anywhere;
  }
  .status:empty {
    display: none;
  }
  .status[data-tone="error"] {
    font-weight: 700;
    color: var(--mc-fill-red-deep);
  }
  mc-button {
    --mc-button-min-height: 44px;
    --mc-button-size: 14px;
    width: 100%;
  }
`;
