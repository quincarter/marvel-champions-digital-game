import { css } from "lit";

export const McBriefingModesStyles = css`
  :host {
    display: block;
    min-width: 0;
  }
  mc-section-heading {
    display: block;
    margin-bottom: 12px;
  }
  /* A mode's name and state at the left, its choices in a row beside them; stacked where there is no width for both. */
  .mode {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 10px;
    min-width: 0;
  }
  .mode + .mode {
    margin-top: 12px;
  }
  .head {
    display: flex;
    flex-direction: column;
    flex: 1 0 96px;
    min-width: 0;
  }
  .name {
    font-weight: 800;
    font-size: 14px;
    font-family: var(--mc-font-body);
  }
  .meta {
    min-width: 0;
    font-size: var(--mc-small-11);
    opacity: 0.75;
    overflow-wrap: break-word;
  }
  .chips {
    display: flex;
    flex: 1 1 200px;
    gap: 8px;
  }
  mc-chip {
    flex: 1 1 0;
    --chip-size: 15px;
    --chip-height: 44px;
  }
`;
