import { css } from "lit";

export const McUnlockHeroStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
    text-align: center;
  }
  .face {
    position: relative;
    aspect-ratio: 3 / 4;
    overflow: hidden;
    background: var(--mc-fill-ink);
    border: 3px solid var(--mc-line-ink-on-hue);
    box-shadow: 4px 4px 0 var(--mc-fill-ink);
  }
  mc-picture-tile {
    position: absolute;
    inset: 0;
  }
  :host([locked]) mc-picture-tile {
    filter: grayscale(1) brightness(0.3) contrast(1.15);
  }
  .lock {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 34%;
    transform: translate(-50%, -50%);
    color: var(--mc-text-caution);
    filter: drop-shadow(0 2px 0 var(--mc-fill-ink));
  }
  .name {
    margin: 4px 0 0;
    font-family: var(--mc-font-display);
    font-size: 18px;
    line-height: 1;
    letter-spacing: 0.5px;
    overflow-wrap: anywhere;
    color: var(--mc-text-ink-on-hue);
  }
  :host([locked]) .name {
    opacity: 0.7;
  }
  .hint {
    margin: 0;
    align-self: center;
    padding: 2px 8px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-caution);
    font-weight: 800;
    font-size: var(--mc-small-11);
    letter-spacing: 0.5px;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  @container mc-screen ((max-width: 520px) or (max-height: 520px)) {
    .name {
      font-size: 15px;
    }
  }
`;
