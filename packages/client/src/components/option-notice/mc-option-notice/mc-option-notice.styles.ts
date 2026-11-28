import { css } from "lit";

export const McOptionNoticeStyles = css`
  :host {
    display: block;
    position: absolute;
    inset: 0;
  }
  .lead {
    margin: 0 0 12px;
    font-size: 16px;
    line-height: 1.45;
    opacity: 0.9;
  }
  .row {
    margin-bottom: 10px;
    padding: 8px 12px;
    font-size: 16px;
    line-height: 1.4;
    white-space: pre-line;
    border: 3px solid var(--mc-line-ink);
  }
  .row[data-kind="unavailable"] {
    border-width: 2px;
    border-color: color-mix(in srgb, var(--mc-line-ink) 35%, transparent);
    opacity: 0.55;
  }
  .buttons {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(0, 1fr);
    gap: 12px;
  }
  .buttons[data-stacked] {
    grid-auto-flow: row;
    gap: 10px;
  }
  .button {
    height: 48px;
  }
`;
