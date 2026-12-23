import { css } from "lit";

export const McAccountSpaceStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
    max-width: 440px;
  }
  h2 {
    margin: 0;
    font-family: var(--mc-font-display);
    font-size: 20px;
    letter-spacing: 0.04em;
  }
  p {
    margin: 0;
    font-size: 14px;
    line-height: 1.4;
  }
  .bar {
    height: 12px;
    background: var(--mc-fill-parchment);
    border: 2px solid var(--mc-line-ink);
    border-radius: var(--mc-radius);
    overflow: hidden;
  }
  .used {
    width: var(--used);
    height: 100%;
    background: var(--mc-fill-ink);
  }
  :host([full]) .used {
    background: var(--mc-fill-red-deep);
  }
  .warning {
    font-weight: 700;
    color: var(--mc-fill-red-deep);
  }
`;
