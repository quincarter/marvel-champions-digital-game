import { css } from "lit";

export const McFactStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }
  .label {
    font-weight: 800;
    font-size: var(--mc-small-11);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.75;
  }
  .text {
    font-size: 14px;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }
  :host([size="compact"]) .label {
    font-size: var(--mc-small-9);
    opacity: 0.6;
  }
  :host([size="compact"]) .text {
    font-size: var(--mc-small-11);
    line-height: 1.45;
  }
`;
