import { css } from "lit";

export const McAccountMovePickStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
    max-width: 640px;
  }
  h2,
  h3 {
    margin: 0;
    font-family: var(--mc-font-display);
    letter-spacing: 0.04em;
  }
  h2 {
    font-size: 24px;
  }
  h3 {
    font-size: 18px;
  }
  p {
    margin: 0;
    font-size: 14px;
    line-height: 1.4;
  }
  .label,
  .count {
    font-weight: 700;
  }
  .status:empty {
    display: none;
  }
  .status[data-tone="error"] {
    font-weight: 700;
    color: var(--mc-fill-red-deep);
  }
  .group,
  .rows {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .chips,
  .days,
  .select,
  .foot {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .day {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 13px;
  }
  input {
    min-height: 44px;
    color-scheme: var(--mc-color-scheme, light);
    padding: 0 8px;
    font-family: var(--mc-font-body);
    font-size: 16px;
    color: var(--mc-text-ink);
    background: var(--mc-fill-parchment);
    border: 2px solid var(--mc-line-ink);
    border-radius: var(--mc-radius);
  }
  .chips mc-filter-chip {
    height: 44px;
  }
  mc-button {
    --mc-button-min-height: 44px;
    --mc-button-size: 14px;
  }
  .foot mc-button {
    flex: 1 1 180px;
  }
`;
