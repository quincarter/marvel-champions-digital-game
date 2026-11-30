import { css } from "lit";

export const McMarketNotesStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }
  .note {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .head {
    display: flex;
    gap: 6px;
    align-items: baseline;
  }
  .icon[data-tone="heal"] {
    color: var(--mc-text-heal);
  }
  .icon[data-tone="cost"] {
    color: var(--mc-text-cost);
  }
  .detail {
    font-size: 13px;
    line-height: 1.45;
  }
`;
