import { css } from "lit";

/**
 * The page: the box art faded across it, the ink bar, the tab rail, then the tab's body (Overview, Log and Issues scroll as one;
 * Heroes lays its own columns out and scrolls them) and, on the Heroes tab, the ink action bar with the one edit button.
 */
export const McDossierPageStyles = css`
  :host {
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--mc-fill-paper);
  }
  .page-art {
    position: absolute;
    inset: 0;
    opacity: 0.12;
    pointer-events: none;
  }
  mc-top-bar {
    position: relative;
    flex: none;
  }
  mc-top-bar[compact] {
    --mc-top-bar-back-min: 44px;
  }
  mc-tab-rail {
    position: relative;
    flex: none;
    min-height: 44px;
  }
  .body {
    position: relative;
    flex: 1 1 0;
    min-height: 0;
    padding: var(--gutter);
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
  }
  .body[data-tab="heroes"] {
    overflow: hidden;
  }
  .status {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    margin: auto;
  }
  .status p {
    margin: 0;
    font-weight: 800;
    font-size: var(--mc-small-12);
    letter-spacing: 1.2px;
    text-transform: uppercase;
  }
  .bar {
    position: relative;
    flex: none;
    display: flex;
    justify-content: flex-end;
    align-items: center;
    height: var(--action-height);
    padding: 0 16px;
    background: var(--mc-fill-ink);
  }
  .edit {
    flex: 0 1 425px;
    min-width: 240px;
    height: 62px;
    --mc-button-size: 16px;
  }
  :host([phone]) .bar {
    padding: 0 12px;
  }
  :host([phone]) .edit {
    flex: 1 1 0;
    min-width: 0;
  }
`;
