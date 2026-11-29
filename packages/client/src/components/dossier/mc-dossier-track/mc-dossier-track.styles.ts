import { css } from "lit";

export const McDossierTrackStyles = css`
  .bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    margin-top: 8px;
    min-height: 30px;
    padding: 4px 10px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .bar-title {
    font-size: 15px;
  }
  .bar-marks {
    font-size: var(--mc-small-11);
    color: var(--mc-text-cost);
  }
  .rows {
    border-top: 0;
  }
  .row {
    display: grid;
    grid-template-columns: 22px minmax(0, 1fr) auto;
    align-items: center;
    column-gap: 10px;
    min-height: 42px;
    padding: 6px 10px;
  }
  .row[data-off] .mark,
  .row[data-off] .emph {
    opacity: 0.45;
  }
  .mark {
    font-size: 18px;
    text-align: center;
  }
  .text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }
  .line {
    font-size: var(--mc-small-10);
    opacity: 0.65;
  }
  .caption {
    margin: 8px 0 0;
  }
`;
