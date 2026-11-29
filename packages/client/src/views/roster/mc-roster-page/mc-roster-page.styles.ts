import { css } from "lit";

/**
 * The page: the box art faded across it, the ink bar, then the body (the banner, the Team-Up strip, the four seats and the note; the
 * seats fill what height is left, a 2 by 2 grid on a phone) and the ink action bar with the one sign button, with the deck picker over
 * all of it. Layout is flow and grid; the body scrolls where the parts do not fit.
 */
export const McRosterPageStyles = css`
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
  .body {
    position: relative;
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: var(--gutter) var(--gutter) 8px;
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
  }
  .body > * {
    flex: none;
  }
  mc-campaign-caption {
    margin-bottom: calc(var(--gutter) - 6px);
  }
  .seats {
    flex: 1 1 0;
    min-height: 220px;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 16px;
    margin-top: 6px;
  }
  :host([phone]) .seats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-rows: repeat(2, minmax(150px, 1fr));
    gap: 12px;
    min-height: 330px;
  }
  mc-roster-note {
    margin-top: 12px;
  }
  .error {
    position: relative;
    flex: none;
    margin: 0;
    padding: 4px var(--gutter);
    font-weight: 800;
    font-size: var(--mc-small-12);
    letter-spacing: 1.2px;
    color: var(--mc-text-red);
    background: var(--mc-fill-paper);
  }
  .bar {
    position: relative;
    flex: none;
    display: flex;
    justify-content: flex-end;
    align-items: center;
    box-sizing: border-box;
    height: var(--action-height);
    padding: 0 16px;
    background: var(--mc-fill-ink);
  }
  .sign {
    flex: 0 1 360px;
    min-width: 240px;
    height: 52px;
    --mc-button-size: 16px;
  }
  :host([phone]) .bar {
    padding: 0 12px;
  }
  :host([phone]) .sign {
    flex: 1 1 0;
    min-width: 0;
  }
`;
