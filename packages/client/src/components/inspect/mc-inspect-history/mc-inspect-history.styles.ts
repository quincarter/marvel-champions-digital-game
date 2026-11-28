import { css } from "lit";

export const McInspectHistoryStyles = css`
  :host {
    display: block;
    color: inherit;
  }
  .heading {
    margin: 0 0 6px;
    font-size: var(--mc-small-9, 9px);
    font-weight: 800;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    opacity: 0.6;
  }
  .rows {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .row {
    display: grid;
    grid-template-columns: 42px minmax(0, 1fr);
    gap: 0;
    margin-bottom: 4px;
    padding-left: 9px;
    border-left: 3px solid currentColor;
    font-size: 12px;
    line-height: 1.4;
  }
  .tag {
    font-size: var(--mc-small-9, 9px);
    font-weight: 800;
    letter-spacing: 0.08em;
    opacity: 0.6;
    padding-top: 2px;
  }
  .words {
    opacity: 0.85;
    overflow-wrap: anywhere;
  }
`;
