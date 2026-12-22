import { css } from "lit";

/** The finger-sized targets: a touch pointer, or a screen narrower than a desktop's. */
const touchSizes = css`
  .search {
    height: 44px;
  }
`;

export const McDecksCardsStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 10px;
    height: 100%;
    min-height: 0;
  }
  .head,
  .below,
  .search {
    flex: none;
  }
  .head {
    flex-wrap: wrap;
  }
  .beside {
    flex: none;
    justify-content: flex-end;
  }
  .fold {
    flex: none;
    width: 124px;
    height: 44px;
  }
  .search {
    height: 28px;
  }
  .grid {
    flex: 1;
    height: auto;
    min-height: 120px;
  }
  .empty {
    flex: none;
  }
  @media (pointer: coarse) {
    ${touchSizes}
  }
  @container mc-screen (max-width: 1279px) {
    ${touchSizes}
  }
`;
