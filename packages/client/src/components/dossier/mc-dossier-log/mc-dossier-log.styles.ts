import { css } from "lit";

export const McDossierLogStyles = css`
  :host {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 300px;
    gap: 24px;
    align-items: start;
  }
  :host([phone]) {
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
  }
  .left {
    display: flex;
    flex-direction: column;
    gap: 16px;
    min-width: 0;
  }
  .right {
    min-width: 0;
  }
  .bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    min-height: 30px;
    padding: 4px 10px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .bar-title {
    font-size: 15px;
  }
  .outcome {
    padding: 2px 6px;
    font-size: var(--mc-small-11);
    background: var(--mc-fill-red);
    color: var(--mc-text-paper);
  }
  .outcome.heal {
    background: var(--mc-fill-heal);
    color: var(--mc-text-paper);
  }
  .outcome.red {
    color: var(--mc-text-paper);
  }
  .entries {
    border-top: 0;
  }
  .entry {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    column-gap: 12px;
    row-gap: 2px;
    min-height: 38px;
    padding: 6px 8px 8px 28px;
  }
  .dot {
    position: absolute;
    left: 10px;
    top: 12px;
    width: 8px;
    height: 8px;
    background: var(--mc-fill-cost);
  }
  mc-campaign-mark {
    grid-column: 1 / -1;
    margin-bottom: 2px;
  }
  .entry:has(mc-campaign-mark) .cite {
    grid-row: 2;
  }
  :host([phone]) .entry:has(mc-campaign-mark) .cite {
    grid-row: auto;
  }
  .headline {
    grid-column: 1;
  }
  .detail {
    grid-column: 1;
    font-size: var(--mc-small-10);
    opacity: 0.6;
  }
  .cite {
    grid-column: 2;
    grid-row: 1;
    opacity: 0.45;
    text-align: right;
  }
  :host([phone]) .cite {
    grid-column: 1;
    grid-row: auto;
    text-align: left;
  }
  .next {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 6px 10px 10px;
    border: 2px dashed color-mix(in srgb, var(--mc-line-ink) 60%, transparent);
  }
  .next-head {
    font-size: 14px;
  }
  .force {
    margin-top: 8px;
  }
  .force-row {
    display: grid;
    grid-template-columns: 120px 30px minmax(0, 1fr);
    align-items: center;
    column-gap: 10px;
    min-height: 36px;
    padding: 6px 10px;
  }
  .value {
    font-size: 18px;
  }
  .force-note {
    text-align: right;
    font-size: var(--mc-small-10);
  }
  .footer {
    margin: 10px 0 0;
  }
`;
