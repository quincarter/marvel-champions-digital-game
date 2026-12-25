import { css } from "lit";

export const McAftermathComicStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
  }
  .head {
    background: var(--mc-fill-ink);
    flex: none;
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 16px;
    padding: 14px 24px 12px;
  }
  :host([phone]) .head {
    padding: 14px 16px 12px;
  }
  .titles {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }
  .title {
    font-size: 28px;
  }
  :host([phone]) .title {
    font-size: 20px;
  }
  .credit,
  .counter {
    opacity: 0.6;
  }
  .counter {
    flex: none;
    letter-spacing: 1px;
  }
  .stage {
    position: relative;
    flex: 1 1 0;
    min-height: 0;
    cursor: pointer;
  }
  .tags {
    position: absolute;
    top: 12px;
    left: 12px;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }
  /* The tags land one after another: the first says the issue is won, the rest what went in the log. */
  .tags.mc-enter-rows > * {
    animation: var(--mc-enter-mark, none);
    animation-delay: calc(var(--mc-enter-row-delay, 0ms) + var(--mc-enter-step, 0) * var(--mc-enter-step-ms, 0ms));
  }
  /* A panel can be any colour behind them. */
  .tags mc-stamp[tone="outline"] {
    background: var(--mc-fill-ink);
  }
  .tags mc-stamp[data-each] {
    --stamp-outline: var(--mc-fill-heal);
  }
  .stage[data-caption] .tags {
    top: 78px;
  }
  .dots {
    background: var(--mc-fill-ink);
    flex: none;
    display: flex;
    justify-content: center;
    gap: 10px;
    padding: 7px 0;
  }
  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--mc-fill-paper);
    opacity: 0.3;
  }
  .dot[data-on] {
    background: var(--mc-fill-red);
    opacity: 1;
  }
  .bar {
    flex: none;
    display: flex;
    gap: 10px;
    align-items: center;
    justify-content: flex-end;
    height: 88px;
    padding: 0 16px;
    background: var(--mc-fill-ink);
  }
  :host([phone]) .bar {
    height: 68px;
    padding: 0 12px;
  }
  .back {
    flex: 0 0 110px;
    height: 62px;
  }
  :host([phone]) .back {
    flex-basis: 64px;
  }
  .next {
    flex: 0 1 425px;
    min-width: 0;
    height: 62px;
    --mc-button-size: 16px;
  }
  :host([phone]) .next {
    flex: 1 1 0;
  }
`;
