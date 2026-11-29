import { css } from "lit";

/** Deck Check's chips are small ones in the rail: the shared group takes their size from these properties. */
export const McDeckTypeFilterStyles = css`
  :host {
    display: block;
  }
  mc-filter-chips {
    --chip-height: 26px;
    --chip-min: 44px;
    --chip-size: var(--mc-small-9, 9px);
  }
`;
