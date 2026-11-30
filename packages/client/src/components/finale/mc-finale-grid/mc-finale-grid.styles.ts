import { css } from "lit";

export const McFinaleGridStyles = css`
  :host {
    display: grid;
    grid-template-columns: 58fr 42fr;
    gap: 8px;
    min-width: 0;
    min-height: 0;
  }
  .panel {
    position: relative;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
    border: 3px solid var(--mc-line-ink-on-hue, #1c1a17);
    background: var(--mc-fill-ink);
  }
  mc-picture-tile {
    position: absolute;
    inset: 0;
  }
  .heroes {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-height: 0;
  }
  .hero {
    flex: 1 1 0;
  }
  .bubble {
    position: absolute;
    left: 8px;
    max-width: min(320px, calc(100% - 16px));
  }
  .bubble.top {
    top: 8px;
  }
  .bubble.low {
    bottom: 8px;
    max-width: min(260px, calc(100% - 16px));
  }
  .sfx {
    position: absolute;
    left: 12px;
    bottom: 12px;
    transform: rotate(-8deg);
    transform-origin: left bottom;
    font-family: var(--mc-font-display);
    font-size: 60px;
    line-height: 1;
    color: var(--mc-fill-red);
    -webkit-text-stroke: 5px var(--mc-fill-paper);
    paint-order: stroke fill;
  }
`;
