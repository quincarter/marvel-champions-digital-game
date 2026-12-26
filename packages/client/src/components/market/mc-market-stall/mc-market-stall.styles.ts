import { css } from "lit";

export const McMarketStallStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 30px;
  }
  .tier {
    display: flex;
    flex-direction: column;
    gap: 22px;
  }
  .heading {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    padding-bottom: 6px;
    border-bottom: 3px solid var(--mc-line-ink);
    scroll-margin-top: 12px;
  }
  .units {
    font-size: 26px;
  }
  :host([layout="phoneLandscape"]) .units {
    font-size: 22px;
  }
  .cards {
    display: grid;
    grid-template-columns: repeat(var(--columns, 2), minmax(0, 1fr));
    gap: 22px 16px;
    align-items: stretch;
  }
  :host([layout="phone"]) .tier,
  :host([layout="phoneLandscape"]) .tier {
    gap: 14px;
  }
  :host([layout="phone"]) .cards,
  :host([layout="phoneLandscape"]) .cards {
    gap: 12px;
  }
  /* The arrival (#1682): each of the first cards fades in as its picture turns over, one after another. */
  mc-market-cell.arrive {
    --mc-ware-delay: calc(250ms + var(--ware, 0) * 70ms);
    --mc-ware-turn: var(--mc-enter-ware-turn, none);
    animation: var(--mc-enter-ware, none);
    animation-delay: var(--mc-ware-delay);
  }
  .a1 {
    --ware: 1;
  }
  .a2 {
    --ware: 2;
  }
  .a3 {
    --ware: 3;
  }
  .a4 {
    --ware: 4;
  }
  .a5 {
    --ware: 5;
  }
  .empty {
    margin: 0;
    font-size: 14px;
  }
  .end {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 18px;
    border: 3px dashed color-mix(in srgb, var(--mc-line-ink) 55%, transparent);
  }
  .end-title {
    font-size: 22px;
  }
  .end-note {
    font-size: 13px;
    opacity: 1;
  }
`;
