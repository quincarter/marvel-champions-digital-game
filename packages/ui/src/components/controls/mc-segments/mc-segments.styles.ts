import { css } from "lit";
import { PageRowStyles } from "../../../shared/styles/page-row.styles.js";

export const McSegmentsStyles = [
  css`
    :host {
      display: block;
      box-sizing: border-box;
      container-type: inline-size;
    }
    .strip {
      display: grid;
      grid-auto-flow: column;
      grid-auto-columns: minmax(0, 1fr);
      gap: 4px;
      /* A couple of spare pixels so the last cell's frame stays inside a scrolling parent's clip. */
      padding-right: 2px;
    }
    /* A settings row: the words, then the strip beside them or, when there is no room for both, under them. */
    .row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 16px;
    }
    .text {
      flex: 1 1 240px;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 3px;
      color: var(--mc-text-paper);
    }
    .heading {
      font-size: var(--mc-small-12, 12px);
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      opacity: 0.75;
    }
    .detail {
      font-size: var(--mc-small-10, 10px);
      line-height: 1.3;
      opacity: 0.8;
    }
    .row .strip {
      flex: 1 1 var(--segments-width, 300px);
      max-width: 100%;
    }
    .row .strip.many {
      flex-basis: 100%;
    }
    .strip.many.short {
      --segment-pad-x: 4px;
      --segment-label-wrap: nowrap;
    }
    /* Many cells in a narrow place: rows of five, tighter cells, each label whole on one line. */
    @container (max-width: 560px) {
      .strip.many {
        grid-auto-flow: row;
      }
      .strip.many.short {
        grid-template-columns: repeat(5, minmax(0, 1fr));
        --segment-pad-x: 3px;
        --segment-label-tracking: 0.04em;
      }
      .strip.many.long {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
    :host([dimmed]) .row {
      opacity: 0.5;
    }
    /* A page is wide: beside the strip the words take the room that is left, and a strip on its own line fills it. */
    :host([page]) {
      --segments-width: 420px;
    }
    /* No word is cut in half: the strip grows past its width until the longest one fits its cell. */
    @container (min-width: 561px) {
      :host([page]) .strip:not(:has(> :only-child)) {
        grid-auto-columns: minmax(min-content, 1fr);
      }
    }
    /* On a phone the options that don't fit whole go on to another line. */
    @container (max-width: 560px) {
      :host([page]) .strip:not(.many) {
        display: flex;
        flex-wrap: wrap;
      }
      :host([page]) .strip:not(.many) > * {
        flex: 1 1 0;
        min-width: min-content;
      }
      /* A lone option (a server's address) has the whole line, and breaks when even that is too short. */
      :host([page]) .strip:not(.many) > :only-child {
        min-width: 0;
      }
    }
    /* The narrowest phone: four to a line, so that "✓ 100%" stays whole. */
    @container (max-width: 310px) {
      :host([page]) .strip.many.short {
        grid-template-columns: repeat(4, minmax(0, 1fr));
      }
    }
    :host([page]) .text {
      flex: 999 1 320px;
      color: inherit;
    }
  `,
  PageRowStyles,
];
