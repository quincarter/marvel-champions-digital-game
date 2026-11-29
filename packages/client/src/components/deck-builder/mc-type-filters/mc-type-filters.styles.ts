import { css } from "lit";

/** The builder's chips are the tall ones: the shared group takes their size from these properties. */
export const McTypeFiltersStyles = css`
  :host {
    display: block;
  }
  mc-filter-chips {
    --chip-height: 44px;
    --chip-min: 64px;
    --heading-gap: 6px;
  }
`;
