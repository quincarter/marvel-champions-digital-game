import { css } from "lit";

export const McTrophyFiltersStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .bar,
  .chips {
    display: flex;
    gap: 6px;
  }
  .bar mc-hint-button {
    height: 44px;
    --mc-button-size: 12px;
  }
  .toggle {
    flex: 1 1 0;
    min-width: 0;
  }
  .expand {
    flex: 0 0 min(160px, 40%);
  }
  /* The sorts, the directions and Hide earned share lines, each chip as wide as its whole word, wrapping onto the next line. */
  .chiprow {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  mc-filter-chips {
    flex: 0 1 auto;
    max-width: 100%;
    --chip-height: 44px;
    --chip-size: 14px;
    --chip-min: auto;
    --chip-grow: 0;
  }
  mc-filter-chips::part(chip) {
    min-width: 44px;
  }
`;
