import { css } from "lit";

export const McStatTilesStyles = css`
  :host {
    display: block;
  }
  .row {
    display: flex;
    gap: 6px;
    margin-bottom: 6px;
  }
  .wrap {
    flex-wrap: wrap;
  }
  .wrap mc-stat-tile {
    flex: 1 1 var(--mc-stat-tile-min, 96px);
  }
`;
