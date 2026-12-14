import { css } from "lit";

export const McAdminBrandingStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }
  mc-admin-picture + mc-admin-picture {
    padding-top: 20px;
    border-top: 1px solid var(--mc-line-ink);
  }
  p {
    margin: 0;
    font-size: 14px;
    line-height: 1.45;
    opacity: 0.85;
  }
`;
