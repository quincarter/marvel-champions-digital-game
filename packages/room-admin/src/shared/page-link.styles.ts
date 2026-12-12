import { css } from "lit";

/** A link in a page's running text, or at a heading's end. */
export const PageLinkStyles = css`
  a {
    display: inline-flex;
    align-items: center;
    min-height: 24px;
    color: var(--mc-text-link);
    font-size: 14px;
  }
  a:focus-visible {
    outline: 3px solid var(--mc-line-cost);
    outline-offset: 2px;
  }
`;
