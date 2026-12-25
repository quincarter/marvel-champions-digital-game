import { css } from "lit";

export const McRewindSheetStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 14px;
    min-width: 0;
    color: var(--mc-text-paper);
    --size: 60px;
  }
  .tag {
    margin: 0;
    align-self: flex-start;
    rotate: -2deg;
    animation: var(--mc-enter-mark, none);
    padding: 4px 8px;
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink-on-hue);
    font-family: var(--mc-font-display);
    font-size: 16px;
  }
  h1 {
    margin: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: var(--size);
    line-height: 0.85;
    white-space: pre-line;
  }
  .body {
    margin: 0;
    font-size: 14px;
    line-height: 1.4;
    opacity: 0.85;
  }
  .box {
    margin: 0;
    padding: 14px 16px 4px;
    list-style: none;
    border: 2px solid color-mix(in srgb, var(--mc-text-paper) 35%, transparent);
  }
  li {
    display: flex;
    gap: 12px;
    margin-bottom: 10px;
    font-size: 13px;
    line-height: 1.35;
  }
  .label {
    flex: none;
    align-self: flex-start;
    box-sizing: border-box;
    min-width: 52px;
    padding: 2px 6px;
    text-align: center;
    color: var(--mc-text-paper);
    font-weight: 800;
    font-size: var(--mc-small-11);
    letter-spacing: 1px;
  }
  .label.heal {
    background: var(--mc-fill-heal);
  }
  .label.cost {
    background: var(--mc-fill-cost);
  }
  .label.caution {
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink-on-hue);
  }
  .text {
    flex: 1 1 0;
    min-width: 0;
    opacity: 0.85;
  }
  .primary {
    animation: var(--mc-enter-cta, none);
    height: 56px;
    --mc-button-size: 17px;
  }
  .same {
    height: 48px;
    --mc-button-size: 15px;
  }
  .pair {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
  .pair mc-button {
    height: 48px;
    min-width: 0;
    --mc-button-size: 15px;
  }
  .shelve {
    opacity: 0.75;
  }
`;
