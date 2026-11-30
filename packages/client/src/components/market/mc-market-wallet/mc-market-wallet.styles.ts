import { css } from "lit";

export const McMarketWalletStyles = css`
  :host {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 2px 8px;
    min-height: 56px;
    padding: 8px 14px;
    background: var(--mc-fill-paper);
    border: 2px solid color-mix(in srgb, var(--mc-line-ink) 30%, transparent);
    opacity: 0.7;
  }
  :host([active]) {
    background: var(--mc-fill-card);
    border: 3px solid var(--mc-line-ink);
    padding: 7px 13px;
    opacity: 1;
  }
  .name {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .balance {
    flex: none;
    margin-left: auto;
    font-size: 28px;
  }
`;
