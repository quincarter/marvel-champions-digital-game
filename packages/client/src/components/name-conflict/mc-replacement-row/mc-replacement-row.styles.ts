import { css } from "lit";

export const McReplacementRowStyles = css`
  :host {
    display: block;
    height: 90px;
  }
  mc-press-card {
    height: 100%;
    --pad: 0;
  }
  .content {
    position: relative;
    height: 74px;
  }
  mc-media-row {
    height: 100%;
  }
  .start {
    position: absolute;
    top: 4px;
    right: 6px;
    display: inline-flex;
    align-items: center;
    min-height: 22px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    font-weight: 800;
    font-size: var(--mc-small-11, 11px);
    letter-spacing: 1px;
    text-transform: uppercase;
    pointer-events: none;
  }
  .word {
    padding: 2px 6px;
  }
`;
