import { css } from "lit";

export const McAftermathDeclineStyles = css`
  :host {
    display: grid;
    place-items: center;
    min-height: 64px;
    padding: 8px;
    border: 2px dashed color-mix(in srgb, var(--mc-text-paper) 35%, transparent);
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-tap-highlight-color: transparent;
  }
  .words {
    font-style: italic;
    font-weight: 800;
    opacity: 0.6;
  }
  :host([chosen]) .words {
    opacity: 1;
  }
  :host([chosen]) {
    border-style: solid;
    border-color: var(--mc-line-caution);
  }
  /* The press is the whole control: its words are never the pointer's target (a real pointer on them did not press). */
  .words {
    pointer-events: none;
  }
`;
