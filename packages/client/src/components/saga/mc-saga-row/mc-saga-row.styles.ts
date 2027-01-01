import { css } from "lit";

export const McSagaRowStyles = css`
  :host {
    position: relative;
    display: flex;
    align-items: stretch;
    box-sizing: border-box;
    min-width: 0;
    min-height: 52px;
    cursor: pointer;
    background: var(--mc-fill-parchment);
    border: 3px solid var(--mc-line-ink);
    color: var(--mc-text-ink);
  }
  .block {
    flex: none;
    width: 58px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    font-family: var(--mc-font-display);
    font-size: 15px;
    line-height: 1.1;
    text-align: center;
    letter-spacing: 1px;
  }
  .body {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 4px;
    padding: 6px 10px 6px 10px;
  }
  .name {
    font-family: var(--mc-font-display);
    font-size: 16px;
    line-height: 1.05;
    letter-spacing: 1px;
    overflow-wrap: anywhere;
  }
  .foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .code {
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1px;
    opacity: 0.5;
  }
  .chips {
    display: flex;
    gap: 6px;
    flex: none;
  }
  mc-stamp {
    --stamp-height: 20px;
    --stamp-pad: 6px;
  }
  :host([sealed]) {
    opacity: 0.55;
  }
  :host([selected])::after {
    content: "";
    position: absolute;
    inset: -3px;
    border: 3px solid var(--mc-fill-red);
    pointer-events: none;
  }
`;
