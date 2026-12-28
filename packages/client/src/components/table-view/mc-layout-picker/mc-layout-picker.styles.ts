import { BaseStyles } from "@mc/ui";
import { css } from "lit";

/**
 * Tiles side by side; a fourth layout makes two rows of two where four would not fit. The picture's colors are the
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
      grid-template-columns: repeat(3, minmax(0, 200px));
      gap: 12px;
      /* Room for the chosen tile's ring inside a scrolling parent's clip. */
      padding: 4px;
    }
    .tiles[data-count="1"] {
      grid-template-columns: minmax(0, 200px);
    }
    .tiles[data-count="2"],
    .tiles[data-count="4"] {
      grid-template-columns: repeat(2, minmax(0, 200px));
    }
    @container (min-width: 520px) {
      .tiles[data-count="4"] {
        grid-template-columns: repeat(4, minmax(0, 200px));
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
    svg {
      display: block;
      width: 100%;
      height: auto;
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
      .name {
        font-size: 19px;
        margin-top: 0;
      }
    }
  `,
];
