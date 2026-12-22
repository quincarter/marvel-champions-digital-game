import { css } from "lit";

export const McTinkererSheetStyles = css`
  :host {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
    overflow: hidden;
  }
  /* The scrim takes every press that lands outside the box: a tap closes the sheet, nothing beneath is pressed. */
  .scrim {
    position: absolute;
    inset: 0;
    background: color-mix(in srgb, var(--mc-fill-void) 70%, transparent);
  }
  .box {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 12px;
    width: min(520px, 100%);
    max-height: 100%;
    min-height: 0;
    overflow-y: auto;
    padding: 16px;
    background: var(--mc-fill-paper);
    border: 4px solid var(--mc-line-ink);
  }
  .title {
    margin: 0;
    font-family: var(--mc-font-display);
    font-size: 26px;
    font-weight: 400;
    line-height: 1.1;
    color: var(--mc-text-ink);
    text-transform: uppercase;
  }
  .message {
    margin: 0;
    font-family: var(--mc-font-body);
    font-size: 16px;
    line-height: 1.35;
    color: var(--mc-text-ink);
  }
  .note {
    margin: 0;
    font-family: var(--mc-font-body);
    font-size: 14px;
    font-style: italic;
    line-height: 1.35;
    color: var(--mc-text-ink);
  }
  .choices {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .choices > mc-button {
    flex: 1 1 140px;
    height: 44px;
  }
  .close {
    flex: none;
    height: 44px;
  }
  @container mc-screen (max-width: 600px) {
    :host {
      padding: 8px;
    }
  }
`;
