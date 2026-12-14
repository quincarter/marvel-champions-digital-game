import { css } from "lit";

/** Two stacks side by side from a wide page: how players get in, and who can find it. One stack under it. */
export const McAdminNetworkViewStyles = css`
  .stack {
    display: flex;
    flex-direction: column;
    gap: 24px;
    min-width: 0;
  }
  .stack > * {
    min-width: 0;
  }
  .rule {
    margin: 0;
    padding-top: 16px;
    border-top: 1px solid var(--mc-line-ink);
  }
  dl {
    margin: 0;
  }
  dt {
    font-size: 14px;
    font-weight: 700;
  }
  dd {
    margin: 2px 0 14px;
    font-size: 14px;
    line-height: 1.45;
  }
  dd:last-child {
    margin-bottom: 0;
  }
  @media (max-width: 1099px) {
    .stack {
      gap: 16px;
    }
  }
`;
