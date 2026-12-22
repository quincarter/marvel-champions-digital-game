import { css } from "lit";

export const McAdminStorageStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 24px;
    min-width: 0;
  }
  .note {
    margin-top: 12px;
  }
  .rule {
    margin-top: 16px;
    padding-top: 16px;
    border-top: 1px solid var(--mc-line-ink);
  }
  .keep {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
  }
  .words {
    flex: 1 1 220px;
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
  .number {
    flex: none;
    width: 88px;
    height: 44px;
    --mc-field-focus: var(--mc-line-cost);
    background: var(--mc-fill-card);
  }
  .number[invalid] {
    --mc-field-line: var(--mc-line-red);
    --mc-field-focus: var(--mc-line-red);
  }
  mc-button {
    --mc-button-size: 13px;
    height: 44px;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin-top: 16px;
  }
  .done {
    margin: 0;
    font-size: 14px;
    font-weight: 700;
  }
  .error:not(:empty),
  .done:not(:empty) {
    margin-top: 8px;
  }
  .done:empty {
    display: none;
  }
  @media (max-width: 1099px) {
    :host {
      gap: 16px;
    }
  }
`;
