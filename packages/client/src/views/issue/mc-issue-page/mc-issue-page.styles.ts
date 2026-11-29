import { css } from "lit";

/**
 * The page: the box art faded across it, the ink bar, the body (the villain beside the detail panel, stacked on a phone, where the body
 * scrolls) and the ink action bar with the switcher and the REREAD button.
 */
export const McIssuePageStyles = css`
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
    display: grid;
    grid-template-columns: minmax(0, 0.46fr) minmax(0, 0.54fr);
    gap: 24px;
    padding: var(--gutter);
    overflow: hidden;
  }
  :host([phone]) .body {
    display: flex;
    flex-direction: column;
    gap: 12px;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .villain {
    min-height: 0;
  }
  :host([phone]) .villain {
    flex: none;
    height: 220px;
  }
  .detail {
    min-height: 0;
  }
  :host([phone]) .detail {
    flex: none;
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
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    box-sizing: border-box;
    height: var(--action-height);
    padding: 0 var(--gutter);
    background: var(--mc-fill-ink);
  }
  .switcher {
    flex: none;
    display: flex;
    width: 180px;
    height: 44px;
    box-sizing: border-box;
    background: var(--mc-fill-paper);
    border: 2px solid var(--mc-line-paper, var(--mc-line-ink));
  }
  :host([phone]) .switcher {
    width: 140px;
  }
  .switcher > * {
    flex: 1 1 0;
    min-width: 0;
    --mc-button-size: 14px;
  }
  .off {
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--mc-text-ink);
    opacity: 0.3;
    font-weight: 800;
    font-size: 14px;
  }
  .reread {
    flex: 0 1 260px;
    min-width: 0;
    height: 62px;
    --mc-button-size: 16px;
  }
  :host([phone]) .reread {
    flex: 1 1 0;
  }
`;
