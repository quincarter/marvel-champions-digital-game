import { BaseStyles } from "@mc/ui";
import { css, unsafeCSS } from "lit";

/** A phone's width, said of the picker's own box or of the screen. */
const NARROW = unsafeCSS(`
    .tiles {
      gap: 8px;
    }
    /* Four in a phone's width: two rows of two, never three and one. */
    .tiles[data-count="4"] {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .about {
      display: none;
    }
    .name {
      font-size: 18px;
      text-align: center;
      margin-top: 4px;
    }
    mc-press-card {
      --press-card-pad: 6px;
    }
    svg {
      height: 48px;
    }
`);

/**
 * Tiles side by side; a fourth layout makes two rows of two where four would not fit. The picture's colors are the tokens that stay put in
 * dark mode, so a miniature looks the same on every ground. Narrow (its own width, or a phone's screen): the lines
 * about the layouts are left out and the names centre.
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
    @container (max-width: 359px) {
      ${NARROW}
    }
    @container mc-screen (max-width: 599px) {
      ${NARROW}
    }
  `,
];
