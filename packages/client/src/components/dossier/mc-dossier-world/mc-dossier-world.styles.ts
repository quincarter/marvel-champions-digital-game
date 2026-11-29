import { css } from "lit";

export const McDossierWorldStyles = css`
  .box {
    margin-top: 8px;
  }
  .row {
    display: grid;
    grid-template-columns: 48px minmax(0, 1fr);
    column-gap: 12px;
    align-items: start;
    min-height: 44px;
    padding: 8px 12px;
  }
  .big {
    font-size: 24px;
  }
  .text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }
  .when {
    font-size: var(--mc-small-11);
  }
  .footer {
    margin: 8px 0 0;
  }
`;
