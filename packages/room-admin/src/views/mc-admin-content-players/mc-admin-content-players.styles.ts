import { css } from "lit";

export const McAdminContentPlayersStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 24px;
    min-width: 0;
  }
  @media (max-width: 1099px) {
    :host {
      gap: 16px;
    }
  }
`;
