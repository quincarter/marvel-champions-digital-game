import { css } from "lit";

export const McRosterPickerStyles = css`
  :host {
    position: absolute;
    inset: 0;
    z-index: 5;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .scrim {
    position: absolute;
    inset: 0;
    background: color-mix(in srgb, var(--mc-fill-ink) 60%, transparent);
  }
  .panel {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 10px;
    box-sizing: border-box;
    width: min(460px, calc(100% - 32px));
    height: min(560px, calc(100% - 32px));
    padding: 16px 20px 16px;
    background: var(--mc-fill-paper);
    border: 3px solid var(--mc-line-ink);
    color: var(--mc-text-ink);
  }
  .top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
  }
  h2 {
    margin: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 20px;
    letter-spacing: 1px;
  }
  .close {
    flex: none;
    width: 44px;
    height: 44px;
    --mc-button-min-height: 30px;
    --mc-button-size: 16px;
  }
  .remove {
    flex: none;
    height: 44px;
    --mc-button-size: 13px;
  }
  .search {
    flex: none;
  }
  .decks {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .decks p {
    margin: 0;
    font-weight: 700;
    font-size: 13px;
    opacity: 0.75;
  }
  .decks mc-button {
    flex: none;
    height: 36px;
    --mc-button-size: 11px;
  }
  .note {
    margin: 4px 0 0;
    font-weight: 700;
    font-size: 13px;
    opacity: 0.75;
  }
  .list {
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
    padding-right: 8px;
  }
  .list > * {
    flex: none;
  }
`;
