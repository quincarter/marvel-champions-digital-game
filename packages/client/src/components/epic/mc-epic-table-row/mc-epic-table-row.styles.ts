import { css } from "lit";

export const McEpicTableRowStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding-bottom: 10px;
  }
  .status {
    font-weight: 800;
    font-size: 14px;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  .info {
    font-size: 12px;
    line-height: 1.3;
    opacity: 0.8;
  }
  mc-chip {
    --chip-size: 13px;
    min-height: 44px;
  }
`;
