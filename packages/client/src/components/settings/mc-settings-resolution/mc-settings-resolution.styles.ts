import { css } from "lit";

export const McSettingsResolutionStyles = css`
  :host {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 16px;
    color: var(--mc-text-paper);
  }
  .text {
    flex: 1 1 240px;
    min-width: 0;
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
  .controls {
    flex: 1 1 320px;
    display: flex;
    gap: 8px;
  }
  .field {
    flex: 1;
    height: 44px;
  }
  .apply {
    flex: none;
    width: 96px;
    height: 44px;
  }
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 4;
  }
  .list {
    position: absolute;
    z-index: 5;
    right: 0;
    top: 100%;
    width: min(100%, 320px);
    max-height: 292px;
    overflow-y: auto;
    overscroll-behavior: contain;
    margin-top: 2px;
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 2px;
    background: var(--mc-fill-ink);
    outline: 2px solid var(--mc-line-paper);
  }
  .list mc-hint-button {
    flex: none;
    height: 36px;
  }
`;
