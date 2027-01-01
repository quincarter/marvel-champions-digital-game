import { css } from "lit";

/**
 * The page is one grid with each part placed once. Wide: the picture across the left 53% (Back at its corner, the tagline tag at its
 * foot) and the ink panel's parts (chip, title, blurb, buttons) down the right column, the buttons kept to the bottom edge. A phone:
 * the picture over the top 42% with the title and its tag across its foot, the blurb and the buttons under it. Where the parts do not
 * fit the height, the page scrolls.
 */
export const McCoverPageStyles = css`
  :host {
    --pad: 36px;
    position: relative;
    display: grid;
    grid-template-columns: 53fr 47fr;
    grid-template-rows: auto auto auto 1fr;
    width: 100%;
    height: 100%;
    overflow-x: hidden;
    overflow-y: auto;
    overscroll-behavior: contain;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .art {
    grid-column: 1;
    grid-row: 1 / 5;
    position: relative;
    min-height: 0;
    overflow: hidden;
    container-type: size;
  }
  .art mc-picture-tile {
    position: absolute;
    inset: 0;
  }
  .glyph {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: var(--mc-font-display);
    font-size: 50cqmin;
    line-height: 1;
    opacity: 0.18;
  }
  .back {
    position: absolute;
    left: 16px;
    top: 16px;
    z-index: 2;
    min-width: 84px;
    height: 38px;
    --mc-button-size: 14px;
  }
  .tag {
    position: absolute;
    left: 24px;
    bottom: 24px;
    z-index: 1;
    --stamp-height: 26px;
    --stamp-size: 12px;
    --stamp-pad: 10px;
    transform: rotate(-2.3deg);
  }
  .chip {
    grid-column: 2;
    grid-row: 1;
    justify-self: start;
    margin: var(--pad) var(--pad) 0;
    --stamp-height: 26px;
    --stamp-pad: 10px;
    --stamp-size: 9px;
  }
  .title {
    grid-column: 2;
    grid-row: 2;
    min-width: 0;
    padding: 28px var(--pad) 0;
  }
  .blurb {
    grid-column: 2;
    grid-row: 3;
    margin: 18px var(--pad) 0;
    font-weight: 700;
    font-size: 13px;
    line-height: 1.5;
    opacity: 0.75;
  }
  .actions {
    grid-column: 2;
    grid-row: 4;
    align-self: end;
    padding: 24px var(--pad) var(--pad);
  }
  /* Phone: the picture over the top, the title across its foot, the panel under it. */
  :host([phone]) {
    --pad: 16px;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(260px, 42cqh) auto 1fr;
    container-type: size;
  }
  :host([phone]) .art {
    grid-column: 1;
    grid-row: 1;
  }
  :host([phone]) .art::after {
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 160px;
    background: color-mix(in srgb, var(--mc-fill-ink) 60%, transparent);
  }
  :host([phone]) .title {
    grid-column: 1;
    grid-row: 1;
    align-self: end;
    z-index: 1;
    padding: 0 16px 14px;
  }
  :host([phone]) .tag {
    position: static;
    display: inline-flex;
    margin-bottom: 8px;
  }
  :host([phone]) .chip {
    position: absolute;
    right: 16px;
    top: 16px;
    margin: 0;
    z-index: 2;
  }
  :host([phone]) .blurb {
    grid-column: 1;
    grid-row: 2;
    margin: 14px var(--pad) 0;
    font-size: 12px;
  }
  :host([phone]) .actions {
    grid-column: 1;
    grid-row: 3;
    padding: 14px var(--pad) var(--pad);
  }
`;
