import { css, type CSSResult } from "lit";

const rowOf = (host: CSSResult): CSSResult => css`
  ${host} {
    --mc-page-row-pad: 12px;
    padding: var(--mc-page-row-pad) 0;
    color: var(--mc-text-ink);
    border-bottom: 1px solid color-mix(in srgb, var(--mc-line-ink) 25%, transparent);
  }
  ${host} :is(.title, .heading) {
    font-size: 16px;
    font-weight: 800;
    line-height: 1.25;
    letter-spacing: 0;
    text-transform: none;
    opacity: 1;
  }
  ${host} .detail {
    font-size: 14px;
    font-weight: 500;
    line-height: 1.35;
    opacity: 0.85;
  }
`;

/**
 * A settings row on a paper page (the `page` attribute): ink words, the title in its own case at 16px, the line under
 * it at 14px, and a hairline between rows. Every kind of row a page mixes (a switch, a choice, a list) takes this one
 * layer, after its own styles, so they read as one list. The words are classed `title` or `heading`, and `detail`.
 */
export const PageRowStyles = rowOf(css`:host([page])`);

/** The same layer for an element that is only ever a row of a paper page (Settings' media and resolution rows). */
export const PageRowHostStyles = rowOf(css`:host`);
