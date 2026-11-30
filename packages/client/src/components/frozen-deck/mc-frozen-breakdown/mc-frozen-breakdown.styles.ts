import { css } from "lit";

export const McFrozenBreakdownStyles = css`
  :host {
    display: block;
    box-sizing: border-box;
    min-width: 0;
    border: 2px solid var(--mc-line-ink);
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
  }
  .head {
    margin: 0;
    padding: 9px 12px;
    background: var(--mc-fill-parchment);
    font-style: italic;
    font-weight: 800;
    font-size: var(--mc-small-12);
    letter-spacing: 0.5px;
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 56px;
    padding: 6px 12px;
    box-sizing: border-box;
    border-bottom: 1px solid color-mix(in srgb, var(--mc-line-ink) 15%, transparent);
  }
  li:last-child {
    border-bottom: 0;
  }
  .count {
    flex: none;
    width: 24px;
    text-align: center;
    font-family: var(--mc-font-display);
    font-size: 24px;
  }
  .text {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .label {
    font-weight: 800;
    font-size: 13px;
  }
  .sub {
    font-size: var(--mc-small-11);
    opacity: 0.7;
  }
  .badge {
    flex: none;
    padding: 4px 8px;
    min-width: 54px;
    box-sizing: border-box;
    text-align: center;
    font-weight: 700;
    font-size: var(--mc-small-10);
    letter-spacing: 0.6px;
    background: var(--mc-fill-heal);
    color: var(--mc-text-ink-on-hue);
  }
  .badge[data-locked] {
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
`;
