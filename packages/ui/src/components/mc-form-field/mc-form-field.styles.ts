import { css } from "lit";

export const McFormFieldStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }
  .label {
    font-size: 14px;
    font-weight: 700;
    line-height: 1.4;
  }
  mc-text-field {
    --mc-field-focus: var(--mc-line-cost);
    height: 44px;
    background: var(--mc-fill-card);
  }
  /* Red is the refused field's, whether or not the caret is in it. */
  mc-text-field[invalid] {
    --mc-field-line: var(--mc-line-red);
    --mc-field-focus: var(--mc-line-red);
  }
  :host([locked]) mc-text-field {
    background: var(--mc-fill-parchment);
    outline: 2px dashed var(--mc-line-ink);
  }
  .note {
    font-size: 13px;
    line-height: 1.45;
    opacity: 0.75;
  }
  .error {
    color: var(--mc-text-red);
    font-weight: 700;
    opacity: 1;
  }
`;
