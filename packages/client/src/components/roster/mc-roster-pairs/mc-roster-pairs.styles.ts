import { css } from "lit";

export const McRosterPairsStyles = css`
  :host {
    --columns: 4;
    --gap: 16px;
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  :host([phone]) {
    --gap: 12px;
  }
  /* The centre of column n of the seat grid, across the strip's width. */
  .row {
    --col: calc((100% - (var(--columns) - 1) * var(--gap)) / var(--columns));
    position: relative;
    height: 22px;
  }
  .stem {
    position: absolute;
    top: 50%;
    bottom: 0;
    left: calc(var(--at) * (var(--col) + var(--gap)) + var(--col) / 2 - 1px);
    width: 2px;
    background: var(--mc-fill-red);
    /* The stem runs down to the cards under the strip. */
    height: 50%;
  }
  .line {
    position: absolute;
    top: calc(50% - 1px);
    height: 2px;
    background: var(--mc-fill-red);
    left: calc(var(--a) * (var(--col) + var(--gap)) + var(--col) / 2);
    width: calc((var(--b) - var(--a)) * (var(--col) + var(--gap)));
  }
  .pill {
    position: absolute;
    top: 0;
    height: 20px;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: 6px;
    max-width: 100%;
    padding: 0 8px;
    background: var(--mc-fill-ink);
    border: 2px solid var(--mc-fill-red);
    color: var(--mc-text-paper);
    left: calc((var(--a) + var(--b)) / 2 * (var(--col) + var(--gap)) + var(--col) / 2);
    transform: translateX(-50%);
  }
  .ring {
    flex: none;
    width: 16px;
    height: 16px;
    margin-left: -6px;
  }
  .caption {
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.2px;
  }
`;
