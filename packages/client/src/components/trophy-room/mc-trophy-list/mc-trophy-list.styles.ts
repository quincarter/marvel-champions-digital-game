import { css } from "lit";

export const McTrophyListStyles = css`
  :host {
    display: block;
    min-width: 0;
    min-height: 0;
  }
  .scroller {
    display: flex;
    flex-direction: column;
    height: 100%;
    padding-right: 14px;
  }
  /* A flowing list is as tall as its rows and the page scrolls it: a touch that starts on a row must move the page. */
  :host([flow]) .scroller {
    height: auto;
    overflow: visible;
    overscroll-behavior: auto;
  }
  mc-empty-state {
    display: block;
    margin: 24px 8px 0;
  }
  .scroller > * {
    flex: none;
  }
`;
