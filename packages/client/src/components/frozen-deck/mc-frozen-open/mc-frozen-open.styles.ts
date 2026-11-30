import { css } from "lit";

export const McFrozenOpenStyles = css`
  :host {
    display: block;
    min-width: 0;
    color: var(--mc-text-ink);
  }
  ul {
    margin: 8px 0 0;
    padding: 0;
    list-style: none;
    border: 2px solid var(--mc-line-ink);
    background: var(--mc-fill-paper);
  }
  li {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    min-height: 44px;
    padding: 6px 10px;
    box-sizing: border-box;
    border-bottom: 1px solid color-mix(in srgb, var(--mc-line-ink) 15%, transparent);
  }
  li:last-child {
    border-bottom: 0;
  }
  .mark {
    flex: none;
    width: 8px;
    height: 8px;
    margin-top: 6px;
    background: var(--mc-fill-cost);
  }
  .mark.open {
    background: var(--mc-fill-heal);
  }
  .mark.closed {
    background: var(--mc-fill-ink);
    opacity: 0.3;
  }
  .text {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .name {
    font-weight: 800;
    font-size: 13px;
  }
  .note {
    font-size: var(--mc-small-11);
    opacity: 0.7;
  }
  .cite {
    flex: none;
    max-width: 40%;
    text-align: right;
    font-weight: 700;
    font-size: var(--mc-small-9);
    letter-spacing: 0.5px;
    opacity: 0.55;
  }
  .caption {
    margin: 16px 0 0;
    font-size: var(--mc-small-11);
    opacity: 0.7;
  }
`;
