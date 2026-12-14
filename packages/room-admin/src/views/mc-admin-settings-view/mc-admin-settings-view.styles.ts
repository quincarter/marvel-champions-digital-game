import { css } from "lit";

export const McAdminSettingsViewStyles = css`
  .stack {
    display: flex;
    flex-direction: column;
    gap: 24px;
    min-width: 0;
  }
  .stack > * {
    min-width: 0;
  }
  @media (max-width: 1099px) {
    .stack {
      gap: 16px;
    }
  }
  .note {
    margin: 0;
    font-size: 14px;
    line-height: 1.45;
  }
  .note a {
    margin-left: 4px;
  }
`;
