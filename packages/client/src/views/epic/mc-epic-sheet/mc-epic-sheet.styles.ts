import { css } from "lit";

export const McEpicSheetStyles = css`
  :host {
    display: block;
    position: absolute;
    inset: 0;
  }
  .heading {
    margin: 4px 0 8px;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 17px;
    letter-spacing: 1.5px;
    text-transform: uppercase;
  }
  .none,
  .note {
    margin: 0 0 8px;
    font-size: 13px;
    line-height: 1.35;
    opacity: 0.85;
  }
  .note {
    font-weight: 800;
    opacity: 1;
  }
  .field {
    height: 52px;
    margin-top: 8px;
  }
  mc-epic-reach-row,
  mc-epic-table-row {
    margin-right: 6px;
  }
  .wide {
    display: block;
    margin: 0 6px 6px 0;
    --chip-size: 13px;
    min-height: 44px;
  }
  .done {
    --chip-fill: var(--mc-fill-red);
    --chip-color: var(--mc-text-paper);
    --chip-size: 14px;
    min-height: 52px;
  }
`;
