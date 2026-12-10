import { css } from "lit";

export const McSagaVolumesStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
  .list {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
    flex: 1 1 0;
    min-height: 0;
    /* The scrollbar's room beside the tiles. */
    padding-right: 8px;
    container-type: size;
  }
  :host([inline]) .list {
    overflow: visible;
    padding-right: 0;
    container-type: normal;
    flex: none;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(var(--columns, 4), minmax(0, 1fr));
    gap: 12px;
    flex: none;
  }
  :host(:not([fit])) .grid mc-saga-tile {
    aspect-ratio: 4 / 5;
  }
  :host([fit]) .grid {
    /* Three rows of tiles fill the column; a box past those scrolls, so a new one needs no layout of its own. */
    grid-auto-rows: calc((100cqh - 24px) / 3);
  }
  .grid:has(mc-saga-row) {
    gap: 6px;
  }
  .copies {
    display: flex;
    flex-direction: column;
    gap: 6px;
    flex: none;
  }
  .custom {
    margin-top: 6px;
  }
  .more {
    margin: 6px 0 0;
    text-align: center;
    opacity: 0.5;
    flex: none;
  }
`;
