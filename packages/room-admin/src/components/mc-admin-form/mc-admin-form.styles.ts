import { css } from "lit";

export const McAdminFormStyles = css`
  .form {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }
  .error {
    margin: 0;
    color: var(--mc-text-red);
    font-size: 14px;
    font-weight: 700;
    line-height: 1.45;
  }
  .error:empty,
  .done:empty {
    display: none;
  }
  .done {
    margin: 0;
    font-size: 14px;
    font-weight: 700;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  mc-button {
    --mc-button-size: 13px;
    flex: 1 1 140px;
    height: 44px;
  }
`;
