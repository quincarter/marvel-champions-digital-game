import { css } from "lit";

/**
 * The chips' size is the caller's: `--chip-height` and `--chip-min` (the flex basis), `--chip-grow` (1), `--chip-size` the
 * label's size, `--chips-wrap` (wrap: nowrap puts them on one row). A chip is `::part(chip)` for anything else.
 */
export const McFilterChipsStyles = css`
  :host {
    display: block;
  }
  .heading {
    margin-bottom: var(--heading-gap, 7px);
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.6;
    line-height: 1.2;
  }
  .chips {
    display: flex;
    flex-wrap: var(--chips-wrap, wrap);
    gap: 6px;
  }
  mc-button {
    flex: var(--chip-grow, 1) 1 var(--chip-min, 64px);
    height: var(--chip-height, 44px);
    /* A chip is as tall as its row says (a compact rail's 26px included): its floor is its own height, not the 44px of a lone button. */
    --mc-button-min-height: var(--chip-height, 44px);
    min-width: 0;
    --mc-button-size: var(--chip-size, var(--mc-small-9, 9px));
  }
`;
