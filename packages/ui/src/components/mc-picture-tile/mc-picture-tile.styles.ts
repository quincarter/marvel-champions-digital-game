import { css } from "lit";

/** The box: a ground under the picture and an ink frame drawn inside its edge; no press of its own. */
export const McPictureTileStyles = css`
  :host {
    display: block;
    pointer-events: none;
  }
  /* A tile that stands for a card listens for the mouse (the card hover popover and Inspect): it takes pointer events. */
  :host([card-id]:not([card-id=""])) {
    pointer-events: auto;
  }
  .tile {
    position: relative;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--mc-fill-spent);
    color: var(--mc-text-paper);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -2px;
    container-type: size;
  }
  :host([ground="ink"]) .tile {
    background: var(--mc-fill-ink);
  }
  :host([ground="parchment"]) .tile {
    background: var(--mc-fill-parchment);
    color: var(--mc-text-ink);
  }
  img {
    display: block;
    width: 100%;
    height: 100%;
    user-select: none;
  }
  /*
   * A card scan's own corners (the corners attribute): the clip is inset to where the contained picture sits in the box
   * (the tile is a size container), rounded by --mc-card-corner of the picture's short side. Square leaves a plain inset.
   */
  img.cut {
    --mc-picture-w: min(100cqw, 100cqh * var(--mc-picture-aspect, 1));
    --mc-picture-h: min(100cqh, 100cqw / var(--mc-picture-aspect, 1));
    clip-path: inset(
      calc((100cqh - var(--mc-picture-h)) / 2) calc((100cqw - var(--mc-picture-w)) / 2) round
        calc(var(--mc-card-corner, 0) * min(var(--mc-picture-w), var(--mc-picture-h)))
    );
  }
  img.dim {
    filter: grayscale(1);
    opacity: 0.3;
  }
  .missing {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 4px;
    text-align: center;
    font-family: var(--mc-font-body);
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.6;
  }
  .missing.letter {
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 55cqh;
    letter-spacing: 0;
    opacity: 0.3;
  }
`;
