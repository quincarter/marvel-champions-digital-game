import { css } from "lit";

export const McRosterHouseRulesStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 4px;
    box-sizing: border-box;
    padding: 6px 10px 8px;
    border: 1.5px solid var(--mc-line-ink);
    color: var(--mc-text-ink);
  }
  .heading {
    margin: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 15px;
    letter-spacing: 1.5px;
  }
  .note {
    margin: 0;
    font-weight: 700;
    font-size: 11px;
    opacity: 0.75;
  }
  .rows {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr));
    gap: 8px;
    margin-top: 4px;
  }
`;
