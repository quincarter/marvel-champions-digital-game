import { css } from "lit";

export const McAdminContentViewStyles = css`
  .stored {
    display: flex;
    flex-direction: column;
    gap: 24px;
    min-width: 0;
  }
  .error {
    margin: 0;
    color: var(--mc-text-red);
    font-weight: 700;
  }
  @media (max-width: 1099px) {
    .stored {
      gap: 16px;
    }
  }
`;
