import { css } from "lit";

export const McRoomModeInfoStyles = css`
  :host {
    display: block;
    background: var(--mc-fill-paper);
    border: 3px solid var(--mc-line-ink);
    box-shadow: 5px 5px 0 var(--mc-fill-ink);
  }
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 2px 12px;
    padding: 8px 14px;
    background: var(--mc-fill-caution);
    border-bottom: 3px solid var(--mc-line-ink);
    color: var(--mc-text-ink-on-hue, #000);
  }
  .name {
    font-family: var(--mc-font-display);
    font-size: 28px;
    letter-spacing: 1.5px;
    text-transform: uppercase;
    line-height: 1.1;
  }
  .tagline {
    font-size: 13px;
    font-style: italic;
  }
  dl {
    margin: 0;
    padding: 12px 14px 14px;
    display: flex;
    flex-direction: column;
  }
  dt {
    margin-top: 10px;
    font-size: 14px;
    font-weight: 800;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--mc-text-red);
  }
  dt:first-child {
    margin-top: 0;
  }
  dd {
    margin: 0;
    font-size: 16px;
    line-height: 1.35;
  }
`;
