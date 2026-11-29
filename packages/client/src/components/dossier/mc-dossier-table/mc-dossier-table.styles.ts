import { css } from "lit";

export const McDossierTableStyles = css`
  .box {
    margin-top: 8px;
  }
  .gap {
    margin-top: 16px;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 2px 8px;
    min-height: 30px;
    padding: 8px 12px;
  }
  .row[data-muted] {
    background: var(--mc-fill-parchment);
  }
  .row[data-muted] .name {
    opacity: 0.6;
  }
  .name {
    flex: 1 1 0;
    min-width: 0;
    font-size: 18px;
  }
  .name[data-struck] {
    text-decoration: line-through;
    text-decoration-thickness: 2px;
  }
  .state {
    flex: none;
    font-size: var(--mc-small-11);
  }
  .state[data-tone="heal"] {
    color: var(--mc-text-heal);
  }
  .state[data-tone="red"] {
    color: var(--mc-text-red);
  }
  .state[data-tone="cost"] {
    color: var(--mc-text-cost);
  }
  .detail {
    flex: 1 0 100%;
  }
  .tallies {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: 4px 16px;
    margin-top: 8px;
  }
  .tally {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    padding: 4px;
  }
`;
