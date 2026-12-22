import { css } from "lit";

export const McUnlockScenarioStyles = css`
  :host {
    display: block;
    min-width: 0;
  }
  .face {
    position: relative;
    aspect-ratio: 4 / 3;
    overflow: hidden;
    background: var(--mc-fill-ink);
    border: 3px solid var(--mc-line-ink-on-hue);
    box-shadow: 4px 4px 0 var(--mc-fill-ink);
  }
  mc-picture-tile {
    position: absolute;
    inset: 0;
  }
  .name {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    margin: 0;
    padding: 4px 8px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    font-family: var(--mc-font-display);
    font-size: 16px;
    line-height: 1.05;
    letter-spacing: 0.5px;
    overflow-wrap: anywhere;
  }
  @container mc-screen ((max-width: 520px) or (max-height: 520px)) {
    .name {
      font-size: 13px;
      padding: 3px 6px;
    }
  }
`;
