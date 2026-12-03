import { css } from "lit";

export const McInspectSectionsStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: var(--inspect-gap, 16px);
    color: var(--mc-text-paper);
  }
  :host([ground="paper"]) {
    color: var(--mc-text-ink);
  }
  .label {
    margin: 0 0 6px;
    font-size: var(--mc-small-9, 9px);
    font-weight: 800;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    opacity: 0.6;
  }
  :host([ground="paper"]) .label {
    color: var(--mc-text-red);
    opacity: 1;
  }
  .cost-row {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .badge {
    display: grid;
    place-items: center;
    width: 52px;
    height: 52px;
    background: var(--mc-fill-red);
    color: var(--mc-text-paper);
    font-family: var(--mc-font-display);
    font-size: 36px;
    line-height: 1;
  }
  .cost-words {
    display: flex;
    flex-direction: column;
    gap: 2px;
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }
  .meta {
    font-size: var(--mc-small-10, 10px);
    opacity: 0.6;
  }
  .timing h5 {
    margin: 0 0 2px;
    font-size: 12px;
    font-weight: 700;
  }
  .timing p {
    margin: 0 0 12px;
    font-size: 12px;
    line-height: 1.55;
    opacity: 0.85;
  }
  .note {
    margin: 0;
    font-size: 13px;
    font-weight: 700;
    line-height: 1.4;
    white-space: pre-line;
  }
  .keywords {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .play {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    min-height: 18px;
    font-size: 12px;
  }
  .play strong {
    min-width: 0;
    text-align: right;
    overflow-wrap: anywhere;
  }
  .play span {
    flex: none;
    opacity: 0.85;
  }
  .empty {
    margin: 0;
    font-size: 13px;
    opacity: 0.75;
  }
`;
