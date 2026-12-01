import { css } from "lit";

export const McDecksListFiltersStyles = css`
  mc-search-bar {
    --search-bar-height: 28px;
    --search-bar-below-gap: 8px;
  }
  .filters {
    flex: none;
    width: 78px;
    height: 28px;
    /* 28px beside the 28px search field on the wide rail, not mc-button's 44px floor (#1120). */
    --mc-button-min-height: 28px;
  }
  @media (pointer: coarse), (max-width: 1279px) {
    mc-search-bar {
      --search-bar-height: 44px;
    }
    .filters {
      height: 44px;
    }
  }
`;
