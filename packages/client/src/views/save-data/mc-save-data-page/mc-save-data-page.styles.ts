import { css } from "lit";

/** An ink panel under the ink bar: one column at most 760px wide that scrolls when the step is taller than the screen. */
export const McSaveDataPageStyles = css`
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
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 16px var(--gutter) var(--gutter);
  }
  .content {
    display: flex;
    flex-direction: column;
    gap: 16px;
    width: 100%;
    max-width: 760px;
    margin: 0 auto;
  }
  @media (prefers-reduced-motion: reduce) {
    * {
      transition: none !important;
      animation: none !important;
    }
  }
`;
