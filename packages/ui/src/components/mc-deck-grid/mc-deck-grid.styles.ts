import { css } from "lit";

export const McDeckGridStyles = css`
  :host {
    display: block;
    position: relative;
    width: 100%;
    height: 100%;
    min-height: 0;
    background: var(--mc-fill-parchment);
    box-shadow: inset 0 0 0 2px var(--mc-line-ink);
  }
  .scroller {
    position: absolute;
    inset: 8px 4px 8px 10px;
    padding: 2px 6px 8px 0;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(var(--mc-min-tile, 176px), 1fr));
    gap: 10px;
  }
  .cell {
    container-type: inline-size;
    min-width: 0;
  }
  mc-picture-card {
    display: block;
    width: 100%;
  }
  .rows {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
`;
