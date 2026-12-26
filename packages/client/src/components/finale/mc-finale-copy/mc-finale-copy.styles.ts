import { css } from "lit";

export const McFinaleCopyStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    gap: 20px;
    min-width: 0;
    color: var(--mc-text-ink-on-hue);
  }
  .caption {
    margin: 0 0 -4px;
    padding: 10px 12px;
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
    border: 3px solid var(--mc-line-ink);
    font-style: italic;
    font-weight: 700;
    font-size: 12px;
    line-height: 1.3;
  }
  h1 {
    margin: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 64px;
    line-height: 0.88;
    white-space: pre-line;
    overflow-wrap: anywhere;
  }
  :host([phone]) h1 {
    font-size: 44px;
  }
  :host([compact]) {
    gap: 12px;
  }
  :host([compact]) h1 {
    font-size: 40px;
    line-height: 1;
    white-space: normal;
  }
  :host([compact]) .stats li {
    min-height: 0;
    padding: 4px 10px;
  }
  :host([compact]) .value {
    font-size: 20px;
  }
  .stats {
    display: flex;
    gap: 10px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .stats li {
    flex: 1 1 0;
    min-width: 0;
    box-sizing: border-box;
    min-height: 66px;
    padding: 8px 10px;
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
    border: 2px solid var(--mc-line-ink);
  }
  .label {
    display: block;
    font-weight: 800;
    font-size: var(--mc-small-10);
    letter-spacing: 1px;
    opacity: 0.6;
  }
  .value {
    display: block;
    font-family: var(--mc-font-display);
    font-size: 26px;
    line-height: 1.1;
    overflow-wrap: anywhere;
  }
  .primary {
    height: 54px;
    margin-bottom: -10px;
    --mc-button-size: 17px;
  }
  /* The tighter gap has no room to pull the outline buttons up into. */
  :host([compact]) .primary {
    margin-bottom: -4px;
  }
  .more {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }
  .outline {
    all: unset;
    flex: 1 1 160px;
    padding: 0 10px;
    text-align: center;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: center;
    height: 48px;
    cursor: pointer;
    border: 2px solid var(--mc-line-ink-on-hue, currentColor);
    font-family: var(--mc-font-display);
    font-size: 17px;
    letter-spacing: 0.5px;
    color: var(--mc-text-ink-on-hue);
  }
  .outline:hover {
    background: color-mix(in srgb, currentColor 10%, transparent);
  }
  .outline:focus-visible {
    outline: 3px solid var(--mc-line-red);
    outline-offset: 2px;
  }
`;
