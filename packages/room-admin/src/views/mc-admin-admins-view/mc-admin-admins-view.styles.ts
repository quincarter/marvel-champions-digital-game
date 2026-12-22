import { css } from "lit";

export const McAdminAdminsViewStyles = css`
  .add {
    --mc-button-size: 13px;
    height: 44px;
  }
  .cards {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 400px), 1fr));
    align-items: start;
    gap: 24px;
  }
  .done {
    margin: 0;
    font-size: 14px;
    font-weight: 700;
  }
  .done:empty {
    display: none;
  }
  @media (max-width: 899px) {
    .cards {
      gap: 16px;
    }
  }
`;
