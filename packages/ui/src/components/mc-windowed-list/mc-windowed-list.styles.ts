import { css } from "lit";

export const McWindowedListStyles = css`
  :host {
    display: block;
    position: relative;
    overflow-x: clip;
    overflow-y: auto;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: thin;
    scrollbar-gutter: stable;
    scrollbar-color: color-mix(in srgb, var(--mc-line-ink) 60%, transparent)
      color-mix(in srgb, var(--mc-line-ink) 12%, transparent);
    min-height: 0;
  }
  .space {
    position: relative;
    width: 100%;
  }
  .cell {
    position: absolute;
    display: grid;
    /* The width of one column; the percentages are of the list's width. */
    width: calc((100% - (var(--columns, 1) - 1) * var(--column-gap, 0px)) / var(--columns, 1));
    left: calc(
      var(--col, 0) *
        (((100% - (var(--columns, 1) - 1) * var(--column-gap, 0px)) / var(--columns, 1)) + var(--column-gap, 0px))
    );
  }
  .cell > * {
    min-width: 0;
    min-height: 0;
  }
`;
