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
  .error:empty {
    display: none;
  }
  mc-button {
    --mc-button-size: 13px;
    height: 44px;
  }
`;
