import { css } from "lit";

export const McMarketBarStyles = css`
  :host {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(240px, 440px);
    grid-template-areas: "cart done";
    align-items: center;
    column-gap: 24px;
    height: 88px;
    padding: 12px var(--gutter, 24px);
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .cart {
    grid-area: cart;
    display: flex;
    align-items: baseline;
    gap: 14px;
    min-width: 0;
  }
  .tag {
    flex: none;
    opacity: 0.7;
    color: var(--mc-text-paper);
  }
  .summary {
    font-size: 30px;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .done {
    grid-area: done;
    height: 100%;
    --mc-button-size: 16px;
  }
  .receipt {
    grid-area: receipt;
    height: 100%;
  }
  :host([layout="phone"]) {
    grid-template-columns: minmax(0, 1fr) 110px;
    grid-template-areas:
      "cart receipt"
      "done done";
    grid-template-rows: 48px minmax(0, 1fr);
    height: 136px;
    row-gap: 12px;
    column-gap: 20px;
    padding: 12px;
  }
  :host([layout="phone"]) .summary {
    font-size: 26px;
  }
  :host([layout="phoneLandscape"]) {
    grid-template-columns: minmax(0, 1fr) 110px minmax(0, 36%);
    grid-template-areas: "cart receipt done";
    height: 68px;
    column-gap: 14px;
    padding: 8px 12px;
  }
  :host([layout="phoneLandscape"]) .summary {
    font-size: 26px;
  }
  :host([layout="tabletPortrait"]) {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas:
      "cart"
      "done";
    grid-template-rows: 32px minmax(0, 1fr);
    height: 136px;
    row-gap: 12px;
    padding: 14px var(--gutter, 24px);
    justify-items: stretch;
  }
  :host([layout="tabletPortrait"]) .spelled {
    grid-area: cart;
    display: flex;
    align-items: baseline;
    gap: 16px;
    min-width: 0;
  }
  .lines {
    flex: 1 1 0;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .kept-tag {
    color: var(--mc-text-paper);
  }
  .kept {
    font-size: 26px;
    color: var(--mc-text-caution);
  }
  :host([layout="tabletPortrait"]) .done {
    justify-self: end;
    width: min(440px, 100%);
  }
`;
