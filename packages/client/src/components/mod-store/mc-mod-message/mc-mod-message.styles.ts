import { css } from "lit";

export const McModMessageStyles = css`
  :host {
    display: block;
  }
  .text {
    display: block;
    font-size: 14px;
    line-height: 1.25;
    opacity: 0.6;
  }
  .retry {
    display: block;
    width: 160px;
    height: 44px;
    margin-top: 12px;
  }
  :host([kind="offline"]) {
    display: flex;
    align-items: center;
    min-height: 34px;
    padding: 6px 12px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  :host([kind="offline"]) .text {
    font-weight: 800;
    font-size: 12px;
    opacity: 1;
  }
  :host([kind="synced"]) {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    padding: 8px 8px 8px 12px;
    background: var(--mc-fill-card);
    outline: 1px solid var(--mc-line-ink);
    outline-offset: -1px;
  }
  :host([kind="synced"]) .text {
    flex: 1 1 180px;
    min-width: 0;
    font-size: 13px;
    opacity: 1;
  }
  .action {
    flex: none;
    width: 160px;
    height: 44px;
  }
`;
