import { css } from "lit";

/** The scrolling and the windowing are `mc-windowed-list`'s: this only gives it the pane's height. */
export const McDecksPoolGridStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    height: 100%;
    min-height: 0;
  }
  mc-windowed-list {
    flex: 1 1 auto;
    min-height: 0;
  }
`;
