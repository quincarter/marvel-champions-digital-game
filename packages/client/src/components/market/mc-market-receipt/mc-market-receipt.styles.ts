import { css } from "lit";

export const McMarketReceiptStyles = css`
  .head {
    padding-bottom: 8px;
    margin-bottom: 18px;
    border-bottom: 2px solid var(--mc-line-ink);
  }
  .heading {
    font-size: 26px;
  }
  .receipt {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 18px;
  }
  .title {
    font-size: 17px;
  }
  .line {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    font-size: 14px;
  }
  .what {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .meta {
    opacity: 0.55;
  }
  .amount {
    flex: none;
  }
  .kept {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 12px;
    margin-top: 4px;
    padding-top: 12px;
    border-top: 2px solid color-mix(in srgb, var(--mc-line-ink) 20%, transparent);
  }
  .kept-value {
    font-size: 24px;
  }
`;
