import { css } from "lit";

export const McMediaLanguageStyles = css`
  .options {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .option {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    min-height: 64px;
    padding: 10px 16px;
    border: 3px solid var(--mc-line-ink);
    background: var(--mc-fill-card);
    color: var(--mc-text-ink);
    text-align: left;
  }
  .option[aria-checked="true"] {
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .text {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .name {
    font-family: var(--mc-font-display);
    font-size: 26px;
    letter-spacing: 2px;
    line-height: 0.95;
    text-transform: uppercase;
  }
  .sub {
    font-size: 12px;
    line-height: 1.35;
  }
  .mark {
    font-family: var(--mc-font-display);
    font-size: 20px;
  }
`;
