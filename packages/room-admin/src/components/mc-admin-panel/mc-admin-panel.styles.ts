import { css } from "lit";

export const McAdminPanelStyles = css`
  section {
    display: flex;
    flex-direction: column;
    gap: 16px;
    min-width: 0;
    padding: 20px;
    background: var(--mc-fill-card);
    border: var(--mc-border-width, 2px) solid var(--mc-line-ink);
  }
  @media (max-width: 899px) {
    section {
      gap: 12px;
      padding: 16px;
    }
  }
`;
