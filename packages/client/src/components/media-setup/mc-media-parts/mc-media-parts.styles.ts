import { css } from "lit";

export const McMediaPartsStyles = css`
  .content {
    padding-top: 20px;
    gap: 12px;
  }
  h1 {
    font-size: 36px;
  }
  .rows {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .part {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    min-height: 58px;
    padding: 8px 12px;
    border: 2.5px solid var(--mc-line-ink);
    background: var(--mc-fill-card);
    color: var(--mc-text-ink);
    text-align: left;
  }
  .part[data-on="false"] {
    background: var(--mc-fill-parchment);
  }
  .box {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
    border: 2.5px solid var(--mc-line-ink);
    background: var(--mc-fill-card);
    font-weight: 800;
    font-size: 15px;
  }
  .part[data-on="true"] .box {
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .text {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .name {
    font-size: 15px;
    font-weight: 800;
    line-height: 1.25;
  }
  .sub {
    font-size: 12px;
    line-height: 1.35;
    color: color-mix(in srgb, var(--mc-text-ink) 75%, transparent);
  }
  .size {
    font-family: var(--mc-font-display);
    font-size: 20px;
    letter-spacing: 1px;
    white-space: nowrap;
  }
  .total {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px 14px;
    border: 2px solid var(--mc-line-ink);
    background: var(--mc-fill-parchment);
  }
  .total .line {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 8px;
  }
  .total .label {
    font-size: var(--mc-small-12);
    font-weight: 800;
    letter-spacing: 1.2px;
    text-transform: uppercase;
  }
  .total .amount {
    font-family: var(--mc-font-display);
    font-size: 26px;
    letter-spacing: 1px;
  }
  .space {
    display: flex;
    height: 12px;
    border: 2px solid var(--mc-line-ink);
    background: var(--mc-fill-card);
  }
  .space .add {
    width: var(--mc-media-add, 0%);
    background: var(--mc-fill-cost);
  }
  .free {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    font-size: 12px;
    color: color-mix(in srgb, var(--mc-text-ink) 75%, transparent);
  }
  .free .value {
    font-weight: 700;
    color: var(--mc-text-ink);
  }
  .notice {
    display: flex;
    gap: 10px;
    padding: 10px 12px;
    border: 3px solid var(--mc-line-ink);
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink-on-hue);
    font-size: 13px;
    line-height: 1.4;
  }
  .notice .bang {
    font-weight: 800;
  }
  .actions {
    padding-top: 8px;
  }
`;
