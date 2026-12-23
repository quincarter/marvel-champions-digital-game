import { css } from "lit";

export const McAccountAddMethodStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
    max-width: 440px;
    padding: 12px;
    background: var(--mc-fill-parchment);
    border: 2px solid var(--mc-line-ink);
    border-radius: var(--mc-radius);
  }
  h3 {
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
  .label,
  .error {
    font-weight: 700;
  }
  .error {
    color: var(--mc-fill-red-deep);
  }
  mc-button {
    --mc-button-min-height: 44px;
    --mc-button-size: 14px;
    width: 100%;
  }
  mc-text-field {
    height: 52px;
    min-width: 0;
  }
`;
