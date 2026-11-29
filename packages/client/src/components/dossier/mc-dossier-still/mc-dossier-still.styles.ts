import { css } from "lit";

export const McDossierStillStyles = css`
  .box {
    margin-top: 8px;
  }
  .row {
    display: grid;
    grid-template-columns: 18px minmax(0, 1fr) auto;
    column-gap: 8px;
    row-gap: 2px;
    min-height: 48px;
    padding: 6px 10px;
  }
  .mark {
    font-size: 16px;
    opacity: 0.45;
  }
  .cite {
    opacity: 0.4;
    font-size: var(--mc-small-9);
    text-align: right;
  }
  .detail {
    grid-column: 2 / 4;
    font-size: var(--mc-small-10);
  }
  .legend {
    margin: 8px 0 0;
  }
`;
