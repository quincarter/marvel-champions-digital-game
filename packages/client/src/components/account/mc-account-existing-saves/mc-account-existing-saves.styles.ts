import { css } from "lit";

export const McAccountExistingSavesStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    flex: none;
    gap: 12px;
    min-width: 0;
    max-width: 640px;
  }
  h2 {
    margin: 0;
    font-family: var(--mc-font-display);
    font-size: 24px;
    letter-spacing: 0.04em;
  }
  p {
    margin: 0;
    font-size: 15px;
    line-height: 1.4;
  }
  .sides {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 12px 14px;
    background: var(--mc-fill-parchment);
    border: 2px solid var(--mc-line-ink);
    border-radius: var(--mc-radius);
  }
  .choice,
  .backup {
    display: flex;
    flex-direction: column;
    gap: 6px;
    max-width: 440px;
  }
  .backup {
    margin-top: 4px;
    padding-top: 16px;
    border-top: 2px solid var(--mc-line-ink);
  }
  mc-button {
    --mc-button-min-height: 44px;
    --mc-button-size: 14px;
  }
  .status:empty {
    display: none;
  }
`;
