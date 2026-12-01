import { css } from "lit";

/**
 * One wrapping `mc-search-bar` row of controls (44px each). Everything in it is a flex item of the bar, so each control
 * takes its `order` and basis here: the chips take a full row of their own, or the rest of the toggle's row.
 */
export const McScenarioFiltersStyles = css`
  :host {
    display: block;
    min-width: 0;
  }
  mc-search-bar {
    --search-bar-gap: 8px;
    --search-bar-align: center;
  }
  .toggle {
    order: 1;
    flex: none;
  }
  mc-search-bar::part(search) {
    order: 4;
    flex: 1 0 100%;
  }
  .filters {
    order: 2;
    flex: 1 1 0;
    height: 44px;
    min-width: 0;
  }
  /* Folded with a box chosen: the box rides the Filters row. */
  .active {
    order: 3;
    flex: 0 1 auto;
    min-width: 0;
  }
  .chips {
    order: 3;
    flex: 1 0 100%;
    min-width: 0;
  }
  /* No Filters button: the chips ride the toggle's row as a rail. */
  .chips.inline {
    order: 2;
    flex: 1 1 0;
  }
  /* A wide screen: the field leads its row, with the hint and the Filters button at its end; the chips wrap under. */
  :host([wide]) mc-search-bar::part(search) {
    order: 1;
    flex: 1 1 0;
  }
  :host([wide]) .hint {
    order: 2;
    flex: none;
  }
  :host([wide]) .filters {
    order: 3;
    flex: 0 0 156px;
  }
  :host([wide]) .active {
    order: 4;
  }
  :host([wide]) .chips,
  :host([wide]) .chips.inline {
    order: 5;
    flex: 1 0 100%;
  }
`;
