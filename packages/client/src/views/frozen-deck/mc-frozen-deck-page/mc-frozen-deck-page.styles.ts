import { css } from "lit";

/**
 * The page: the box art faded across it, the ink bar, the body (the banner over the breakdown, and the open list, side by side where
 * wide and stacked otherwise; it scrolls where they do not fit) and the ink action bar.
 */
export const McFrozenDeckPageStyles = css`
  :host {
    --gutter: 24px;
    --action-height: 88px;
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
  }
  :host([phone]) {
    --gutter: 16px;
    --action-height: 80px;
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
    gap: var(--gutter);
    padding: var(--gutter);
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
  }
  .body > * {
    flex: none;
  }
  :host([wide]) .body {
    display: grid;
    grid-template-columns: minmax(0, 0.55fr) minmax(0, 0.45fr);
    align-items: start;
  }
  .left {
    display: flex;
    flex-direction: column;
    gap: 16px;
    min-width: 0;
  }
  .banner {
    box-sizing: border-box;
    padding: 14px 16px 16px;
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink-on-hue);
    border: 2px solid var(--mc-line-ink-on-hue, var(--mc-text-ink-on-hue));
  }
  .banner p {
    margin: 0;
  }
  .title {
    font-family: var(--mc-font-display);
    font-size: 20px;
  }
  .reason {
    margin-top: 8px;
    font-size: 13px;
    line-height: 1.3;
    opacity: 0.85;
  }
  .message {
    margin: 0;
    grid-column: 1 / -1;
    max-width: 60ch;
    font-size: 16px;
    line-height: 1.4;
  }
  .retry {
    grid-column: 1 / -1;
    justify-self: start;
    height: 48px;
    min-width: 160px;
  }
  .bar {
    position: relative;
    flex: none;
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: 12px;
    box-sizing: border-box;
    height: var(--action-height);
    padding: 0 16px;
    background: var(--mc-fill-ink);
  }
  .market,
  .done {
    flex: 0 1 200px;
    min-width: 120px;
    height: 52px;
    --mc-button-size: 16px;
  }
  :host([phone]) .bar {
    padding: 0 12px;
  }
  :host([phone]) .market,
  :host([phone]) .done {
    flex: 1 1 0;
    min-width: 0;
  }
`;
