import { css } from "lit";

export const McBetweenSeatsStyles = css`
  h2 {
    margin: 0 0 8px;
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 8px;
  }
  .seat {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 48px;
    padding: 6px 12px;
    background: var(--mc-fill-void);
    border: 1.5px solid color-mix(in srgb, var(--mc-text-paper) 30%, transparent);
  }
  .seat[data-mine] {
    border-color: var(--mc-line-caution);
  }
  .mark {
    flex: none;
    width: 10px;
    height: 10px;
    background: var(--mc-fill-caution);
  }
  .seat[data-status="done"] .mark {
    background: var(--mc-fill-heal);
  }
  .seat[data-status="waiting"] .mark {
    background: color-mix(in srgb, var(--mc-text-paper) 40%, transparent);
  }
  .seat[data-status="away"] .mark {
    background: var(--mc-fill-cost);
  }
  .who {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .row-title,
  .holder {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .holder {
    opacity: 0.7;
  }
  .status {
    flex: none;
    opacity: 1;
  }
`;
