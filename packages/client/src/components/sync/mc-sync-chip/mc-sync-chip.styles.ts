import { css } from "lit";

/** The status in quiet small capitals, then the button, on one line; the button wraps under the words when it must. */
export const McSyncChipStyles = css`
  :host {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 4px 10px;
    min-width: 0;
    font-family: var(--mc-font-body);
    color: var(--sync-chip-text, var(--title-text, var(--mc-text-ink)));
  }
  .status {
    min-width: 0;
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    line-height: 1.2;
    text-transform: uppercase;
    overflow-wrap: anywhere;
    opacity: 0.7;
  }
  :host([attention]) .status {
    opacity: 1;
    color: var(--sync-chip-attention, currentColor);
  }
  mc-button {
    flex: none;
    height: 44px;
    --mc-button-size: 11px;
  }
`;
