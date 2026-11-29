import { css } from "lit";

/** The ink bar over the paper, with one message under it. */
export const McCampaignStatusPageStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
  }
  mc-top-bar {
    flex: none;
  }
  mc-top-bar[compact] {
    --mc-top-bar-back-min: 44px;
  }
  .body {
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 16px;
    padding: 24px;
    overflow-y: auto;
  }
  :host([phone]) .body {
    padding: 16px;
  }
  .message {
    margin: 0;
    max-width: 60ch;
    font-size: 16px;
    line-height: 1.4;
  }
  mc-button {
    height: 48px;
    min-width: 160px;
  }
`;
