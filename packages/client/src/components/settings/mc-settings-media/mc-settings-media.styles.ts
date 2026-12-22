import { css } from "lit";

export const McSettingsMediaStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 10px;
    color: var(--mc-text-paper);
  }
  .head {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .heading {
    font-size: var(--mc-small-12, 12px);
    font-weight: 800;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    opacity: 0.75;
  }
  .detail {
    font-size: var(--mc-small-10, 10px);
    line-height: 1.3;
    opacity: 0.8;
  }
  .notice {
    padding: 8px 10px;
    font-size: var(--mc-small-11, 11px);
    line-height: 1.3;
    outline: 2px solid var(--mc-line-paper);
  }
  .part {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 16px;
    padding: 10px 12px;
    outline: 2px solid var(--mc-line-paper);
  }
  .text {
    flex: 1 1 220px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .name {
    font-size: var(--mc-small-12, 12px);
    font-weight: 800;
  }
  .sub,
  .reason {
    font-size: var(--mc-small-10, 10px);
    line-height: 1.3;
    opacity: 0.75;
  }
  .status {
    font-size: var(--mc-small-11, 11px);
    font-weight: 700;
  }
  .part[data-state="installed"] .status::before {
    content: "✓ ";
  }
  .buttons {
    flex: 0 1 auto;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .buttons mc-hint-button {
    min-width: 108px;
    height: 44px;
  }
  .progress {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
  }
  .line {
    flex: 1 1 100%;
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 8px;
    font-size: var(--mc-small-11, 11px);
    font-weight: 700;
  }
  .pct {
    font-family: var(--mc-font-display);
    font-size: 20px;
    letter-spacing: 1px;
  }
  .bar {
    flex: 1 1 200px;
    display: flex;
    height: 14px;
    outline: 2px solid var(--mc-line-paper);
  }
  .bar .fill {
    width: var(--mc-media-done, 0%);
    background: var(--mc-fill-red);
  }
  .cancel {
    flex: none;
    min-width: 108px;
    height: 44px;
  }
  .note,
  .free {
    font-size: var(--mc-small-11, 11px);
    opacity: 0.8;
  }
  .note {
    flex: 1 0 100%;
  }
`;
