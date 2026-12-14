import { css } from "lit";

export const McAdminSwitchStyles = css`
  :host {
    display: block;
  }
  /* The row's words are small by design; on this page they are for reading, so each step up is a size larger. */
  mc-switch-row {
    --mc-small-12: 14px;
    --mc-small-9: 13px;
    cursor: pointer;
  }
  mc-switch-row[readonly] {
    cursor: default;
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
  .detail {
    margin-top: 10px;
  }
  .note,
  .locked {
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
  .done:empty,
  .locked:empty {
    display: none;
  }
`;
