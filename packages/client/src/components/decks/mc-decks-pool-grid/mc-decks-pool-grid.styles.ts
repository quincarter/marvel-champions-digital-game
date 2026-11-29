import { css } from "lit";

/** The scrolling, measuring and windowing are `mc-measured-list`'s: this only gives it the pane's height. */
export const McDecksPoolGridStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    height: 100%;
    min-height: 0;
  }
  mc-measured-list {
    flex: 1 1 auto;
    min-height: 0;
  }
`;
