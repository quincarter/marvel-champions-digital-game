import { css } from "lit";

export const McBriefingHeroStyles = css`
  :host {
    position: relative;
    display: block;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
    container-type: size;
    background: var(--hero-ground, var(--mc-fill-ink));
  }
  :host([plain]) {
    container-type: inline-size;
  }
  :host([plain]) .words {
    position: static;
    padding-top: 10px;
    background: var(--mc-fill-ink-on-hue);
  }
  mc-picture-tile {
    position: absolute;
    inset: 0;
  }
  .words {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    padding: 18cqh 5cqw 10px;
    background: linear-gradient(
      transparent,
      color-mix(in srgb, var(--mc-fill-ink-on-hue) 92%, transparent) 72%,
      var(--mc-fill-ink-on-hue)
    );
    color: var(--mc-text-on-hue, var(--mc-text-paper));
  }
  .kicker {
    display: block;
    font-weight: 800;
    font-size: clamp(12px, 3cqw, 16px);
    color: var(--mc-fill-caution);
  }
  h2 {
    margin: 0;
    font-size: clamp(24px, min(10cqw, 16cqh), 52px);
    line-height: 1;
    overflow-wrap: break-word;
  }
`;
