import { css } from "lit";

/** The row: start controls, the field (taking what is left), end controls; whatever sits under it goes in `below`. */
export const McSearchBarStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: var(--search-bar-below-gap, 6px);
    min-width: 0;
  }
  .bar {
    display: flex;
    align-items: var(--search-bar-align, stretch);
    gap: var(--search-bar-gap, 6px);
    min-width: 0;
  }
  :host([wrap]) .bar {
    flex-wrap: wrap;
  }
  .search {
    flex: 1 1 var(--search-bar-field-basis, 0%);
    min-width: 0;
    height: var(--search-bar-height, 44px);
  }
`;
