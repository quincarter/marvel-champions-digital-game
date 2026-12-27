import { css } from "lit";

/** Settings' own part of the shared shell: the tabs or the search field on the ink bar, joined to the page under it. */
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
    --shell-column: 100%;
    --shell-pad-top: 24px;
    --shell-gap: 0;
  }
  :host([phone]) mc-settings-shell {
    --shell-pad-top: 14px;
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
    display: flex;
    align-items: center;
    gap: 10px;
    /* The shell's: the first tab starts where the title and the rows do. */
    padding: 0 var(--shell-gutter);
    background: var(--mc-fill-ink);
  }
  :host([phone]) .tabs {
    padding: 0 6px;
  }
  mc-tab-rail {
    flex: 1;
    min-width: 0;
    height: 46px;
    --mc-button-size: 15px;
  }
  :host([phone]) mc-tab-rail {
    --mc-button-size: 13px;
    --mc-button-pad-inline: 2px;
    --mc-tab-gap: 3px;
  }
  mc-search-field {
    flex: 1;
    height: 44px;
    margin-bottom: 10px;
  }
  .hint {
    flex: none;
  }
  .hint.away {
    visibility: hidden;
  }
  /* In the line beside its control, not hung over it. */
  mc-glyph-hint {
    position: static;
    transform: none;
  }
`;
