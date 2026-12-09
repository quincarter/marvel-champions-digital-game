import { css } from "lit";

export const McPastGamesRemoveStyles = css`
  /* The dialog fills the page itself (it is absolutely placed); with no model this host draws and covers nothing. */
  :host {
    display: contents;
  }
  /* Above a phone's details popup (z-index 20), which is still up behind the question the popup's own Remove asked. */
  mc-dialog {
    z-index: 30;
  }
  .sentence {
    margin: 0 0 12px;
    font-size: 15px;
    line-height: 1.45;
    opacity: 0.9;
  }
  .group {
    margin: 0 0 12px;
  }
  .label {
    margin: 0 0 6px;
    font: 700 11px var(--mc-font-mono, monospace);
    letter-spacing: 1px;
    text-transform: uppercase;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .chips mc-filter-chip {
    height: 36px;
  }
  .days {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-bottom: 8px;
  }
  .day {
    display: grid;
    gap: 4px;
    font: 700 11px var(--mc-font-mono, monospace);
    letter-spacing: 0.5px;
  }
  .day input {
    box-sizing: border-box;
    height: 40px;
    min-width: 160px;
    padding: 0 10px;
    border: 2.5px solid var(--mc-line-ink);
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
    font: 16px var(--mc-font-mono, monospace);
  }
  .day input:focus-visible {
    outline: 4px solid var(--mc-line-red);
    outline-offset: -2px;
  }
  .preview {
    margin: 0;
    font: 700 16px var(--mc-font-mono, monospace);
  }
  .error {
    margin: 8px 0 0;
    color: var(--mc-line-red);
    font-size: 13px;
  }
  .buttons {
    --button-row-gap: 12px;
    --button-row-height: 48px;
  }
`;
