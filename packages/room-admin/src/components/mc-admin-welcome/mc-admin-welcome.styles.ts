import { css } from "lit";

export const McAdminWelcomeStyles = css`
  :host {
    display: block;
  }
  .label {
    margin-bottom: 6px;
    font-size: 14px;
    font-weight: 700;
    line-height: 1.4;
  }
  mc-text-field {
    --mc-field-focus: var(--mc-line-cost);
    height: 120px;
    background: var(--mc-fill-card);
  }
  mc-text-field[invalid] {
    --mc-field-line: var(--mc-line-red);
    --mc-field-focus: var(--mc-line-red);
  }
  p {
    margin: 6px 0 0;
    font-size: 14px;
    line-height: 1.45;
  }
  .help {
    opacity: 0.75;
  }
  .error {
    color: var(--mc-text-red);
    font-weight: 700;
  }
  .done {
    font-weight: 700;
  }
  .error:empty,
  .done:empty {
    display: none;
  }
  mc-button {
    --mc-button-size: 13px;
    display: block;
    width: 220px;
    max-width: 100%;
    height: 44px;
    margin-top: 16px;
  }
`;
