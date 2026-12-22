import { css } from "lit";

/** The row wraps: a wide screen has the field, the buttons and the chips; a narrow one the toggles, the buttons, then the field and the chip rail. */
export const McSeatsFiltersStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
  }
  mc-search-bar {
    --search-bar-gap: 8px;
    --search-bar-below-gap: 8px;
    --search-bar-align: center;
    --search-bar-field-basis: 220px;
  }
  .filters {
    flex: 0 0 auto;
    min-width: 120px;
    height: 44px;
    --mc-button-size: 12px;
  }
  mc-seats-buttons {
    flex: 0 1 auto;
  }
  @container mc-screen (max-width: 767px) {
    .filters {
      flex: 1 1 0;
      min-width: 0;
    }
    mc-seats-buttons {
      flex: 1 1 100%;
    }
  }
`;
