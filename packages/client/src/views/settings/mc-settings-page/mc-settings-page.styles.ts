import { css } from "lit";

/** Settings' own part of the shared shell: one column at most 640px wide, the tab rail or search field above the scrolling body. */
export const McSettingsPageStyles = css`
  :host {
    display: block;
    box-sizing: border-box;
    width: 100%;
    height: 100%;
  }
  *,
  *::before,
  *::after {
    box-sizing: inherit;
  }
  mc-settings-shell {
    --shell-column: 640px;
    --shell-gutter: 16px;
    --shell-pad-top: 0;
    --shell-gap: 0;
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
  .tabs {
    width: 100%;
    max-width: 640px;
    margin: 0 auto;
    padding: 12px 16px;
  }
  mc-tab-rail,
  mc-search-field {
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
  mc-search-results,
  mc-settings-sections {
    padding-bottom: 8px;
  }
`;
