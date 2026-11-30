import { css } from "lit";

export const McMarketChipStyles = css`
  :host {
    display: grid;
    place-items: center;
    min-width: 40px;
    min-height: 44px;
    background: var(--mc-fill-paper);
    border: 2px solid var(--mc-line-ink);
    outline: 1.5px solid var(--mc-fill-paper);
    outline-offset: -5px;
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-tap-highlight-color: transparent;
  }
  :host([disabled]) {
    opacity: 0.35;
    cursor: default;
  }
  :host([active]) {
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .display {
    font-size: 22px;
  }
  /* The press is the whole control: its words are never the pointer's target (a real pointer on them did not press). */
  .display {
    pointer-events: none;
  }
`;
