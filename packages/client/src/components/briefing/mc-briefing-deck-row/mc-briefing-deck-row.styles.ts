import { css } from "lit";

export const McBriefingDeckRowStyles = css`
  :host {
    min-width: 0;
  }
  .row {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    column-gap: 12px;
    row-gap: 4px;
    padding: 6px 12px 6px 6px;
    min-height: 58px;
    background: var(--mc-fill-card);
  }
  .row.problem {
    background: color-mix(in srgb, var(--mc-fill-red) 10%, var(--mc-fill-card));
  }
  .face {
    position: relative;
    width: 46px;
    height: 46px;
    overflow: hidden;
    background: var(--mc-fill-ink);
  }
  mc-picture-tile {
    position: absolute;
    inset: 0;
  }
  .who {
    display: flex;
    flex-direction: column;
    min-width: 0;
    line-height: 1.3;
    overflow-wrap: anywhere;
  }
  .title {
    font-weight: 800;
    font-size: 15.5px;
  }
  .detail {
    font-weight: 600;
    font-size: 13.5px;
  }
  .go {
    font-weight: 800;
    font-size: 14px;
    text-decoration: underline;
  }
  .why {
    grid-column: 1 / -1;
    font-weight: 800;
    font-size: 14px;
    line-height: 1.25;
    color: var(--mc-text-red);
    overflow-wrap: anywhere;
  }
`;
