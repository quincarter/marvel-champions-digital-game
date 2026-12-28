import { BaseStyles } from "@mc/ui";
import { css } from "lit";

/**
 * Tiles side by side, each with its sample picture; a fourth layout makes two rows of two where four would not fit. The picture's colors are the
 * tokens that stay put in dark mode, so a miniature looks the same on every ground. Narrow (its own width): one layout a
 * row, the miniature beside its words, so the sentence keeps a readable line.
 */
export const McLayoutPickerStyles = [
  BaseStyles,
  css`
    :host {
      display: block;
      container-type: inline-size;
    }
    .tiles {
      display: grid;
      /* A column a layout, none wider than a miniature needs: two on a wide sheet are not two posters. */
      grid-template-columns: repeat(3, minmax(0, 280px));
      gap: 12px;
      /* Room for the chosen tile's ring inside a scrolling parent's clip. */
      padding: 4px;
    }
    .tiles[data-count="1"] {
      grid-template-columns: minmax(0, 280px);
    }
    .tiles[data-count="2"],
    .tiles[data-count="4"] {
      grid-template-columns: repeat(2, minmax(0, 280px));
    }
    @container (min-width: 520px) {
      .tiles[data-count="4"] {
        grid-template-columns: repeat(4, minmax(0, 280px));
      }
    }
    mc-press-card {
      --press-card-pad: 9px;
      --press-card-inner-height: 100%;
      --press-card-border: 3px solid var(--mc-line-ink);
      --press-card-on-border: 3px solid var(--mc-line-ink);
      --press-card-on-fill: var(--mc-fill-ink);
    }
    mc-press-card[selected] {
      color: var(--mc-text-paper);
      box-shadow: 0 0 0 4px var(--mc-fill-red);
    }
    /* The miniature, with the sample picture over it once that is in. */
    .art {
      display: block;
      position: relative;
      aspect-ratio: 120 / 76;
    }
    svg,
    img {
      position: absolute;
      inset: 0;
      display: block;
      width: 100%;
      height: 100%;
    }
    img {
      object-fit: cover;
      pointer-events: none;
    }
    /* A portrait screen shows the table as it stands there, which is twice as tall as it is wide. */
    @container mc-screen (orientation: portrait) {
      @container (min-width: 500px) {
        .art[data-pictured] {
          aspect-ratio: 1 / 2;
          max-height: var(--mc-layout-picture-max, 320px);
          margin: 0 auto;
        }
      }
    }
    .ink {
      fill: var(--mc-fill-ink);
    }
    .paper {
      fill: var(--mc-text-paper);
    }
    .parchment {
      fill: var(--mc-text-parchment);
    }
    .caution {
      fill: var(--mc-fill-caution);
    }
    .red {
      fill: var(--mc-fill-red);
    }
    .name,
    .about {
      display: block;
      overflow-wrap: anywhere;
    }
    .name {
      font-family: var(--mc-font-display);
      font-size: 23px;
      line-height: 1.1;
      margin-top: 7px;
    }
    .about {
      font-family: var(--mc-font-body);
      font-size: 13px;
      font-weight: 600;
      line-height: 1.3;
      margin-top: 2px;
    }
    .tile,
    .words {
      display: block;
    }
    @container (max-width: 499px) {
      .tiles,
      .tiles[data-count] {
        grid-template-columns: minmax(0, 1fr);
        gap: 8px;
      }
      mc-press-card {
        --press-card-pad: 8px;
      }
      .tile {
        display: grid;
        grid-template-columns: 72px minmax(0, 1fr);
        align-items: center;
        gap: 10px;
        text-align: left;
      }
      /* No room to make a picture out: the miniature alone (a picture not drawn is not fetched). */
      picture {
        display: none;
      }
      .name {
        font-size: 19px;
        margin-top: 0;
      }
    }
  `,
];
