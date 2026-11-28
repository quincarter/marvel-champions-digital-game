import { css } from "lit";

/** An ink panel under the ink bar: one column at most 760px wide, the list taking what the points and switches leave. */
export const McUnlocksPageStyles = css`
  :host {
    display: block;
    box-sizing: border-box;
    width: 100%;
    height: 100%;
    color: var(--mc-text-paper);
    --gutter: 24px;
  }
  *,
  *::before,
  *::after {
    box-sizing: inherit;
  }
  :host([phone]) {
    --gutter: 16px;
  }
  /* The panel's header: 60px, a boxed close at the right of its title, a paper rule under it. */
  .bar {
    flex: none;
    --mc-top-bar-height: 60px;
    border-bottom: 2px solid color-mix(in srgb, var(--mc-fill-paper) 40%, transparent);
  }
  .body {
    flex: 1 1 0;
    min-height: 0;
    padding: 14px var(--gutter) var(--gutter);
  }
  .content {
    display: flex;
    flex-direction: column;
    gap: 10px;
    width: 100%;
    max-width: 760px;
    height: 100%;
    margin: 0 auto;
  }
  .content > * {
    flex: none;
  }
  /* After the ".content > *" rule and as specific, or its "flex: none" wins and the list grows to its whole height. */
  .content > mc-unlocks-list,
  .content > mc-unlocks-guide {
    flex: 1 1 0;
  }
  @media (prefers-reduced-motion: reduce) {
    * {
      transition: none !important;
      animation: none !important;
    }
  }
`;
