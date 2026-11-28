import { css } from "lit";

export const McEpicReachRowStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding-bottom: 8px;
  }
  .head {
    display: flex;
    gap: 10px;
  }
  .art {
    flex: none;
    width: 56px;
    height: 78px;
  }
  .art mc-picture-tile {
    height: 100%;
  }
  .words {
    min-width: 0;
    padding-top: 2px;
  }
  .name {
    font-weight: 800;
    font-size: 15px;
    line-height: 1.2;
    overflow-wrap: anywhere;
  }
  .table {
    margin-top: 2px;
    font-size: 12px;
    opacity: 0.85;
  }
  .none {
    margin: 0;
    font-size: 12px;
    opacity: 0.8;
  }
  mc-chip {
    --chip-size: 13px;
    min-height: 44px;
    --chip-on-fill: var(--mc-fill-red);
  }
`;
