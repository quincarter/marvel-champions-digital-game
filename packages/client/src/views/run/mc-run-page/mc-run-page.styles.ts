import { css } from "lit";

/**
 * The page: the frame draws the art and the bar. The list is a row of five columns wide (the current issue 1.6, the rest 0.85 of an even share)
 * and a scrolling column on a phone; the action slot is the ink bar with the note and the one button.
 */
export const McRunPageStyles = css`
  :host {
    --gutter: 24px;
    --action-height: 88px;
    display: block;
    width: 100%;
    height: 100%;
    color: var(--mc-text-ink);
  }
  :host([phone]) {
    --gutter: 16px;
    --action-height: 80px;
  }
  mc-campaign-page {
    height: 100%;
  }
  .list {
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    gap: 10px;
    padding: var(--gutter);
  }
  mc-run-issue {
    flex: 0.85 1 0;
    min-width: 0;
  }
  mc-run-issue.current {
    flex: 1.6 1 0;
  }
  :host([phone]) .list {
    flex-direction: column;
    gap: 12px;
    padding: 12px var(--gutter);
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  :host([phone]) mc-run-issue {
    flex: none;
  }
  .foot-note {
    margin: 4px 0 12px;
    font-size: 11px;
    opacity: 0.7;
  }
  .bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 24px;
    box-sizing: border-box;
    height: var(--action-height);
    padding: 0 var(--gutter);
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .note {
    margin: 0;
    flex: 1 1 0;
    min-width: 0;
    font-size: 12px;
    line-height: 1.35;
    opacity: 0.85;
  }
  .cta {
    flex: 0 0 200px;
    height: 62px;
    --mc-button-size: 17px;
  }
  :host([phone]) .cta {
    flex: 1 1 0;
    height: 52px;
  }
`;
