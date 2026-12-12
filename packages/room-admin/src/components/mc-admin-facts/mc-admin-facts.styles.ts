import { css } from "lit";

export const McAdminFactsStyles = css`
  dl {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 10px 16px;
    margin: 0;
    font-size: 14px;
    line-height: 1.4;
  }
  dt {
    opacity: 0.75;
  }
  dd {
    margin: 0;
    text-align: right;
    font-weight: 700;
  }
`;
