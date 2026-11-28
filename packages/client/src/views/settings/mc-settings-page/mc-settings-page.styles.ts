import { css } from "lit";

/** An ink panel under the ink bar: one column at most 640px wide (the panel Settings always was), the body scrolling. */
export const McSettingsPageStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    --gutter: 16px;
  }
  *,
  *::before,
  *::after {
    box-sizing: inherit;
  }
  .bar {
    flex: none;
  }
  .end {
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }
  mc-search-toggle {
    width: 44px;
    height: 44px;
  }
  .column {
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    width: 100%;
    max-width: 640px;
    margin: 0 auto;
    padding: 12px var(--gutter) 0;
  }
  .tabs {
    flex: none;
    margin-bottom: 12px;
  }
  mc-tab-rail,
  mc-search-field {
    display: block;
    height: 44px;
  }
  .hint {
    display: flex;
    justify-content: flex-end;
    height: 16px;
    margin-top: 4px;
  }
  .hint mc-glyph-hint {
    position: relative;
  }
  .body {
    flex: 1 1 0;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding-bottom: 24px;
  }
  @media (prefers-reduced-motion: reduce) {
    * {
      transition: none !important;
      animation: none !important;
    }
  }
`;
