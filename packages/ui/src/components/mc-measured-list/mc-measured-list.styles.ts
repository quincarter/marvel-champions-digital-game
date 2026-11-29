import { css } from "lit";

/** The scrolling and the windowing are `mc-windowed-list`'s: this only gives it the host's height. */
export const McMeasuredListStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    min-height: 0;
  }
  mc-windowed-list {
    flex: 1 1 auto;
    min-height: 0;
  }
`;
