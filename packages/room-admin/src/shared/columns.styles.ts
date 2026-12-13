import { css } from "lit";

/** A page's main section with a narrower one beside it, or under it where there is no room. */
export const ColumnsStyles = css`
  .columns {
    display: grid;
    grid-template-columns: minmax(0, 2fr) minmax(260px, 1fr);
    align-items: start;
    gap: 24px;
  }
  @media (max-width: 1099px) {
    .columns {
      grid-template-columns: minmax(0, 1fr);
      gap: 16px;
    }
  }
`;
