import { css } from "lit";

export const McAdminDialogStyles = css`
  :host {
    position: fixed;
    inset: 0;
    z-index: 10;
    /* What the dialog's small-screen rules ask (@container mc-screen): this box fills the window. */
    container: mc-screen / size;
  }
  mc-dialog {
    --dialog-pad: 20px;
  }
  .body {
    display: flex;
    flex-direction: column;
    gap: 12px;
    /* The rows' focus rings, inside the part that scrolls. */
    padding: 4px;
  }
  p {
    margin: 0;
    font-size: 16px;
    line-height: 1.45;
  }
  mc-check-row {
    --mc-check-row-height: 48px;
    cursor: pointer;
  }
  mc-check-row:focus-visible {
    outline: 3px solid var(--mc-line-cost);
    outline-offset: 1px;
  }
  .others,
  .error {
    font-size: 14px;
    font-weight: 700;
  }
  .error {
    color: var(--mc-text-red);
  }
  .others:empty,
  .error:empty {
    display: none;
  }
  .actions {
    display: flex;
    flex-wrap: wrap-reverse;
    gap: 8px;
  }
  mc-button {
    --mc-button-size: 13px;
    flex: 1 1 160px;
    height: 44px;
  }
`;
