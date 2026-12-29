import { css } from "lit";

export const McInspectChipsStyles = css`
  :host {
    display: block;
    color: inherit;
  }
  .heading {
    margin: 0 0 6px;
    font-size: var(--mc-small-11, 11px);
    font-weight: 800;
    opacity: 0.6;
  }
  .heading::first-letter {
    text-transform: uppercase;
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
    --chip-tracking: 0;
    --chip-case: none;
    --chip-size: var(--mc-small-12, 12px);
    --chip-height: 32px;
    --chip-pad: 10px;
    flex: none;
  }
  .chip[data-pictured] {
    --chip-height: 40px;
    min-width: 0;
    max-width: 100%;
  }
  .plain {
    display: inline-grid;
    place-items: center;
    min-height: 32px;
    padding: 0 10px;
    border: 2px solid currentColor;
    font-size: var(--mc-small-12, 12px);
    font-weight: 700;
  }
`;
