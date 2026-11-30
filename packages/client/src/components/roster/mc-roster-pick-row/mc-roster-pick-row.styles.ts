import { css } from "lit";

export const McRosterPickRowStyles = css`
  :host {
    display: flex;
    gap: 12px;
    box-sizing: border-box;
    min-width: 0;
    padding: 8px;
    cursor: pointer;
    background: var(--mc-fill-paper);
    border: 2.5px solid var(--mc-line-ink);
    color: var(--mc-text-ink);
  }
  :host([blocked]) {
    opacity: 0.55;
  }
  mc-card-art {
    flex: none;
    width: 56px;
    height: 56px;
    align-self: flex-start;
  }
  .text {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }
  .name {
    flex: 1 1 0;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    font-family: var(--mc-font-display);
    font-size: 16px;
    line-height: 1.1;
    letter-spacing: 0.5px;
  }
  .team {
    flex: none;
    padding: 2px 5px;
    background: var(--mc-fill-ink);
    border: 1.5px solid var(--mc-fill-red);
    color: var(--mc-text-paper);
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.2px;
  }
  .deck {
    font-weight: 700;
    font-size: 13px;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 8px;
  }
  .note {
    min-width: 0;
    font-weight: 700;
    font-size: 12px;
    opacity: 0.75;
  }
  .reason {
    font-weight: 700;
    font-size: 11px;
    opacity: 0.75;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
`;
