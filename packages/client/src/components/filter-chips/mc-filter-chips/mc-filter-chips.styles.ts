import { css } from "lit";

/** The chips' size is the caller's: `--chip-height` and `--chip-min` (the flex basis), `--chip-size` the label's size. */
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
    flex-wrap: wrap;
    gap: 6px;
  }
  mc-button {
    flex: 1 1 var(--chip-min, 64px);
    height: var(--chip-height, 44px);
    min-width: 0;
    --mc-button-size: var(--chip-size, var(--mc-small-9, 9px));
  }
`;
