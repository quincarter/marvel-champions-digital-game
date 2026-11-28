import { css } from "lit";

/** Equal columns, one per child; `stacked` puts them in one column instead. */
export const McButtonRowStyles = css`
  :host {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(0, 1fr);
    gap: var(--button-row-gap, 8px);
    min-width: 0;
    height: var(--button-row-height, auto);
  }
  :host([stacked]) {
    grid-auto-flow: row;
    grid-auto-columns: auto;
  }
  ::slotted(*) {
    min-width: 0;
  }
`;
