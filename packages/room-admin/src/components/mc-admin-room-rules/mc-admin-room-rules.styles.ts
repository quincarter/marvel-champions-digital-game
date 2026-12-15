import { css } from "lit";

export const McAdminRoomRulesStyles = css`
  :host {
    display: block;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 16px;
  }
  .limit {
    margin-top: 16px;
  }
  .number {
    flex: none;
    width: 120px;
    height: 44px;
    --mc-field-focus: var(--mc-line-cost);
    background: var(--mc-fill-card);
  }
  .number[invalid] {
    --mc-field-line: var(--mc-line-red);
    --mc-field-focus: var(--mc-line-red);
  }
  .number.locked {
    background: var(--mc-fill-parchment);
    outline: 2px dashed var(--mc-line-ink);
  }
  .words {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .label {
    font-size: 16px;
    font-weight: 700;
    line-height: 1.3;
  }
  .detail {
    font-size: 14px;
    line-height: 1.45;
    opacity: 0.75;
  }
  /* The row is only the switch here: its words are beside it. */
  mc-switch-row {
    flex: none;
    --mc-small-9: 13px;
    cursor: pointer;
  }
  mc-switch-row:focus-visible {
    outline: 3px solid var(--mc-line-cost);
    outline-offset: 2px;
  }
  p {
    margin: 8px 0 0;
    font-size: 14px;
    line-height: 1.45;
  }
  mc-button {
    --mc-button-size: 13px;
    height: 44px;
    margin-top: 16px;
    display: block;
    width: 220px;
    max-width: 100%;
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
`;
