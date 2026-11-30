import { css } from "lit";

export const McIssueDetailStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    color: var(--mc-text-ink);
  }
  .kicker {
    margin: 0;
    font-weight: 800;
    font-size: var(--mc-small-12);
    letter-spacing: 1px;
    opacity: 0.7;
  }
  .title {
    margin: 2px 0 12px;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 30px;
    line-height: 0.95;
  }
  .box {
    margin: 8px 0 18px;
    padding: 0;
    list-style: none;
    border: 2px solid var(--mc-line-ink);
    background: var(--mc-fill-paper);
  }
  .writes {
    flex: 1 1 auto;
    min-height: 60px;
    margin-bottom: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  li {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    min-height: 44px;
    padding: 8px 12px;
    box-sizing: border-box;
    border-bottom: 1px solid color-mix(in srgb, var(--mc-line-ink) 15%, transparent);
  }
  li:last-child {
    border-bottom: 0;
  }
  .index {
    flex: none;
    width: 20px;
    font-family: var(--mc-font-display);
    font-size: 18px;
    opacity: 0.5;
  }
  .text {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .headline {
    font-weight: 800;
    font-size: 13px;
  }
  .detail {
    font-size: var(--mc-small-11);
    opacity: 0.7;
  }
  .tag {
    flex: none;
    align-self: center;
    font-weight: 700;
    font-size: var(--mc-small-11);
    letter-spacing: 0.6px;
    text-transform: uppercase;
    color: var(--mc-text-red);
  }
  .tag[data-kept] {
    color: var(--mc-text-heal);
  }
  .mark {
    flex: none;
    width: 8px;
    height: 8px;
    margin-top: 6px;
    background: var(--mc-fill-cost);
  }
  .mark.grant {
    background: var(--mc-fill-heal);
  }
  .mark.removed {
    background: var(--mc-fill-red);
  }
  .mark.flag {
    background: var(--mc-fill-caution);
  }
  .cite {
    flex: none;
    max-width: 38%;
    text-align: right;
    font-weight: 700;
    font-size: var(--mc-small-10);
    opacity: 0.5;
  }
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
`;
