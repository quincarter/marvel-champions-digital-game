import { css } from "lit";

export const McInspectChipsStyles = css`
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
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .chip {
    /* mc-chip's own host colour is ink text; currentColor below must be the row's (cream on the dark Rules panel). */
    color: inherit;
    --chip-fill: transparent;
    --chip-color: currentColor;
    --chip-line: currentColor;
    --chip-font: var(--mc-font-body);
    --chip-weight: 700;
    --chip-tracking: 0.1em;
    --chip-size: var(--mc-small-10, 10px);
    --chip-height: 28px;
    --chip-pad: 8px;
    flex: none;
  }
  .plain {
    display: inline-grid;
    place-items: center;
    min-height: 28px;
    padding: 0 8px;
    border: 2px solid currentColor;
    font-size: var(--mc-small-10, 10px);
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }
`;
