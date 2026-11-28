import { css } from "lit";

export const McConflictRowStyles = css`
  :host {
    display: block;
    padding: 10px;
    background: var(--mc-fill-parchment);
    border: 2px solid var(--mc-line-ink);
  }
  .line {
    margin: 0;
    font-weight: 800;
    font-size: 15px;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  .status {
    margin: 4px 0 8px;
    font-weight: 700;
    font-size: 13px;
    line-height: 1.25;
    opacity: 0.75;
  }
  .status:not([data-status="pending"]) {
    opacity: 1;
    color: var(--mc-text-heal);
  }
  .answers {
    display: flex;
    gap: 8px;
  }
  mc-chip {
    --chip-size: 13px;
    --chip-pad: 6px;
    flex: 1 1 0;
    min-height: 44px;
  }
  .replace {
    --chip-fill: var(--mc-fill-red);
    --chip-color: var(--mc-text-paper);
  }
`;
