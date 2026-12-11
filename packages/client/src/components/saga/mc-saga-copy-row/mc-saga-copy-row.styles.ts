import { css } from "lit";

export const McSagaCopyRowStyles = css`
  :host {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px 12px;
    box-sizing: border-box;
    min-width: 0;
    padding: 8px 10px;
    background: var(--mc-fill-parchment);
    border: 3px solid var(--mc-line-ink);
    color: var(--mc-text-ink);
  }
  .text {
    flex: 1 1 200px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 3px;
  }
  .name {
    font-family: var(--mc-font-display);
    font-size: 17px;
    line-height: 1.05;
    letter-spacing: 1px;
    overflow-wrap: anywhere;
  }
  .detail,
  .who {
    font-size: var(--mc-small-9);
    font-weight: 800;
    letter-spacing: 1px;
    overflow-wrap: anywhere;
  }
  .detail {
    opacity: 0.6;
  }
  mc-stamp {
    --stamp-height: 20px;
    --stamp-pad: 6px;
  }
  .buttons {
    flex: 0 1 auto;
    display: flex;
    gap: 6px;
    --mc-button-size: 16px;
  }
  mc-button {
    min-width: 92px;
    height: 40px;
  }
`;
