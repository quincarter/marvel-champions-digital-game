import { css } from "lit";

export const McAccountImportStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    flex: none;
    gap: 12px;
    min-width: 0;
    max-width: 640px;
  }
  h2,
  h3 {
    margin: 0;
    font-family: var(--mc-font-display);
    font-size: 24px;
    letter-spacing: 0.04em;
  }
  h3 {
    font-size: 16px;
  }
  p {
    margin: 0;
    font-size: 15px;
    line-height: 1.4;
    overflow-wrap: anywhere;
  }
  .sides {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .side {
    display: flex;
    flex-direction: column;
    flex: 1 1 260px;
    gap: 4px;
    min-width: 0;
    padding: 12px 14px;
    background: var(--mc-fill-parchment);
    border: 2px solid var(--mc-line-ink);
    border-radius: var(--mc-radius);
  }
  .choice {
    display: flex;
    flex-direction: column;
    gap: 6px;
    max-width: 440px;
  }
  mc-button {
    --mc-button-min-height: 44px;
    --mc-button-size: 14px;
  }
  .status:empty {
    display: none;
  }
`;
