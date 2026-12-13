import { css } from "lit";

export const McAdminRoomViewStyles = css`
  .main,
  .beside {
    display: flex;
    flex-direction: column;
    gap: 24px;
    min-width: 0;
  }
  mc-button {
    --mc-button-size: 13px;
    height: 44px;
  }
  @media (max-width: 1099px) {
    .main,
    .beside {
      gap: 16px;
    }
  }
`;
